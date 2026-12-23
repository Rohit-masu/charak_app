import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Pencil, Plus, SlidersHorizontal } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, EmptyState, ErrorState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { FormError, SelectField, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { can, type Me } from '@/lib/auth'
import { daysLeftText, money, showDate, showTime, type Batch, type Product } from '@/lib/products'
import { newRequestId, useSave } from '@/lib/save'

type Action = { type: 'receive' } | { type: 'edit' | 'adjust'; batch: Batch }

export function ProductStockPage({ user }: { user: Me }) {
  const { id = '' } = useParams()
  const [action, setAction] = useState<Action | null>(null)
  const [showEmpty, setShowEmpty] = useState(false)
  const manage = can(user, 'stock.manage')
  const query = useQuery({
    queryKey: ['stock', id],
    queryFn: () => api<{ product: Product; batches: Batch[] }>(`/stock/products/${id}`),
  })
  const close = () => setAction(null)

  return (
    <>
      <Link to="/products" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-bronze-dark">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <QueryView query={query}>
        {({ product, batches }) => {
          const shown = batches.filter((b) => showEmpty || b.qtyAvailable > 0)
          const emptyCount = batches.filter((b) => b.qtyAvailable === 0).length
          const available = batches.filter((b) => b.daysLeft >= 0).reduce((sum, b) => sum + b.qtyAvailable, 0)
          return (
            <>
              <PageHeader
                title={`${product.name} ${product.packSize}`.trim()}
                text={`${available} available · low stock at ${product.lowStockThreshold}`}
                action={
                  manage && (
                    <Button onClick={() => setAction({ type: 'receive' })}>
                      <Plus /> Receive stock
                    </Button>
                  )
                }
              />
              <section aria-label="Batches" className="mb-10">
                <h2 className="mb-3 text-lg font-medium">Batches</h2>
                {shown.length === 0 ? (
                  <EmptyState title="No stock" text="There is no batch with stock for this product." />
                ) : (
                  <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                    {shown.map((batch) => (
                      <li key={batch.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold break-words">{batch.batchNo}</p>
                          <p className="text-sm text-muted">
                            {batch.mfgDate && `Made ${showDate(batch.mfgDate)} · `}Expires {showDate(batch.expiryDate)}
                            {batch.purchaseCost && ` · Cost ${money(batch.purchaseCost)}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <ExpiryBadge days={batch.daysLeft} />
                          <span className="font-display text-2xl tabular-nums">{batch.qtyAvailable}</span>
                        </div>
                        {manage && (
                          <div className="flex gap-1">
                            <Button variant="ghost" className="px-3" onClick={() => setAction({ type: 'adjust', batch })}>
                              <SlidersHorizontal /> Adjust<span className="sr-only"> {batch.batchNo}</span>
                            </Button>
                            <Button variant="ghost" className="px-3" onClick={() => setAction({ type: 'edit', batch })}>
                              <Pencil /> Edit<span className="sr-only"> {batch.batchNo}</span>
                            </Button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {emptyCount > 0 && (
                  <Button variant="ghost" className="mt-2" onClick={() => setShowEmpty(!showEmpty)}>
                    {showEmpty ? 'Hide' : 'Show'} empty batches ({emptyCount})
                  </Button>
                )}
              </section>
              <History productId={id} />
            </>
          )
        }}
      </QueryView>
      {action?.type === 'receive' && <BatchForm productId={id} onClose={close} />}
      {action?.type === 'edit' && <BatchForm productId={id} batch={action.batch} onClose={close} />}
      {action?.type === 'adjust' && <AdjustForm batch={action.batch} onClose={close} />}
    </>
  )
}

export function ExpiryBadge({ days }: { days: number }) {
  if (days > 60) return null
  return <Badge tone={days <= 30 ? 'danger' : 'neutral'}>{daysLeftText(days)}</Badge>
}

interface MovementPage {
  movements: {
    id: string
    type: 'RECEIPT' | 'ADJUSTMENT'
    qty: number
    reason: string | null
    batchNo: string
    by: string
    at: string
  }[]
  next: string | null
}

function History({ productId }: { productId: string }) {
  const query = useInfiniteQuery({
    queryKey: ['movements', productId],
    queryFn: ({ pageParam }) =>
      api<MovementPage>(`/stock/products/${productId}/movements${pageParam ? `?before=${pageParam}` : ''}`),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
  })
  const rows = query.data?.pages.flatMap((page) => page.movements) ?? []
  if (query.isPending) return null
  return (
    <section aria-label="Stock history">
      <h2 className="mb-3 text-lg font-medium">Stock history</h2>
      {query.data === undefined ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No stock movements yet" />
      ) : (
        <ol className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
          {rows.map((m) => (
            <li key={m.id} className="flex gap-4 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">
                  {m.type === 'RECEIPT' ? 'Received' : 'Adjusted'} · {m.batchNo}
                </p>
                {m.reason && <p className="break-words">{m.reason}</p>}
                <p className="text-muted">
                  {m.by} · {showTime(m.at)}
                </p>
              </div>
              <span className={`font-semibold tabular-nums ${m.qty < 0 ? 'text-danger' : 'text-success'}`}>
                {m.qty > 0 ? '+' : '−'}
                {Math.abs(m.qty)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {query.hasNextPage && (
        <Button variant="outline" className="mt-3" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Loading…' : 'Show older'}
        </Button>
      )}
    </section>
  )
}

function BatchForm({ productId, batch, onClose }: { productId: string; batch?: Batch; onClose: () => void }) {
  const [requestId] = useState(newRequestId)
  const save = useSave(batch ? `/stock/batches/${batch.id}` : '/stock/batches', batch ? 'PUT' : 'POST', onClose)
  const errors = fieldErrors(save.error)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    save.mutate(batch ? values : { ...values, productId, requestId })
  }

  return (
    <Dialog
      title={batch ? `Edit batch ${batch.batchNo}` : 'Receive stock'}
      description={batch ? 'To change the quantity, use Adjust.' : undefined}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <TextField label="Batch number" name="batchNo" autoCapitalize="characters" spellCheck={false} defaultValue={batch?.batchNo} required error={errors.batchNo} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Made on (optional)" name="mfgDate" type="date" defaultValue={batch?.mfgDate ?? ''} error={errors.mfgDate} />
          <TextField label="Expires on" name="expiryDate" type="date" defaultValue={batch?.expiryDate} required error={errors.expiryDate} />
          {!batch && <TextField label="Quantity" name="qty" inputMode="numeric" required error={errors.qty} />}
          <TextField label="Cost each (₹)" name="purchaseCost" inputMode="decimal" defaultValue={batch?.purchaseCost ?? ''} error={errors.purchaseCost} />
        </div>
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={batch ? 'Save changes' : 'Receive stock'} />
      </form>
    </Dialog>
  )
}

function AdjustForm({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const [requestId] = useState(newRequestId)
  const save = useSave(`/stock/batches/${batch.id}/adjust`, 'POST', onClose)
  const errors = fieldErrors(save.error)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    // Digits only: the sign comes from the Add or Remove choice. Anything else is refused by the server.
    const amount = String(data.get('qty')).trim()
    const qty = data.get('direction') === 'remove' && /^\d+$/.test(amount) ? `-${amount}` : amount.replace(/^-/, '?')
    save.mutate({ qty, reason: data.get('reason'), requestId })
  }

  return (
    <Dialog title={`Adjust batch ${batch.batchNo}`} description={`${batch.qtyAvailable} in this batch now.`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="Change" name="direction" defaultValue="remove" options={[['remove', 'Remove'], ['add', 'Add']]} />
          <TextField label="Quantity" name="qty" inputMode="numeric" required error={errors.qty} />
        </div>
        <TextField label="Reason" name="reason" placeholder="e.g. damaged, count correction" required maxLength={200} error={errors.reason} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Save adjustment" />
      </form>
    </Dialog>
  )
}
