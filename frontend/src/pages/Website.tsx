import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, ImagePlus, Pencil, Plus } from 'lucide-react'
import { useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { CheckRow, FormError, TextField } from '@/components/ui/field'
import { api, ApiError, fieldErrors, formError } from '@/lib/api'
import { money, showTime } from '@/lib/products'
import { useSave } from '@/lib/save'
import { cn } from '@/lib/utils'

const WEBSITE_URL = (import.meta.env.VITE_WEBSITE_URL as string | undefined) || 'https://www.ayurvedacharak.com'

interface WebProduct {
  id: string
  slug: string
  name: string
  category: string
  size: string
  badge: string
  tagline: string
  description: string
  highlights: string[]
  ingredients: string[]
  directions: string
  price: string
  mrp: string | null
  image: string | null
  imageId: string | null
  sortOrder: number
  isPublished: boolean
}

interface WebOffer {
  id: string
  slug: string
  title: string
  tag: string
  text: string
  items: string[]
  price: string
  sortOrder: number
  isPublished: boolean
}

interface Media {
  id: string
  mime: string
  url: string
  createdAt: string
  usedBy: number
}

const useWebProducts = () =>
  useQuery({ queryKey: ['web-products'], queryFn: async () => (await api<{ products: WebProduct[] }>('/website/products')).products })
const useMedia = () => useQuery({ queryKey: ['web-media'], queryFn: async () => (await api<{ media: Media[] }>('/website/media')).media })

const lines = (text: FormDataEntryValue | null) =>
  String(text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

function TextArea({ label, hint, error, ...props }: ComponentProps<'textarea'> & { label: string; hint?: string; error?: string }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={!!error}
        className="w-full rounded-lg border border-sandstone bg-white px-3 py-2 text-base aria-invalid:border-danger"
        {...props}
      />
      {note && <p className={cn('text-sm', error ? 'text-danger' : 'text-muted')}>{note}</p>}
    </div>
  )
}

const LiveNote = () => (
  <p className="mb-4 rounded-lg border border-sandstone bg-sand/50 px-3 py-2 text-sm">
    Changes show on the website within about a minute.{' '}
    <a href={WEBSITE_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline underline-offset-4">
      Open website <ExternalLink className="size-3.5" />
    </a>
  </p>
)

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export function WebProductsPage() {
  const query = useWebProducts()
  const [editing, setEditing] = useState<WebProduct | 'new' | null>(null)
  return (
    <>
      <PageHeader
        title="Web products"
        text="The product cards customers see on the website. Prices here are the MRP shown to customers."
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Add product
          </Button>
        }
      />
      <LiveNote />
      <QueryView query={query}>
        {(products) =>
          products.length === 0 ? (
            <EmptyState title="No products on the website yet" />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((p) => (
                <li key={p.id} className="flex gap-3 rounded-xl border border-sandstone bg-paper p-3">
                  <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-sand">
                    {p.image ? <img src={p.image} alt="" className="size-full object-cover" /> : <span className="text-[10px] text-muted">Site photo</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">{p.name}</p>
                    <p className="text-sm text-muted">{[p.category, p.size].filter(Boolean).join(' · ')}</p>
                    <p className="mt-1 font-semibold tabular-nums">
                      {money(p.price)}
                      {p.mrp && <span className="ml-2 text-sm font-normal text-muted line-through">{money(p.mrp)}</span>}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {!p.isPublished && <Badge tone="danger">Hidden</Badge>}
                      {p.badge && <Badge>{p.badge}</Badge>}
                    </div>
                  </div>
                  <Button variant="ghost" className="-m-1 self-start px-3" onClick={() => setEditing(p)}>
                    <Pencil /> <span className="sr-only">Edit {p.name}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      {editing && <ProductForm product={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function ProductForm({ product, onClose }: { product?: WebProduct; onClose: () => void }) {
  const save = useSave(product ? `/website/products/${product.id}` : '/website/products', product ? 'PUT' : 'POST', onClose)
  const errors = fieldErrors(save.error)
  const [imageId, setImageId] = useState<string | null>(product?.imageId ?? null)
  const [isPublished, setIsPublished] = useState(product?.isPublished ?? true)
  const [picking, setPicking] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form) as Record<string, string>
    save.mutate({
      ...values,
      highlights: lines(form.get('highlights')),
      ingredients: lines(form.get('ingredients')),
      sortOrder: Number(values.sortOrder) || 0,
      imageId,
      isPublished,
    })
  }
  return (
    <Dialog title={product ? `Edit ${product.name}` : 'Add a web product'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <div className="flex items-center gap-3">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-sand">
            {imageId ? <img src={`/api/public/media/${imageId}`} alt="" className="size-full object-cover" /> : <span className="px-1 text-center text-[10px] text-muted">Website’s own photo</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPicking(true)}>
              <ImagePlus /> {imageId ? 'Change photo' : 'Choose photo'}
            </Button>
            {imageId && (
              <Button variant="ghost" onClick={() => setImageId(null)}>
                Remove
              </Button>
            )}
          </div>
        </div>
        {errors.imageId && <p className="text-sm text-danger">{errors.imageId}</p>}
        <TextField label="Product name" name="name" defaultValue={product?.name} required error={errors.name} />
        {!product && (
          <TextField
            label="Web name"
            name="slug"
            required
            placeholder="rati-shakti-oil"
            hint="Used in links and carts. It cannot be changed later."
            error={errors.slug}
          />
        )}
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Category" name="category" placeholder="Capsule" defaultValue={product?.category} required error={errors.category} />
          <TextField label="Pack size (optional)" name="size" placeholder="60 capsules" defaultValue={product?.size} error={errors.size} />
          <TextField label="Price (₹)" name="price" inputMode="decimal" defaultValue={product?.price} required error={errors.price} />
          <TextField label="Higher MRP to strike out (optional)" name="mrp" inputMode="decimal" defaultValue={product?.mrp ?? ''} error={errors.mrp} />
          <TextField label="Badge (optional)" name="badge" placeholder="Coming soon" defaultValue={product?.badge} error={errors.badge} />
          <TextField label="Order on page" name="sortOrder" inputMode="numeric" defaultValue={product?.sortOrder ?? 0} error={errors.sortOrder} />
        </div>
        <TextField label="Short line (optional)" name="tagline" defaultValue={product?.tagline} error={errors.tagline} />
        <TextArea label="Description (optional)" name="description" defaultValue={product?.description} error={errors.description} />
        <TextArea label="Highlights (optional)" name="highlights" hint="One per line." defaultValue={product?.highlights.join('\n')} error={errors.highlights} />
        <TextArea label="Ingredients (optional)" name="ingredients" hint="One per line, as printed on the pack." defaultValue={product?.ingredients.join('\n')} error={errors.ingredients} />
        <TextArea label="How to use (optional)" name="directions" defaultValue={product?.directions} error={errors.directions} />
        <CheckRow label="Show on website" detail="Hidden products and the offers that include them are not shown." checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
        <p className="text-xs text-muted">Write only what is true and approved. Claims about cures are not allowed for Ayurvedic medicines.</p>
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={product ? 'Save changes' : 'Add product'} />
      </form>
      {picking && (
        <MediaPicker
          onPick={(id) => {
            setImageId(id)
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </Dialog>
  )
}

function MediaPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const media = useMedia()
  return (
    <Dialog title="Choose a photo" description="Square photos on a white background look best." onClose={onClose}>
      <Uploader onDone={onPick} />
      <QueryView query={media}>
        {(list) => (
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {list.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m.id)} className="block aspect-square w-full overflow-hidden rounded-lg border border-sandstone hover:ring-2 hover:ring-bronze-dark">
                  <img src={m.url} alt="" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Dialog>
  )
}

function Uploader({ onDone }: { onDone?: (id: string) => void }) {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const upload = async (file: File) => {
    setError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setError('Choose a JPEG, PNG or WebP image.')
    if (file.size > 2 * 1024 * 1024) return setError('The image must be under 2 MB.')
    setBusy(true)
    try {
      const res = await fetch('/api/website/media', { method: 'POST', headers: { 'Content-Type': file.type }, body: file })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'UNKNOWN', data?.error?.message ?? 'Not uploaded. Please try again.')
      await queryClient.invalidateQueries({ queryKey: ['web-media'] })
      onDone?.(data.id)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Not uploaded. Please try again.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
      <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus /> {busy ? 'Uploading…' : 'Upload a photo'}
      </Button>
      <FormError message={error} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

export function WebOffersPage() {
  const query = useQuery({ queryKey: ['web-offers'], queryFn: async () => (await api<{ offers: WebOffer[] }>('/website/offers')).offers })
  const products = useWebProducts()
  const [editing, setEditing] = useState<WebOffer | 'new' | null>(null)
  const nameOf = (slug: string) => products.data?.find((p) => p.slug === slug)?.name ?? slug
  const fullPrice = (o: WebOffer) => o.items.reduce((sum, slug) => sum + Number(products.data?.find((p) => p.slug === slug)?.price ?? 0), 0)
  return (
    <>
      <PageHeader
        title="Offers"
        text="Combo prices on the website. An offer shows only while all its products are shown."
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Add offer
          </Button>
        }
      />
      <LiveNote />
      <QueryView query={query}>
        {(offers) =>
          offers.length === 0 ? (
            <EmptyState title="No offers yet" />
          ) : (
            <ul className="space-y-3">
              {offers.map((o) => (
                <li key={o.id} className="flex flex-col gap-2 rounded-xl border border-sandstone bg-paper p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {o.title} {o.tag && <Badge>{o.tag}</Badge>} {!o.isPublished && <Badge tone="danger">Hidden</Badge>}
                    </p>
                    <p className="text-sm text-muted">{o.items.map(nameOf).join(' + ')}</p>
                  </div>
                  <p className="tabular-nums">
                    <span className="font-semibold">{money(o.price)}</span>
                    {products.data && <span className="ml-2 text-sm text-muted line-through">{money(String(fullPrice(o)))}</span>}
                  </p>
                  <Button variant="ghost" className="self-start px-3 sm:self-auto" onClick={() => setEditing(o)}>
                    <Pencil /> Edit<span className="sr-only"> {o.title}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      {editing && products.data && (
        <OfferForm offer={editing === 'new' ? undefined : editing} products={products.data} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

function OfferForm({ offer, products, onClose }: { offer?: WebOffer; products: WebProduct[]; onClose: () => void }) {
  const save = useSave(offer ? `/website/offers/${offer.id}` : '/website/offers', offer ? 'PUT' : 'POST', onClose)
  const errors = fieldErrors(save.error)
  const [count, setCount] = useState<Record<string, number>>(() => {
    const start: Record<string, number> = {}
    for (const slug of offer?.items ?? []) start[slug] = (start[slug] ?? 0) + 1
    return start
  })
  const [isPublished, setIsPublished] = useState(offer?.isPublished ?? true)
  const items = Object.entries(count).flatMap(([slug, n]) => Array<string>(n).fill(slug))
  const full = items.reduce((sum, slug) => sum + Number(products.find((p) => p.slug === slug)?.price ?? 0), 0)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    save.mutate({ ...values, items, sortOrder: Number(values.sortOrder) || 0, isPublished })
  }
  return (
    <Dialog title={offer ? `Edit ${offer.title}` : 'Add an offer'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <TextField label="Title" name="title" defaultValue={offer?.title} required error={errors.title} />
        {!offer && <TextField label="Web name" name="slug" required placeholder="offer-oil-majun" hint="Cannot be changed later." error={errors.slug} />}
        <fieldset className="space-y-1">
          <legend className="mb-1 text-sm font-semibold">Products in the offer</legend>
          {products.map((p) => (
            <div key={p.slug} className="flex items-center justify-between gap-3 rounded-lg px-1 py-1">
              <span className="text-sm">
                {p.name} <span className="text-muted">{money(p.price)}</span>
              </span>
              <input
                aria-label={`How many ${p.name}`}
                inputMode="numeric"
                value={count[p.slug] || ''}
                placeholder="0"
                onChange={(e) => setCount((now) => ({ ...now, [p.slug]: Math.min(10, Number(e.target.value.replace(/\D/g, '')) || 0) }))}
                className="h-10 w-16 rounded-lg border border-sandstone bg-white text-center text-base"
              />
            </div>
          ))}
          {errors.items && <p className="text-sm text-danger">{errors.items}</p>}
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Offer price (₹)" name="price" inputMode="decimal" defaultValue={offer?.price} required hint={`Bought one by one: ${money(String(full))}`} error={errors.price} />
          <TextField label="Tag (optional)" name="tag" placeholder="Best value" defaultValue={offer?.tag} error={errors.tag} />
        </div>
        <TextField label="Line under the title (optional)" name="text" defaultValue={offer?.text} error={errors.text} />
        <TextField label="Order on page" name="sortOrder" inputMode="numeric" defaultValue={offer?.sortOrder ?? 0} error={errors.sortOrder} />
        <CheckRow label="Show on website" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={offer ? 'Save changes' : 'Add offer'} />
      </form>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

interface Settings {
  store?: { value: { gstRate: number; pricesIncludeGst: boolean; checkoutNote: string }; updatedAt: string; by: string | null }
  contact?: { value: { whatsappNumber: string; phoneDisplay: string; email: string; address: string; hours: string }; updatedAt: string; by: string | null }
  announcements?: { value: { lines: string[] }; updatedAt: string; by: string | null }
}

export function WebSettingsPage() {
  const query = useQuery({ queryKey: ['web-settings'], queryFn: async () => (await api<{ settings: Settings }>('/website/settings')).settings })
  return (
    <>
      <PageHeader title="Contact & banners" text="Details shown across the website." />
      <LiveNote />
      <QueryView query={query}>
        {(s) => (
          <div className="grid gap-6 lg:grid-cols-2">
            <ContactForm current={s.contact} />
            <div className="space-y-6">
              <AnnouncementsForm current={s.announcements} />
              <StoreForm current={s.store} />
            </div>
          </div>
        )}
      </QueryView>
    </>
  )
}

function Card({ title, saved, children }: { title: string; saved?: { updatedAt: string; by: string | null }; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border border-sandstone bg-paper p-5">
      <h2 className="text-lg font-medium">{title}</h2>
      {saved && (
        <p className="mb-4 text-xs text-muted">
          Last saved {showTime(saved.updatedAt)}
          {saved.by && ` by ${saved.by}`}
        </p>
      )}
      {!saved && <p className="mb-4 text-xs text-muted">Not set here yet; the website uses its built-in text.</p>}
      {children}
    </section>
  )
}

function SaveRow({ pending, done }: { pending: boolean; done: boolean }) {
  return (
    <div className="flex items-center justify-end gap-3 pt-1">
      {done && <span className="text-sm text-success">Saved</span>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
      </Button>
    </div>
  )
}

function ContactForm({ current }: { current: Settings['contact'] }) {
  const save = useSave('/website/settings/contact', 'PUT', () => undefined)
  const errors = fieldErrors(save.error)
  const v = current?.value
  return (
    <Card title="Contact details" saved={current}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(Object.fromEntries(new FormData(e.currentTarget)))
        }}
        className="space-y-4"
        autoComplete="off"
      >
        <FormError message={formError(save.error)} />
        <TextField label="WhatsApp number" name="whatsappNumber" inputMode="numeric" placeholder="919711654213" defaultValue={v?.whatsappNumber} required hint="91 followed by the 10-digit number." error={errors.whatsappNumber} />
        <TextField label="Phone as shown" name="phoneDisplay" placeholder="+91 97116 54213" defaultValue={v?.phoneDisplay} required error={errors.phoneDisplay} />
        <TextField label="Email (optional)" name="email" type="email" defaultValue={v?.email} error={errors.email} />
        <TextArea label="Address" name="address" defaultValue={v?.address} error={errors.address} />
        <TextField label="Opening hours" name="hours" defaultValue={v?.hours} error={errors.hours} />
        <SaveRow pending={save.isPending} done={save.isSuccess} />
      </form>
    </Card>
  )
}

function AnnouncementsForm({ current }: { current: Settings['announcements'] }) {
  const save = useSave('/website/settings/announcements', 'PUT', () => undefined)
  const errors = fieldErrors(save.error)
  const fieldError = Object.entries(errors).find(([k]) => k.startsWith('lines'))?.[1]
  return (
    <Card title="Scrolling announcement bar" saved={current}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate({ lines: lines(new FormData(e.currentTarget).get('lines')) })
        }}
        className="space-y-4"
      >
        <FormError message={formError(save.error)} />
        <TextArea label="Lines" name="lines" rows={6} defaultValue={current?.value.lines.join('\n')} hint="One per line, up to 10. Keep every line true." error={fieldError} />
        <SaveRow pending={save.isPending} done={save.isSuccess} />
      </form>
    </Card>
  )
}

function StoreForm({ current }: { current: Settings['store'] }) {
  const save = useSave('/website/settings/store', 'PUT', () => undefined)
  const errors = fieldErrors(save.error)
  const [included, setIncluded] = useState(current?.value.pricesIncludeGst ?? true)
  return (
    <Card title="Cart and GST" saved={current}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
          save.mutate({ gstRate: Number(values.gstRate), pricesIncludeGst: included, checkoutNote: values.checkoutNote })
        }}
        className="space-y-4"
      >
        <FormError message={formError(save.error)} />
        <TextField label="GST rate (%)" name="gstRate" inputMode="decimal" defaultValue={current?.value.gstRate ?? 5} required error={errors.gstRate} />
        <CheckRow label="Prices already include GST" detail="Keep this on when the prices are MRPs." checked={included} onChange={(e) => setIncluded(e.target.checked)} />
        <TextField label="Note under the cart total" name="checkoutNote" defaultValue={current?.value.checkoutNote} error={errors.checkoutNote} />
        <SaveRow pending={save.isPending} done={save.isSuccess} />
      </form>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------

export function WebMediaPage() {
  const media = useMedia()
  return (
    <>
      <PageHeader title="Images" text="Photos for the website. JPEG, PNG or WebP under 2 MB. Choose them in Web products." />
      <div className="mb-4">
        <Uploader />
      </div>
      <QueryView query={media}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState title="No images yet" text="Upload pack photos here, then pick them for a product." />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {list.map((m) => (
                <li key={m.id} className="overflow-hidden rounded-xl border border-sandstone bg-paper">
                  <img src={m.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                  <p className="px-3 py-2 text-xs text-muted">
                    {showTime(m.createdAt)} · {m.usedBy ? `used by ${m.usedBy}` : 'not used'}
                  </p>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </>
  )
}
