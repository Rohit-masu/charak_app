import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Minus, Plus, ShoppingBag } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Pager } from '@/components/Pager'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Filter, FormError, SelectField, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { can, type Me } from '@/lib/auth'
import { todayInIndia, useMrs } from '@/lib/doctors'
import { money, showDate, showTime } from '@/lib/products'
import {
  ORDER_STATUS,
  PAYMENT_MODE,
  PAYMENT_STATE,
  queryOf,
  statusTone,
  type ListedOrder,
  type OrderDetail,
  type PaymentMode,
} from '@/lib/sales'
import { newRequestId, useSave } from '@/lib/save'

const entries = <K extends string>(labels: Record<K, string>) => Object.entries(labels) as [K, string][]

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function OrdersPage({ user }: { user: Me }) {
  const supervises = ['orders.team', 'orders.manage', 'payments.manage', 'reports.view'].some((p) => user.permissions.includes(p as never))
  const [params] = useSearchParams()
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [payment, setPayment] = useState(params.get('payment') ?? '')
  const [mrId, setMrId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const mrs = useMrs(supervises)
  const search = queryOf({ status, payment, mrId, from, to, page })
  const query = useQuery({
    queryKey: ['orders', search],
    queryFn: () => api<{ orders: ListedOrder[]; total: number; pageSize: number }>(`/orders${search}`),
  })
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    setPage(1)
  }
  const seesMoney = query.data?.orders.some((o) => o.total !== undefined) ?? true

  return (
    <>
      <PageHeader
        title="Orders"
        text={can(user, 'orders.own') ? 'Orders you take from your approved doctors.' : undefined}
        action={
          can(user, 'orders.own') && (
            <Link to="/orders/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-charcoal px-4 text-sm font-semibold text-ivory hover:bg-graphite">
              <Plus className="size-4" /> New order
            </Link>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 items-end gap-3 lg:grid-cols-[auto_auto_auto_auto_1fr]">
        <TextField label="From" type="date" value={from} onChange={(e) => change(setFrom)(e.target.value)} />
        <TextField label="To" type="date" value={to} onChange={(e) => change(setTo)(e.target.value)} />
        <Filter label="Status" all="All statuses" value={status} onChange={change(setStatus)} options={entries(ORDER_STATUS)} />
        {seesMoney && <Filter label="Payment" all="Any payment" value={payment} onChange={change(setPayment)} options={entries(PAYMENT_STATE)} />}
        {supervises && <Filter label="MR" all="All MRs" value={mrId} onChange={change(setMrId)} options={(mrs.data ?? []).map((m) => [m.id, m.fullName])} />}
      </div>
      <QueryView query={query}>
        {({ orders, total, pageSize }) =>
          orders.length === 0 ? (
            <EmptyState title="No orders found" text={can(user, 'orders.own') ? 'Tap “New order” to take an order from a doctor.' : undefined} />
          ) : (
            <>
              <p className="mb-2 text-sm text-muted">
                {total} {total === 1 ? 'order' : 'orders'}
              </p>
              <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                {orders.map((o) => (
                  <li key={o.id}>
                    <Link to={`/orders/${o.id}`} className="flex flex-col gap-2 p-4 hover:bg-sand/60 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {o.doctor.name} <span className="font-normal text-muted">· {o.doctor.clinicName}, {o.doctor.city}</span>
                        </p>
                        <p className="text-sm text-muted">
                          {o.number} · {showTime(o.placedAt)} · {o.units} {o.units === 1 ? 'pack' : 'packs'}
                          {supervises && ` · ${o.mr.fullName}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <Badge tone={statusTone(o.status)}>{ORDER_STATUS[o.status]}</Badge>
                        {o.payment && o.status !== 'CANCELLED' && (
                          <Badge tone={o.payment === 'PAID' ? 'success' : 'neutral'}>{PAYMENT_STATE[o.payment]}</Badge>
                        )}
                        {o.total && <span className="w-28 text-right font-semibold tabular-nums">{money(o.total)}</span>}
                      </div>
                    </Link>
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

// ---------------------------------------------------------------------------
// New order (MR, on a phone)
// ---------------------------------------------------------------------------

interface Options {
  doctors: { id: string; name: string; clinicName: string; city: string }[]
  products: { id: string; name: string; packSize: string; price: string; gstRate: string }[]
}

export function NewOrderPage() {
  const navigate = useNavigate()
  const options = useQuery({ queryKey: ['order-options'], queryFn: () => api<Options>('/orders/new/options') })
  const preset = new URLSearchParams(window.location.search).get('doctor') ?? ''
  const [doctorId, setDoctorId] = useState(preset)
  const [qty, setQty] = useState<Record<string, number>>({})
  const [notes, setNotes] = useState('')
  // One id for this order, kept while retrying, so a lost reply never makes two orders.
  const [requestId] = useState(newRequestId)
  const save = useSave('/orders', 'POST', () => undefined)
  const errors = fieldErrors(save.error)

  const set = (id: string, value: number) => setQty((now) => ({ ...now, [id]: Math.max(0, Math.min(9999, value)) }))

  return (
    <>
      <Link to="/orders" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-charcoal">
        <ArrowLeft className="size-4" /> Orders
      </Link>
      <PageHeader title="New order" text="Prices are set by the office. GST is added per product." />
      <QueryView query={options}>
        {({ doctors, products }) => {
          if (doctors.length === 0) {
            return <EmptyState title="No approved doctors yet" text="Orders can be taken only from doctors that Admin has approved." />
          }
          const lines = products.filter((p) => (qty[p.id] ?? 0) > 0)
          const estimate = lines.reduce((sum, p) => {
            const line = Number(p.price) * qty[p.id]!
            return sum + line + (line * Number(p.gstRate)) / 100
          }, 0)
          const submit = (event: FormEvent) => {
            event.preventDefault()
            save.mutate(
              { doctorId, items: lines.map((p) => ({ productId: p.id, qty: qty[p.id] })), notes, requestId },
              { onSuccess: (data) => navigate(`/orders/${(data as { id: string }).id}`, { replace: true }) },
            )
          }
          return (
            <form onSubmit={submit} className="space-y-5">
              <FormError message={formError(save.error)} />
              <SelectField
                label="Doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                required
                options={[['', 'Choose a doctor'], ...doctors.map((d) => [d.id, `${d.name} · ${d.clinicName}, ${d.city}`])]}
              />
              {errors.doctorId && <p className="text-sm text-danger">{errors.doctorId}</p>}
              <section aria-label="Products">
                <h2 className="mb-2 text-sm font-semibold">Products</h2>
                {products.length === 0 ? (
                  <EmptyState title="No products available" />
                ) : (
                  <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                    {products.map((p) => {
                      const value = qty[p.id] ?? 0
                      return (
                        <li key={p.id} className="flex items-center gap-3 p-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold break-words">
                              {p.name} <span className="font-normal text-muted">{p.packSize}</span>
                            </p>
                            <p className="text-sm text-muted">
                              {money(p.price)} + {Number(p.gstRate)}% GST
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button variant="outline" className="size-11 px-0" aria-label={`One less ${p.name}`} disabled={value === 0} onClick={() => set(p.id, value - 1)}>
                              <Minus />
                            </Button>
                            <input
                              aria-label={`Quantity of ${p.name} ${p.packSize}`}
                              inputMode="numeric"
                              value={value || ''}
                              placeholder="0"
                              onChange={(e) => set(p.id, Number(e.target.value.replace(/\D/g, '')) || 0)}
                              className="h-11 w-14 rounded-lg border border-sandstone bg-white text-center text-base tabular-nums"
                            />
                            <Button variant="outline" className="size-11 px-0" aria-label={`One more ${p.name}`} onClick={() => set(p.id, value + 1)}>
                              <Plus />
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {errors.items && <p className="mt-1 text-sm text-danger">{errors.items}</p>}
              </section>
              <TextField label="Note for the office (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} error={errors.notes} />
              <div className="sticky bottom-20 rounded-xl border border-sandstone bg-paper p-4 shadow-lg lg:bottom-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="text-sm text-muted">
                    {lines.length} {lines.length === 1 ? 'product' : 'products'} · about
                  </span>
                  <span className="font-display text-2xl tabular-nums">{money(String(estimate))}</span>
                </div>
                <Button type="submit" className="w-full" disabled={save.isPending || !doctorId || lines.length === 0}>
                  <ShoppingBag /> {save.isPending ? 'Placing…' : 'Place order'}
                </Button>
                <p className="mt-2 text-center text-xs text-muted">The office confirms the final bill and stock.</p>
              </div>
            </form>
          )
        }}
      </QueryView>
    </>
  )
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['order', id], queryFn: async () => (await api<{ order: OrderDetail }>(`/orders/${id}`)).order })
  const [dialog, setDialog] = useState<'confirm' | 'dispatch' | 'deliver' | 'cancel' | 'pay' | 'correct' | null>(null)

  return (
    <>
      <Link to="/orders" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-charcoal">
        <ArrowLeft className="size-4" /> Orders
      </Link>
      <QueryView query={query}>
        {(order) => (
          <>
            <PageHeader
              title={order.number}
              text={`${order.doctor.name} · ${order.doctor.clinicName}, ${order.doctor.city}`}
              action={
                <div className="flex flex-wrap gap-2">
                  <Badge tone={statusTone(order.status)}>{ORDER_STATUS[order.status]}</Badge>
                  {order.payment && order.status !== 'CANCELLED' && (
                    <Badge tone={order.payment === 'PAID' ? 'success' : 'neutral'}>{PAYMENT_STATE[order.payment]}</Badge>
                  )}
                </div>
              }
            />
            <Actions order={order} onOpen={setDialog} />
            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
              <div className="space-y-6">
                <Items order={order} />
                {order.payments && <Payments order={order} />}
              </div>
              <Timeline order={order} />
            </div>
            {dialog === 'cancel' && <CancelDialog order={order} onClose={() => setDialog(null)} />}
            {(dialog === 'pay' || dialog === 'correct') && <PaymentDialog order={order} correction={dialog === 'correct'} onClose={() => setDialog(null)} />}
            {(dialog === 'confirm' || dialog === 'dispatch' || dialog === 'deliver') && (
              <StepDialog order={order} action={dialog} onClose={() => setDialog(null)} />
            )}
          </>
        )}
      </QueryView>
    </>
  )
}

function Actions({ order, onOpen }: { order: OrderDetail; onOpen: (d: 'confirm' | 'dispatch' | 'deliver' | 'cancel' | 'pay' | 'correct') => void }) {
  const a = order.actions
  if (!Object.values(a).some(Boolean)) return null
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {a.confirm && <Button onClick={() => onOpen('confirm')}>Confirm order</Button>}
      {a.dispatch && <Button onClick={() => onOpen('dispatch')}>Mark dispatched</Button>}
      {a.deliver && <Button onClick={() => onOpen('deliver')}>Mark delivered</Button>}
      {a.pay && (
        <Button variant="outline" onClick={() => onOpen('pay')}>
          Record payment
        </Button>
      )}
      {a.correct && (
        <Button variant="ghost" onClick={() => onOpen('correct')}>
          Correct a payment
        </Button>
      )}
      {a.cancel && (
        <Button variant="ghost" className="text-danger" onClick={() => onOpen('cancel')}>
          Cancel order
        </Button>
      )}
    </div>
  )
}

function Items({ order }: { order: OrderDetail }) {
  return (
    <section aria-label="Products" className="rounded-xl border border-sandstone bg-paper">
      <ul className="divide-y divide-sandstone">
        {order.items.map((i) => (
          <li key={i.id} className="flex gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {i.productName} <span className="font-normal text-muted">{i.packSize}</span>
              </p>
              <p className="text-sm text-muted">
                {i.qty} × {i.unitPrice ? `${money(i.unitPrice)} + ${Number(i.gstRate)}% GST` : 'packs'}
              </p>
              {i.batches.length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  {i.batches.map((b) => `Batch ${b.batchNo} (exp. ${showDate(b.expiryDate)}) × ${b.qty}`).join(' · ')}
                </p>
              )}
            </div>
            {i.lineTotal && <span className="font-semibold tabular-nums">{money(i.lineTotal)}</span>}
          </li>
        ))}
      </ul>
      {order.total && (
        <dl className="space-y-1 border-t border-sandstone p-4 text-sm">
          <Row label="Subtotal" value={money(order.subtotal!)} />
          <Row label="GST" value={money(order.gstAmount!)} />
          <Row label="Total" value={money(order.total)} strong />
          {order.status !== 'CANCELLED' && (
            <>
              <Row label="Paid" value={money(order.paidAmount!)} />
              <Row label="Due" value={money(order.dueAmount!)} strong />
            </>
          )}
        </dl>
      )}
    </section>
  )
}

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className="flex justify-between gap-4">
    <dt className={strong ? 'font-semibold' : 'text-muted'}>{label}</dt>
    <dd className={`tabular-nums ${strong ? 'font-semibold' : ''}`}>{value}</dd>
  </div>
)

function Payments({ order }: { order: OrderDetail }) {
  return (
    <section aria-label="Payments">
      <h2 className="mb-2 text-lg font-medium">Payments</h2>
      {order.payments!.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sandstone p-4 text-sm text-muted">No payment recorded yet.</p>
      ) : (
        <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
          {order.payments!.map((p) => (
            <li key={p.id} className="flex gap-3 p-4 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {PAYMENT_MODE[p.mode]} · {showDate(p.receivedOn)}
                  {p.reference && <span className="font-normal text-muted"> · {p.reference}</span>}
                </p>
                <p className="text-muted">
                  Recorded by {p.by}
                  {p.note && ` · ${p.note}`}
                </p>
              </div>
              <span className={`font-semibold tabular-nums ${p.amount.startsWith('-') ? 'text-danger' : ''}`}>{money(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Timeline({ order }: { order: OrderDetail }) {
  const steps: [string, string | null][] = [
    ['Placed', order.placedAt],
    ['Confirmed', order.confirmedAt],
    ['Dispatched', order.dispatchedAt],
    ['Delivered', order.deliveredAt],
  ]
  return (
    <aside className="space-y-4 self-start rounded-xl border border-sandstone bg-paper p-4 text-sm">
      <ol className="space-y-2">
        {steps.map(([label, at]) => (
          <li key={label} className="flex justify-between gap-3">
            <span className={at ? 'font-semibold' : 'text-muted'}>{label}</span>
            <span className="text-right text-muted">{at ? showTime(at) : '–'}</span>
          </li>
        ))}
        {order.cancelledAt && (
          <li className="text-danger">
            Cancelled {showTime(order.cancelledAt)}
            {order.cancelReason && <span className="block text-muted">“{order.cancelReason}”</span>}
          </li>
        )}
      </ol>
      <dl className="space-y-2 border-t border-sandstone pt-4">
        <div>
          <dt className="text-xs text-muted">MR</dt>
          <dd className="font-semibold">{order.mr.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Doctor</dt>
          <dd className="font-semibold">
            {order.doctor.canOpen ? (
              <Link to={`/doctors/${order.doctor.id}`} className="underline decoration-sandstone underline-offset-4">
                {order.doctor.name}
              </Link>
            ) : (
              order.doctor.name
            )}
          </dd>
          <dd className="text-muted">
            <a href={`tel:${order.doctor.phone}`}>{order.doctor.phone}</a>
            {order.doctor.address && ` · ${order.doctor.address}`}
          </dd>
        </div>
        {order.notes && (
          <div>
            <dt className="text-xs text-muted">Note</dt>
            <dd>{order.notes}</dd>
          </div>
        )}
      </dl>
    </aside>
  )
}

const STEP_TEXT = {
  confirm: { title: 'Confirm this order?', text: 'Checks that enough stock is available. Stock is taken when the order is dispatched.', button: 'Confirm order' },
  dispatch: { title: 'Mark as dispatched?', text: 'Takes the stock now, from the batches that expire first.', button: 'Mark dispatched' },
  deliver: { title: 'Mark as delivered?', text: 'Use this once the doctor has received the packs.', button: 'Mark delivered' },
}

function StepDialog({ order, action, onClose }: { order: OrderDetail; action: keyof typeof STEP_TEXT; onClose: () => void }) {
  const save = useSave(`/orders/${order.id}/${action}`, 'POST', onClose)
  const t = STEP_TEXT[action]
  return (
    <Dialog title={t.title} description={t.text} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate({ version: order.version })
        }}
        className="space-y-4"
      >
        <FormError message={formError(save.error)} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={t.button} />
      </form>
    </Dialog>
  )
}

function CancelDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const save = useSave(`/orders/${order.id}/cancel`, 'POST', onClose)
  const errors = fieldErrors(save.error)
  return (
    <Dialog title={`Cancel ${order.number}?`} description="The order stays in the list as cancelled." onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate({ version: order.version, reason: new FormData(e.currentTarget).get('reason') })
        }}
        className="space-y-4"
      >
        <FormError message={formError(save.error)} />
        <TextField label="Reason" name="reason" required minLength={3} maxLength={300} error={errors.reason} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Cancel order" danger />
      </form>
    </Dialog>
  )
}

function PaymentDialog({ order, correction, onClose }: { order: OrderDetail; correction: boolean; onClose: () => void }) {
  const save = useSave(`/orders/${order.id}/payments`, 'POST', onClose)
  const errors = fieldErrors(save.error)
  const [requestId] = useState(newRequestId)
  const modes = useMemo(() => entries(PAYMENT_MODE) as [PaymentMode, string][], [])
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    const amount = values.amount!.trim().replace(/,/g, '')
    save.mutate({ ...values, amount: correction && amount && !amount.startsWith('-') ? `-${amount}` : amount, requestId })
  }
  return (
    <Dialog
      title={correction ? 'Correct a payment' : 'Record payment'}
      description={
        correction
          ? `Takes back money recorded by mistake. Up to ${money(order.paidAmount!)} can be taken back.`
          : `${money(order.dueAmount!)} is due on ${order.number}.`
      }
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label={correction ? 'Amount to take back (₹)' : 'Amount (₹)'}
            name="amount"
            inputMode="decimal"
            required
            defaultValue={correction ? '' : order.dueAmount}
            error={errors.amount}
          />
          <TextField label="Received on" name="receivedOn" type="date" max={todayInIndia()} defaultValue={todayInIndia()} required error={errors.receivedOn} />
        </div>
        <SelectField label="Paid by" name="mode" defaultValue="UPI" options={modes} />
        <TextField label="Reference (optional)" name="reference" hint="UTR, cheque number or receipt number." maxLength={80} error={errors.reference} />
        <TextField label={correction ? 'Why is this corrected?' : 'Note (optional)'} name="note" required={correction} maxLength={300} error={errors.note} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={correction ? 'Save correction' : 'Record payment'} danger={correction} />
      </form>
    </Dialog>
  )
}

