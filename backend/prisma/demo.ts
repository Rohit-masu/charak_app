// Demo data for testing and client demos. Runs only with DEMO_DATA=1, and only on a database without orders.
// Never set DEMO_DATA on the real server: it creates users with a known password.
import { randomUUID } from 'node:crypto'
import { db } from '../src/db.js'
import { hashPassword } from '../src/lib/password.js'
import { addDays, today } from '../src/lib/dates.js'
import { lineMoney } from '../src/modules/orders.js'

if (process.env.DEMO_DATA !== '1') throw new Error('Set DEMO_DATA=1 to add demo data.')
if (await db.order.count()) {
  console.log('Demo data already present.')
  process.exit(0)
}
// On a public trial server set DEMO_PASSWORD, so the demo logins are not the one written here.
const demoPassword = process.env.DEMO_PASSWORD || 'Demo@2026pass'
const hash = await hashPassword(demoPassword)
await db.user.updateMany({ where: { username: 'admin' }, data: { mustChangePassword: false, passwordHash: hash } })
const admin = await db.user.findFirstOrThrow({ where: { username: 'admin' } })
const role = (key: string) => db.role.findFirstOrThrow({ where: { key } })
const mk = async (username: string, fullName: string, key: string) =>
  db.user.create({ data: { username, fullName, passwordHash: hash, mustChangePassword: false, roles: { create: { roleId: (await role(key)).id } } } })
const ravi = await mk('ravi', 'Ravi Kumar', 'MR')
const amit = await mk('amit', 'Amit Verma', 'MR')
const sunita = await mk('sunita', 'Sunita Sharma', 'TL')
await db.teamAssignment.createMany({ data: [{ leaderId: sunita.id, memberId: ravi.id }, { leaderId: sunita.id, memberId: amit.id }] })

const capsule = await db.product.create({ data: { name: 'Rati Shakti Capsule', packSize: '60 caps', price: '1250', mrp: '3999', gstRate: '5', category: 'Capsule' } })
const powder = await db.product.create({ data: { name: 'Rati Shakti Powder', packSize: '100 g', price: '900', mrp: '2999', gstRate: '5', category: 'Powder' } })
await db.productBatch.createMany({
  data: [
    { productId: capsule.id, batchNo: 'RSC-2611', expiryDate: addDays(today(), 420), qtyAvailable: 300 },
    { productId: capsule.id, batchNo: 'RSC-2605', expiryDate: addDays(today(), 75), qtyAvailable: 40 },
    { productId: powder.id, batchNo: 'RSP-2610', expiryDate: addDays(today(), 380), qtyAvailable: 200 },
  ],
})
const doctors = []
for (const [name, clinic, area, mr] of [
  ['Dr Meera Joshi', 'Joshi Ayurveda Clinic', 'Uttam Nagar', ravi],
  ['Dr Arvind Rao', 'Rao Wellness Centre', 'Dwarka', ravi],
  ['Dr Kavita Singh', 'Singh Ayur Care', 'Janakpuri', amit],
] as const) {
  doctors.push(
    await db.doctor.create({
      data: {
        name, clinicName: clinic, area, city: 'New Delhi', phone: '9811000000', status: 'APPROVED', consentAt: new Date(),
        assignedMrId: mr.id, createdById: mr.id, decidedById: admin.id, decidedAt: new Date(), requestId: randomUUID(), lat: 28.62, lng: 77.05,
      },
    }),
  )
}
const statuses = ['DELIVERED', 'DELIVERED', 'DISPATCHED', 'CONFIRMED', 'PLACED', 'DELIVERED', 'PLACED', 'CANCELLED', 'DELIVERED', 'DISPATCHED'] as const
for (let i = 0; i < 18; i++) {
  const doctor = doctors[i % 3]!
  const placedAt = new Date(Date.now() - (i * 1.6 + 0.2) * 86_400_000)
  const items = [
    { p: capsule, qty: 2 + (i % 4) },
    ...(i % 2 ? [{ p: powder, qty: 1 + (i % 3) }] : []),
  ]
  let subtotal = 0
  let gst = 0
  const lines = items.map(({ p, qty }) => {
    const m = lineMoney(p.price, p.gstRate, qty)
    subtotal += m.lineTotal.toNumber()
    gst += m.gstAmount.toNumber()
    return { productId: p.id, productName: p.name, packSize: p.packSize, qty, unitPrice: p.price, gstRate: p.gstRate, ...m }
  })
  const status = statuses[i % statuses.length]!
  const total = +(subtotal + gst).toFixed(2)
  const paid = status === 'DELIVERED' ? (i % 3 === 0 ? +(total / 2).toFixed(2) : total) : 0
  const order = await db.order.create({
    data: {
      doctorId: doctor.id, mrId: doctor.assignedMrId, status, placedAt, subtotal, gstAmount: gst, total, paidAmount: paid, requestId: randomUUID(),
      confirmedAt: status !== 'PLACED' && status !== 'CANCELLED' ? placedAt : null,
      dispatchedAt: ['DISPATCHED', 'DELIVERED'].includes(status) ? placedAt : null,
      deliveredAt: status === 'DELIVERED' ? placedAt : null,
      cancelledAt: status === 'CANCELLED' ? placedAt : null,
      cancelReason: status === 'CANCELLED' ? 'Doctor asked to change quantity' : null,
      items: { create: lines },
    },
  })
  if (paid) {
    await db.payment.create({
      data: { orderId: order.id, amount: paid, mode: i % 2 ? 'UPI' : 'CASH', receivedOn: today(), reference: i % 2 ? `UTR${4410 + i}` : null, recordedById: admin.id, requestId: randomUUID() },
    })
  }
  await db.visit.create({
    data: { mrId: doctor.assignedMrId, doctorId: doctor.id, checkinAt: placedAt, lat: 28.62, lng: 77.05, accuracyM: 12, distanceM: 30, outcome: 'MET', requestId: randomUUID() },
  })
}
await db.attendance.create({
  data: { userId: ravi.id, day: today(), startAt: new Date(Date.now() - 3 * 3_600_000), startLat: 28.62, startLng: 77.05, startAccuracyM: 14 },
})
await db.task.createMany({
  data: [
    { title: 'Collect pending payment from Dr Meera Joshi', assigneeId: ravi.id, assignedById: sunita.id, dueDate: addDays(today(), 2), doctorId: doctors[0]!.id, requestId: randomUUID() },
    { title: 'Leave Powder samples at Rao Wellness Centre', assigneeId: ravi.id, assignedById: admin.id, dueDate: addDays(today(), -1), requestId: randomUUID() },
    { title: 'Introduce Rati Shakti Oil to Dr Kavita Singh', assigneeId: amit.id, assignedById: sunita.id, requestId: randomUUID() },
  ],
})
const month = new Date(today().toISOString().slice(0, 8) + '01')
await db.target.createMany({
  data: [
    { userId: ravi.id, month, visits: 60, orderValue: '50000', setById: admin.id },
    { userId: amit.id, month, visits: 50, orderValue: '40000', setById: admin.id },
  ],
})
console.log(`Demo data added. Users: admin / ravi / amit / sunita, password ${process.env.DEMO_PASSWORD ? '(DEMO_PASSWORD)' : demoPassword}`)
await db.$disconnect()
