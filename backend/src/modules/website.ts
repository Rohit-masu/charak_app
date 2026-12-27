import { randomUUID } from 'node:crypto'
import { access, mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import express, { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { config } from '../config.js'
import { db } from '../db.js'
import { audit } from '../lib/audit.js'
import { badRequest, notFound } from '../lib/errors.js'
import { optionalMoney, moneySchema, parseId } from '../lib/fields.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { Prisma, type SiteOffer, type SiteProduct } from '../generated/prisma/client.js'

/** Admin screens for the public website. */
export const websiteRouter = Router()
/** Read by the public website. No login; nothing private is ever returned. */
export const publicRouter = Router()

const mayManage = requireAny('website.manage')
const MAX_MEDIA_BYTES = 2 * 1024 * 1024
const mediaFolder = resolve(config.UPLOAD_DIR, 'site')
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const
type Mime = keyof typeof EXT

/** The name comes only from our own id and type, never from the user. */
const mediaPath = (id: string, mime: string) => resolve(mediaFolder, `${id}.${EXT[mime as Mime] ?? 'bin'}`)

function sniff(data: Buffer): Mime | null {
  if (data.length < 16) return null
  if (data.readUIntBE(0, 3) === 0xffd8ff) return 'image/jpeg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

// ---------------------------------------------------------------------------
// Settings: small JSON documents with a fixed shape each
// ---------------------------------------------------------------------------

const line = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)

export const SETTINGS = {
  store: z.object({
    gstRate: z.number().min(0).max(28),
    pricesIncludeGst: z.boolean(),
    checkoutNote: line(200),
  }),
  contact: z.object({
    whatsappNumber: z.string().trim().regex(/^91\d{10}$/, 'Enter 91 followed by the 10-digit number.'),
    phoneDisplay: line(30).min(5, 'Enter the phone number as people should see it.'),
    email: z.union([z.literal(''), z.email('Enter a valid email.')]),
    address: line(300),
    hours: line(100),
  }),
  announcements: z.object({
    lines: z.array(line(90).min(3, 'Each line needs at least 3 characters.')).max(10, 'Use at most 10 lines.'),
  }),
} as const
type SettingKey = keyof typeof SETTINGS
const settingKeySchema = z.enum(Object.keys(SETTINGS) as [SettingKey, ...SettingKey[]], 'Setting not found.')

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/** Public data may be read from any site; no cookies are sent or accepted. */
const openToAll: RequestHandler = (_req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  })
  next()
}
publicRouter.use(openToAll)

const publicProduct = (p: SiteProduct) => ({
  id: p.slug,
  name: p.name,
  category: p.category,
  size: p.size,
  badge: p.badge,
  tagline: p.tagline,
  description: p.description,
  highlights: p.highlights,
  ingredients: p.ingredients,
  directions: p.directions,
  price: p.price.toNumber(),
  mrp: p.mrp?.toNumber() ?? null,
  image: p.imageId ? `/api/public/media/${p.imageId}` : null,
})

const publicOffer = (o: SiteOffer) => ({ id: o.slug, title: o.title, tag: o.tag, text: o.text, items: o.items, price: o.price.toNumber() })

publicRouter.get('/site', async (_req, res) => {
  const [products, offers, settings] = await Promise.all([
    db.siteProduct.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    db.siteOffer.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }] }),
    db.siteSetting.findMany(),
  ])
  const shown = new Set(products.map((p) => p.slug))
  // Only the registration numbers are public; bank details stay on invoices.
  const business = settings.find((s) => s.key === 'business')?.value as { legalName?: string; gstin?: string; udyam?: string } | undefined
  const values: Record<string, unknown> = {}
  for (const s of settings) {
    const schema = SETTINGS[s.key as SettingKey]
    const parsed = schema?.safeParse(s.value)
    if (parsed?.success) values[s.key] = parsed.data
  }
  // Browsers check again on every load (a cheap 304 when nothing changed), so an edit shows on the next reload.
  res.set('Cache-Control', 'public, no-cache')
  res.json({
    version: 1,
    products: products.map(publicProduct),
    // An offer is shown only while every product in it is shown.
    offers: offers.filter((o) => o.items.every((slug) => shown.has(slug))).map(publicOffer),
    ...values,
    ...(business && { business: { legalName: business.legalName ?? '', gstin: business.gstin ?? '', udyam: business.udyam ?? '' } }),
  })
})

publicRouter.get('/media/:id', async (req, res) => {
  const id = parseId(req.params.id, 'Image not found.')
  const media = await db.siteMedia.findUnique({ where: { id } })
  const path = media && mediaPath(media.id, media.mime)
  if (!path || !(await access(path).then(() => true, () => false))) throw notFound('Image not found.')
  // An id is never reused for other bytes, so the image can be cached for a long time.
  res.set('Cache-Control', 'public, max-age=31536000, immutable')
  res.type(media.mime).sendFile(path, { dotfiles: 'allow', cacheControl: false, lastModified: false })
})

// ---------------------------------------------------------------------------
// Admin: media
// ---------------------------------------------------------------------------

websiteRouter.post(
  '/media',
  mayManage,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_MEDIA_BYTES }),
  async (req, res) => {
    const actor = actorOf(req)
    const data: unknown = req.body
    const mime = Buffer.isBuffer(data) ? sniff(data) : null
    if (!mime || !Buffer.isBuffer(data)) throw badRequest('Please choose a JPEG, PNG or WebP image under 2 MB.')
    const id = randomUUID()
    await mkdir(mediaFolder, { recursive: true, mode: 0o700 })
    await writeFile(mediaPath(id, mime), data, { flag: 'wx', mode: 0o600 })
    await db.$transaction(async (tx) => {
      await tx.siteMedia.create({ data: { id, mime, createdById: actor.id } })
      await audit(tx, actor.id, 'website.media_added', id, { mime, bytes: data.length })
    })
    res.status(201).json({ id, url: `/api/public/media/${id}` })
  },
)

websiteRouter.get('/media', mayManage, async (_req, res) => {
  const media = await db.siteMedia.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { _count: { select: { products: true } } } })
  res.json({
    media: media.map((m) => ({ id: m.id, mime: m.mime, url: `/api/public/media/${m.id}`, createdAt: m.createdAt, usedBy: m._count.products })),
  })
})

// ---------------------------------------------------------------------------
// Admin: products
// ---------------------------------------------------------------------------

const list = (maxItems: number, maxLength: number) =>
  z.array(line(maxLength).min(1)).max(maxItems, `Use at most ${maxItems} lines.`).default([])

const productSchema = z.object({
  name: line(80).min(2, 'Enter the product name.'),
  category: line(40).min(2, 'Enter the category, such as Capsule.'),
  size: line(40).default(''),
  badge: line(30).default(''),
  tagline: line(120).default(''),
  description: line(1500).default(''),
  highlights: list(8, 120),
  ingredients: list(30, 80),
  directions: line(500).default(''),
  price: moneySchema,
  mrp: optionalMoney.nullable().default(null),
  imageId: z.union([z.literal('').transform(() => null), z.uuid(), z.null()]).default(null),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isPublished: z.boolean().default(true),
})

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and dashes, such as rati-shakti-oil.')
  .max(60, 'Use at most 60 characters.')

const adminProduct = (p: SiteProduct) => ({
  ...publicProduct(p),
  id: p.id,
  slug: p.slug,
  price: p.price.toFixed(2),
  mrp: p.mrp?.toFixed(2) ?? null,
  imageId: p.imageId,
  sortOrder: p.sortOrder,
  isPublished: p.isPublished,
  updatedAt: p.updatedAt,
})

async function checkProduct(data: z.infer<typeof productSchema>) {
  if (data.mrp && new Prisma.Decimal(data.mrp).lt(data.price)) {
    throw badRequest('Please check the highlighted fields.', { mrp: 'The MRP cannot be below the selling price.' })
  }
  if (data.imageId && !(await db.siteMedia.findUnique({ where: { id: data.imageId } }))) {
    throw badRequest('Please check the highlighted fields.', { imageId: 'This image is no longer available.' })
  }
}

websiteRouter.get('/products', mayManage, async (_req, res) => {
  const products = await db.siteProduct.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] })
  res.json({ products: products.map(adminProduct) })
})

websiteRouter.post('/products', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const { slug, ...data } = productSchema.extend({ slug: slugSchema }).parse(req.body)
  await checkProduct(data)
  if (await db.siteProduct.findUnique({ where: { slug } })) {
    throw badRequest('Please check the highlighted fields.', { slug: 'Another product already uses this web name.' })
  }
  const product = await db.$transaction(async (tx) => {
    const created = await tx.siteProduct.create({ data: { ...data, slug } })
    await audit(tx, actor.id, 'website.product_added', created.id, { slug, name: created.name, price: data.price })
    return created
  })
  res.status(201).json({ product: adminProduct(product) })
})

// The web name (slug) never changes: carts and offers on the website point to it.
websiteRouter.put('/products/:id', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Product not found.')
  const data = productSchema.parse(req.body)
  await checkProduct(data)
  const product = await db.$transaction(async (tx) => {
    const before = await tx.siteProduct.findUnique({ where: { id } })
    if (!before) throw notFound('Product not found.')
    const after = await tx.siteProduct.update({ where: { id }, data })
    await audit(tx, actor.id, 'website.product_changed', id, {
      slug: before.slug,
      ...(before.price.toFixed(2) !== after.price.toFixed(2) && { price: { from: before.price.toFixed(2), to: after.price.toFixed(2) } }),
      ...(before.isPublished !== after.isPublished && { isPublished: after.isPublished }),
    })
    return after
  })
  res.json({ product: adminProduct(product) })
})

// ---------------------------------------------------------------------------
// Admin: offers
// ---------------------------------------------------------------------------

const offerSchema = z.object({
  title: line(80).min(3, 'Enter the offer title.'),
  tag: line(30).default(''),
  text: line(300).default(''),
  items: z.array(slugSchema).min(2, 'An offer needs at least 2 products.').max(10, 'Use at most 10 products.'),
  price: moneySchema,
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isPublished: z.boolean().default(true),
})

const adminOffer = (o: SiteOffer) => ({ ...publicOffer(o), id: o.id, slug: o.slug, price: o.price.toFixed(2), sortOrder: o.sortOrder, isPublished: o.isPublished })

async function checkOffer(data: z.infer<typeof offerSchema>) {
  const products = await db.siteProduct.findMany({ where: { slug: { in: data.items } } })
  if (new Set(products.map((p) => p.slug)).size !== new Set(data.items).size) {
    throw badRequest('Please check the highlighted fields.', { items: 'A product in this offer no longer exists.' })
  }
  const bySlug = new Map(products.map((p) => [p.slug, p.price]))
  const full = data.items.reduce((sum, slug) => sum.plus(bySlug.get(slug)!), new Prisma.Decimal(0))
  if (new Prisma.Decimal(data.price).gte(full)) {
    throw badRequest('Please check the highlighted fields.', { price: `The offer price must be below ${full.toFixed(2)}, the price of the products bought one by one.` })
  }
}

websiteRouter.get('/offers', mayManage, async (_req, res) => {
  const offers = await db.siteOffer.findMany({ orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }] })
  res.json({ offers: offers.map(adminOffer) })
})

websiteRouter.post('/offers', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const { slug, ...data } = offerSchema.extend({ slug: slugSchema }).parse(req.body)
  await checkOffer(data)
  if (await db.siteOffer.findUnique({ where: { slug } })) {
    throw badRequest('Please check the highlighted fields.', { slug: 'Another offer already uses this web name.' })
  }
  const offer = await db.$transaction(async (tx) => {
    const created = await tx.siteOffer.create({ data: { ...data, slug } })
    await audit(tx, actor.id, 'website.offer_added', created.id, { slug, price: data.price })
    return created
  })
  res.status(201).json({ offer: adminOffer(offer) })
})

websiteRouter.put('/offers/:id', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Offer not found.')
  const data = offerSchema.parse(req.body)
  await checkOffer(data)
  const offer = await db.$transaction(async (tx) => {
    if (!(await tx.siteOffer.findUnique({ where: { id } }))) throw notFound('Offer not found.')
    const after = await tx.siteOffer.update({ where: { id }, data })
    await audit(tx, actor.id, 'website.offer_changed', id, { slug: after.slug, price: data.price, isPublished: after.isPublished })
    return after
  })
  res.json({ offer: adminOffer(offer) })
})

// ---------------------------------------------------------------------------
// Admin: settings
// ---------------------------------------------------------------------------

websiteRouter.get('/settings', mayManage, async (_req, res) => {
  const rows = await db.siteSetting.findMany({ include: { updatedBy: { select: { fullName: true } } } })
  res.json({
    settings: Object.fromEntries(
      rows.filter((r) => r.key in SETTINGS).map((r) => [r.key, { value: r.value, updatedAt: r.updatedAt, by: r.updatedBy?.fullName ?? null }]),
    ),
  })
})

websiteRouter.put('/settings/:key', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const key = settingKeySchema.catch(() => {
    throw notFound('Setting not found.')
  }).parse(req.params.key)
  const value = SETTINGS[key].parse(req.body) as Prisma.InputJsonValue
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({ where: { key }, create: { key, value, updatedById: actor.id }, update: { value, updatedById: actor.id } })
    await audit(tx, actor.id, 'website.settings_changed', key, { key })
  })
  res.json({ ok: true })
})

