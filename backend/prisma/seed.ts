import { db } from '../src/db.js'
import { hashPassword, passwordSchema } from '../src/lib/password.js'
import { ADMIN_ROLE, MR_ROLE, TL_ROLE, type Permission } from '../src/permissions.js'

/** Safe to run repeatedly. It never overwrites permissions that Admin has changed. */
const roles: { key: string; name: string; permissions?: Permission[] }[] = [
  { key: ADMIN_ROLE, name: 'Admin' },
  {
    key: TL_ROLE,
    name: 'Team Leader',
    permissions: [
      'team.view', 'doctors.team', 'visits.team', 'orders.team',
      'attendance.own', 'attendance.team', 'tasks.own', 'tasks.team', 'targets.own', 'targets.team',
    ],
  },
  {
    key: MR_ROLE,
    name: 'Medical Representative',
    permissions: [
      'dashboard.view', 'products.view', 'doctors.own', 'visits.own',
      'orders.own', 'attendance.own', 'tasks.own', 'targets.own',
    ],
  },
  { key: 'DELIVERY', name: 'Delivery Boy', permissions: ['dashboard.view', 'attendance.own', 'tasks.own'] },
]

for (const { key, name, permissions } of roles) {
  if (await db.role.findUnique({ where: { key } })) continue
  await db.role.create({
    data: { key, name, permissions: { create: (permissions ?? []).map((permission) => ({ permission })) } },
  })
}

// The website as it was launched (Dec 2026). Added only once; after that Admin edits it in the app.
if ((await db.siteProduct.count()) === 0 && (await db.siteOffer.count()) === 0) {
  const herbs = ['Ashwagandha (Withania somnifera)', 'Kaunch Beej (Mucuna pruriens)', 'Safed Musli (Chlorophytum borivilianum)', 'Vidarikand (Pueraria tuberosa)', 'Gokhru (Tribulus terrestris)', 'Shatavari (Asparagus racemosus)', 'Baheda (Terminalia bellirica)', 'Harad (Terminalia chebula)', 'Amla (Phyllanthus emblica)', 'Shilajit (Asphaltum punjabianum)']
  const powderGrams = [15, 12, 10, 12, 12, 10, 8, 6, 10, 5]
  // As printed on the packs, copied from the website's own data.
  const products = [
    {
      slug: 'rati-shakti-capsule', name: 'Rati Shakti Capsule', category: 'Capsules', size: '30 capsules', badge: 'New launch',
      tagline: 'Strength · Energy · Vitality',
      description: 'An Ayurvedic supplement from Charak Ayurveda in 500 mg hard gelatin capsules, made with ten classical botanicals including Ashwagandha, Safed Musli and Shilajit.',
      highlights: ['Strength', 'Energy', 'Vitality'],
      ingredients: herbs.map((h) => `${h} — 50 mg`),
      directions: 'Take one capsule daily with milk or water, approximately one hour after a meal.',
      price: '3999.00',
    },
    {
      slug: 'rati-shakti-powder', name: 'Rati Shakti Powder', category: 'Powder', size: '100 g',
      tagline: 'Strength · Stamina · Vitality',
      description: 'Rati Shakti in powder form — an Ayurvedic preparation of ten classical botanicals in a 100 g amber jar with its gift carton.',
      highlights: ['Strength', 'Stamina', 'Vitality'],
      ingredients: herbs.map((h, i) => `${h} — ${powderGrams[i]} g`),
      directions: 'Take one spoonful daily with milk or water, approximately one hour after a meal.',
      price: '2999.00',
    },
    {
      // As printed on the pack (client photos, Dec 2026). Ingredients still to come from the client.
      slug: 'rati-shakti-oil', name: 'Rati Shakti Oil', category: 'Oil', size: '50 ml spray',
      tagline: 'Herbal Massage Oil · For Hair · Skin · Body',
      description: 'Rati Shakti Herbal Massage Oil from Charak Ayurveda, in a 50 ml spray bottle, for hair, skin and body.',
      price: '1999.00',
    },
    {
      slug: 'rati-shakti-majun', name: 'Rati Shakti Majun', category: 'Majun', size: '100 g',
      tagline: 'Herbal Avaleh · Strength · Vitality · Wellness',
      description: 'Rati Shakti Majun, an Ayurvedic herbal avaleh from Charak Ayurveda, in a 100 g jar.',
      highlights: ['Strength', 'Vitality', 'Wellness'],
      price: '2999.00',
    },
  ]
  await db.siteProduct.createMany({ data: products.map((p, i) => ({ ...p, sortOrder: i * 10 })) })
  // Demo offer prices, still to be confirmed by the client.
  await db.siteOffer.createMany({
    data: [
      {
        slug: 'offer-capsule-powder', title: 'Capsule + Powder duo', tag: 'Combo offer',
        text: 'One Rati Shakti Capsule and one Rati Shakti Powder, packed as one order.',
        items: ['rati-shakti-capsule', 'rati-shakti-powder'], price: '6299.00', sortOrder: 0,
      },
      {
        slug: 'offer-capsule-two', title: 'Two-month capsule pack', tag: 'Save more',
        text: 'Two packs of Rati Shakti Capsule (30 capsules each).',
        items: ['rati-shakti-capsule', 'rati-shakti-capsule'], price: '7499.00', sortOrder: 10,
      },
      {
        slug: 'offer-complete-range', title: 'The complete range', tag: 'Best value',
        text: 'The whole Rati Shakti range — Capsule, Powder, Oil and Majun.',
        items: products.map((p) => p.slug), price: '10499.00', sortOrder: 20,
      },
    ],
  })
  console.log('Website products and offers added.')
}
if ((await db.siteSetting.count()) === 0) {
  await db.siteSetting.createMany({
    data: [
      { key: 'store', value: { gstRate: 5, pricesIncludeGst: true, checkoutNote: 'Our team confirms delivery and payment with you on WhatsApp.' } },
      {
        key: 'contact',
        value: {
          whatsappNumber: '919711654213',
          phoneDisplay: '+91 97116 54213',
          email: 'official@ayurvedacharak.com',
          address: '2nd Floor, Plot No. 3, Sainik Vihar, Rajapur Khurd, Mohan Garden, New Delhi – 110059',
          hours: 'Monday – Saturday, 9:00 AM – 6:00 PM',
        },
      },
      {
        key: 'announcements',
        value: {
          lines: [
            'Free consultation with our BAMS doctor',
            'Order in one tap on WhatsApp',
            'Ayurvedic formulations by Charak Ayurveda',
            'Ingredients printed on every pack',
            'Combo offers now live',
          ],
        },
      },
    ],
  })
}

// Seller details for GST invoices, from the GST (REG-06) and Udyam certificates. A proprietorship, so the
// legal name is the proprietor's. Bank details are entered in the app (Sales → Invoice settings), not kept here.
if (!(await db.siteSetting.findUnique({ where: { key: 'business' } }))) {
  await db.siteSetting.create({
    data: {
      key: 'business',
      value: {
        legalName: 'Vinita Sharma',
        tradeName: 'Charak Ayurveda',
        address: 'Second Floor, Plot No. 3, Phase 1 Mohan Garden, Sainik Vihar, New Delhi, Delhi 110059',
        gstin: '07SXUPS2981B1ZI',
        udyam: 'UDYAM-DL-11-0168179',
        phone: '+91 97116 54213',
        email: 'official@ayurvedacharak.com',
        bankName: '', accountName: '', accountNumber: '', ifsc: '', upiId: '',
        invoicePrefix: 'CA',
        terms: '',
      },
    },
  })
  console.log('Invoice company details added.')
}

const hasAdmin = await db.user.count({ where: { roles: { some: { role: { key: ADMIN_ROLE } } } } })
if (hasAdmin) {
  console.log('Roles ready. An Admin already exists, so none was created.')
} else {
  const password = passwordSchema.safeParse(process.env.SEED_ADMIN_PASSWORD ?? '')
  if (!password.success) {
    console.error('Set SEED_ADMIN_PASSWORD in backend/.env (at least 10 characters), then run this again.')
    process.exitCode = 1
  } else {
    const username = (process.env.SEED_ADMIN_USERNAME || 'admin').trim().toLowerCase()
    await db.user.create({
      data: {
        username,
        fullName: process.env.SEED_ADMIN_NAME || 'Admin',
        passwordHash: await hashPassword(password.data),
        roles: { create: { role: { connect: { key: ADMIN_ROLE } } } },
      },
    })
    console.log(`Roles ready. First Admin created: ${username}. A new password is required at first login.`)
  }
}
await db.$disconnect()
