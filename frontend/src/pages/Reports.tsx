import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, PageHeader, QueryView } from '@/components/states'
import { TextField } from '@/components/ui/field'
import { api } from '@/lib/api'
import { todayInIndia } from '@/lib/doctors'
import { money, showDate } from '@/lib/products'
import { ORDER_STATUS, queryOf, type OrderStatus } from '@/lib/sales'

interface Summary {
  from: string
  to: string
  orders: { count: number; value: string }
  byStatus: Partial<Record<OrderStatus, number>>
  received: string
  outstanding: string
  visits: number
  newDoctors: number
  pendingDoctors: number
  startedToday: number
  topProducts: { productId: string; name: string; qty: number; value: string }[]
  people: { id: string; fullName: string; visits: number; orders: number; orderValue: string; collected: string }[]
  days: { day: string; orderValue: string; orders: number; visits: number }[]
}

const shiftDays = (day: string, days: number) => new Date(new Date(day).getTime() + days * 86_400_000).toISOString().slice(0, 10)
const short = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })
const rupeesShort = (value: number) => `₹${short.format(value)}`

export function ReportsPage() {
  const [from, setFrom] = useState(() => shiftDays(todayInIndia(), -29))
  const [to, setTo] = useState(todayInIndia)
  const range = queryOf({ from, to })
  const query = useQuery({ queryKey: ['reports', range], queryFn: () => api<Summary>(`/reports/summary${range}`) })

  return (
    <>
      <PageHeader title="Reports" text="Sales, collections and field work for the chosen dates." />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="w-40">
          <TextField label="From" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </div>
        <div className="w-40">
          <TextField label="To" type="date" value={to} min={from} max={todayInIndia()} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['orders', 'payments', 'visits', 'attendance'] as const).map((kind) => (
            <a
              key={kind}
              href={`/api/reports/export/${kind}${range}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-sandstone bg-paper px-3 text-sm font-semibold capitalize hover:bg-sand"
            >
              <Download className="size-4" /> {kind} CSV
            </a>
          ))}
        </div>
      </div>
      <QueryView query={query}>
        {(s) => (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile label="Order value" value={money(s.orders.value)} note={`${s.orders.count} orders, cancelled not counted`} />
              <Tile label="Money received" value={money(s.received)} note="Payments dated in this period" />
              <Tile label="Due now" value={money(s.outstanding)} note="All open orders, any date" to="/orders?payment=UNPAID" />
              <Tile label="Visits" value={String(s.visits)} note={`${s.newDoctors} new doctors added`} />
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {(['PLACED', 'CONFIRMED', 'DISPATCHED', 'DELIVERED'] as const).map((status) => (
                <Tile key={status} small label={`Orders ${ORDER_STATUS[status].toLowerCase()}`} value={String(s.byStatus[status] ?? 0)} />
              ))}
            </div>
            <DailyChart days={s.days} />
            <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
              <People people={s.people} />
              <TopProducts products={s.topProducts} />
            </div>
            <p className="text-sm text-muted">
              {s.pendingDoctors} {s.pendingDoctors === 1 ? 'doctor is' : 'doctors are'} waiting for approval ·{' '}
              {s.startedToday} {s.startedToday === 1 ? 'person' : 'people'} started work today.
            </p>
          </div>
        )}
      </QueryView>
    </>
  )
}

function Tile({ label, value, note, to, small }: { label: string; value: string; note?: string; to?: string; small?: boolean }) {
  const body = (
    <>
      <span className="block text-sm text-muted">{label}</span>
      <span className={`block font-display tabular-nums ${small ? 'text-2xl' : 'text-3xl'}`}>{value}</span>
      {note && <span className="mt-1 block text-xs text-muted">{note}</span>}
    </>
  )
  const className = 'rounded-xl border border-sandstone bg-paper p-4'
  return to ? (
    <Link to={to} className={`${className} hover:bg-sand`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** Order value per day: one hue, thin bars rounded at the top, a tooltip on each day. */
function DailyChart({ days }: { days: Summary['days'] }) {
  const values = days.map((d) => Number(d.orderValue))
  const max = Math.max(...values, 0)
  const tick = max > 0 ? niceStep(max) : 0
  const top = tick * Math.ceil(max / tick || 1)
  const showEvery = Math.ceil(days.length / 8)
  return (
    <section aria-label="Order value per day" className="rounded-xl border border-sandstone bg-paper p-4">
      <h2 className="text-lg font-medium">Order value per day</h2>
      {max === 0 ? (
        <p className="mt-2 text-sm text-muted">No orders in this period.</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-[3.5rem_1fr] gap-2" aria-hidden>
            <div className="relative h-48 text-right text-[11px] text-muted tabular-nums">
              {[1, 0.5, 0].map((f) => (
                <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
                  {rupeesShort(top * f)}
                </span>
              ))}
            </div>
            <div className="relative h-48 border-b border-sandstone">
              {[0, 0.5].map((f) => (
                <div key={f} className="absolute inset-x-0 border-t border-dashed border-sandstone/70" style={{ top: `${f * 100}%` }} />
              ))}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {days.map((d, i) => (
                  <div key={d.day} className="group relative flex h-full flex-1 items-end justify-center">
                    <div
                      className="w-full max-w-5 rounded-t-[4px] bg-bronze-dark group-hover:bg-charcoal"
                      style={{ height: `${(values[i]! / top) * 100}%`, minHeight: values[i] ? 2 : 0 }}
                    />
                    <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max rounded-lg bg-charcoal px-2.5 py-1.5 text-xs text-ivory shadow-lg group-hover:block">
                      <span className="block font-semibold">{showDate(d.day)}</span>
                      {money(d.orderValue)} · {d.orders} {d.orders === 1 ? 'order' : 'orders'} · {d.visits} visits
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <span />
            <div className="flex text-[11px] text-muted">
              {days.map((d, i) => (
                <span key={d.day} className="flex-1 text-center whitespace-nowrap">
                  {i % showEvery === 0 ? d.day.slice(8, 10) + '/' + d.day.slice(5, 7) : ''}
                </span>
              ))}
            </div>
          </div>
          <table className="sr-only">
            <caption>Order value per day</caption>
            <thead>
              <tr>
                <th>Day</th>
                <th>Order value</th>
                <th>Orders</th>
                <th>Visits</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <td>{showDate(d.day)}</td>
                  <td>{money(d.orderValue)}</td>
                  <td>{d.orders}</td>
                  <td>{d.visits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}

function niceStep(max: number) {
  const raw = max / 2
  const power = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10) * power
}

function People({ people }: { people: Summary['people'] }) {
  const max = Math.max(...people.map((p) => Number(p.orderValue)), 1)
  return (
    <section aria-label="By employee" className="rounded-xl border border-sandstone bg-paper p-4">
      <h2 className="mb-3 text-lg font-medium">By employee</h2>
      {people.length === 0 ? (
        <EmptyState title="No field work in this period" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 text-right font-medium">Visits</th>
                <th className="pb-2 text-right font-medium">Orders</th>
                <th className="pb-2 pl-4 font-medium">Order value</th>
                <th className="pb-2 text-right font-medium">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone">
              {[...people]
                .sort((a, b) => Number(b.orderValue) - Number(a.orderValue))
                .map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 font-semibold">{p.fullName}</td>
                    <td className="py-2 text-right tabular-nums">{p.visits}</td>
                    <td className="py-2 text-right tabular-nums">{p.orders}</td>
                    <td className="py-2 pl-4">
                      <span className="flex items-center gap-2">
                        <span className="hidden h-2 w-14 shrink-0 overflow-hidden rounded-full bg-sand xl:block">
                          <span className="block h-full rounded-full bg-bronze-dark" style={{ width: `${(Number(p.orderValue) / max) * 100}%` }} />
                        </span>
                        <span className="tabular-nums">{money(p.orderValue)}</span>
                      </span>
                    </td>
                    <td className="py-2 text-right tabular-nums">{money(p.collected)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function TopProducts({ products }: { products: Summary['topProducts'] }) {
  const max = Math.max(...products.map((p) => p.qty), 1)
  return (
    <section aria-label="Top products" className="rounded-xl border border-sandstone bg-paper p-4">
      <h2 className="mb-3 text-lg font-medium">Top products</h2>
      {products.length === 0 ? (
        <EmptyState title="No products ordered in this period" />
      ) : (
        <ul className="space-y-3">
          {products.map((p) => (
            <li key={p.productId} className="text-sm">
              <div className="mb-1 flex justify-between gap-3">
                <span className="font-semibold">{p.name}</span>
                <span className="text-muted tabular-nums">
                  {p.qty} packs · {money(p.value)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-sand">
                <div className="h-full rounded-full bg-bronze-dark" style={{ width: `${(p.qty / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
