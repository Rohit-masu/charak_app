import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pager } from '@/components/Pager'
import { EmptyState, PageHeader, QueryView } from '@/components/states'
import { Filter, TextField } from '@/components/ui/field'
import { api } from '@/lib/api'
import { money, showDate } from '@/lib/products'
import { PAYMENT_MODE, queryOf, type PaymentMode } from '@/lib/sales'

interface Listed {
  id: string
  amount: string
  mode: PaymentMode
  receivedOn: string
  reference: string | null
  note: string | null
  by: string
  order: { id: string; number: string; doctor: { name: string; clinicName: string }; mr: string }
}

export function PaymentsPage() {
  const [mode, setMode] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const search = queryOf({ mode, from, to, page })
  const query = useQuery({
    queryKey: ['payments', search],
    queryFn: () => api<{ payments: Listed[]; total: number; pageSize: number; sum: string }>(`/payments${search}`),
  })
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    setPage(1)
  }
  return (
    <>
      <PageHeader title="Payments" text="Money received against orders. To record a payment, open the order." />
      <div className="mb-4 grid grid-cols-2 items-end gap-3 sm:grid-cols-[auto_auto_1fr]">
        <TextField label="From" type="date" value={from} onChange={(e) => change(setFrom)(e.target.value)} />
        <TextField label="To" type="date" value={to} onChange={(e) => change(setTo)(e.target.value)} />
        <div className="col-span-2 grid sm:col-span-1 sm:justify-start">
          <Filter label="Paid by" all="All modes" value={mode} onChange={change(setMode)} options={Object.entries(PAYMENT_MODE)} />
        </div>
      </div>
      <QueryView query={query}>
        {({ payments, total, pageSize, sum }) =>
          payments.length === 0 ? (
            <EmptyState title="No payments found" />
          ) : (
            <>
              <p className="mb-2 text-sm text-muted">
                {total} {total === 1 ? 'payment' : 'payments'} · <span className="font-semibold text-charcoal">{money(sum)}</span> in all
              </p>
              <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        <Link to={`/orders/${p.order.id}`} className="underline decoration-sandstone underline-offset-4">
                          {p.order.number}
                        </Link>{' '}
                        <span className="font-normal text-muted">· {p.order.doctor.name}, {p.order.doctor.clinicName}</span>
                      </p>
                      <p className="text-sm text-muted">
                        {showDate(p.receivedOn)} · {PAYMENT_MODE[p.mode]}
                        {p.reference && ` · ${p.reference}`} · MR {p.order.mr} · recorded by {p.by}
                        {p.note && ` · ${p.note}`}
                      </p>
                    </div>
                    <span className={`font-semibold tabular-nums ${p.amount.startsWith('-') ? 'text-danger' : ''}`}>{money(p.amount)}</span>
                  </li>
                ))}
              </ul>
              <Pager page={page} total={total} pageSize={pageSize} onPage={setPage} />
            </>
          )
        }
      </QueryView>
    </>
  )
}
