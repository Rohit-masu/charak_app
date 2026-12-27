import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, Printer } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { FormError, SelectField, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { money, showDate, showTime } from '@/lib/products'
import { stateOptions, type Business, type Invoice, type OrderDetail, type States } from '@/lib/sales'
import { useSave } from '@/lib/save'

// ---------------------------------------------------------------------------
// Making an invoice (office, on the order page)
// ---------------------------------------------------------------------------

interface Draft {
  ready: boolean
  draft: { buyerName: string; buyerAddress: string; buyerGstin: string; placeOfSupply: string }
  states: States
}

export function InvoiceDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const draft = useQuery({ queryKey: ['invoice-draft', order.id], queryFn: () => api<Draft>(`/invoices/order/${order.id}/draft`) })
  const save = useSave(`/invoices/order/${order.id}`, 'POST', onClose)
  const errors = fieldErrors(save.error)
  const [gstin, setGstin] = useState('')
  const [place, setPlace] = useState<string | null>(null)

  return (
    <Dialog title="Make GST invoice" description={`For ${order.number}. The number is given once and cannot be changed.`} onClose={onClose}>
      <QueryView query={draft}>
        {({ ready, draft: d, states }) =>
          !ready ? (
            <div className="space-y-4">
              <EmptyState title="Company details are missing" text="Enter the GSTIN, registered name and address once, then come back to this order." />
              <Link to="/invoice-settings" className="flex min-h-11 items-center justify-center rounded-xl bg-shell px-4 text-sm font-semibold text-ivory">
                Open invoice settings
              </Link>
            </div>
          ) : (
            <form
              onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault()
                save.mutate(Object.fromEntries(new FormData(e.currentTarget)))
              }}
              className="space-y-4"
              autoComplete="off"
            >
              <FormError message={formError(save.error)} />
              <TextField label="Bill to" name="buyerName" defaultValue={d.buyerName} required maxLength={160} error={errors.buyerName} />
              <TextField label="Address" name="buyerAddress" defaultValue={d.buyerAddress} required maxLength={400} error={errors.buyerAddress} />
              <TextField
                label="Buyer GSTIN (if the doctor has one)"
                name="buyerGstin"
                value={gstin}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase()
                  setGstin(value)
                  // The first two digits of a GSTIN are the state.
                  if (/^\d{2}/.test(value) && states[value.slice(0, 2)]) setPlace(value.slice(0, 2))
                }}
                maxLength={15}
                error={errors.buyerGstin}
              />
              <SelectField label="Place of supply" name="placeOfSupply" value={place ?? d.placeOfSupply} onChange={(e) => setPlace(e.target.value)} options={stateOptions(states)} />
              {errors.placeOfSupply && <p className="text-sm text-danger">{errors.placeOfSupply}</p>}
              <p className="text-xs text-muted">Same state as the company: CGST + SGST. Another state: IGST.</p>
              <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Make invoice" />
            </form>
          )
        }
      </QueryView>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// The invoice itself: printed, or saved as a PDF from the print window
// ---------------------------------------------------------------------------

export function InvoicePage() {
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['invoice', id], queryFn: async () => (await api<{ invoice: Invoice }>(`/invoices/order/${id}`)).invoice })
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={`/orders/${id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-charcoal">
          <ArrowLeft className="size-4" /> Back to the order
        </Link>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
          <Button onClick={() => window.print()}>
            <Download /> Save as PDF
          </Button>
        </div>
      </div>
      <p className="mb-4 text-xs text-muted print:hidden">To save a PDF, choose “Save as PDF” as the printer in the print window.</p>
      <QueryView query={query}>{(inv) => <InvoiceSheet inv={inv} />}</QueryView>
    </>
  )
}

const cell = 'border border-charcoal/25 px-2 py-1.5'

function InvoiceSheet({ inv }: { inv: Invoice }) {
  const s = inv.seller
  const bank = [s.bankName && `Bank: ${s.bankName}`, s.accountName && `A/c name: ${s.accountName}`, s.accountNumber && `A/c no: ${s.accountNumber}`, s.ifsc && `IFSC: ${s.ifsc}`, s.upiId && `UPI: ${s.upiId}`].filter(Boolean)
  return (
    <article id="invoice" className="mx-auto max-w-[210mm] overflow-x-auto bg-white p-5 text-[13px] leading-snug text-charcoal shadow-sm sm:p-8 print:max-w-none print:overflow-visible print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-charcoal pb-4">
        <div className="max-w-[60%]">
          <p className="font-display text-xl font-semibold">{s.tradeName || s.legalName}</p>
          {s.tradeName && <p className="font-semibold">{s.legalName}</p>}
          <p className="whitespace-pre-line">{s.address}</p>
          <p>
            GSTIN: <strong>{s.gstin}</strong>
            {s.udyam && <> · Udyam (MSME): {s.udyam}</>}
          </p>
          {(s.phone || s.email) && <p>{[s.phone, s.email].filter(Boolean).join(' · ')}</p>}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold tracking-wide uppercase">Tax invoice</p>
          <p>
            No. <strong>{inv.number}</strong>
          </p>
          <p>Date: {showDate(inv.date)}</p>
          <p>Order: {inv.order}</p>
        </div>
      </header>

      <section className="grid gap-4 border-b border-charcoal/25 py-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-muted uppercase">Bill to</p>
          <p className="font-semibold">{inv.buyer.name}</p>
          <p className="whitespace-pre-line">{inv.buyer.address}</p>
          <p>GSTIN: {inv.buyer.gstin || 'Unregistered'}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold text-muted uppercase">Place of supply</p>
          <p>
            {inv.placeOfSupply.name} ({inv.placeOfSupply.code})
          </p>
          <p>{inv.intraState ? 'Within the state: CGST + SGST' : 'Between states: IGST'}</p>
        </div>
      </section>

      <table className="mt-4 w-full min-w-[560px] border-collapse text-right tabular-nums">
        <thead className="bg-sand/70 text-xs">
          <tr>
            <th className={`${cell} text-left`}>#</th>
            <th className={`${cell} text-left`}>Item</th>
            <th className={`${cell} text-left`}>HSN</th>
            <th className={cell}>Qty</th>
            <th className={cell}>Rate</th>
            <th className={cell}>Taxable</th>
            <th className={cell}>GST %</th>
            {inv.intraState ? (
              <>
                <th className={cell}>CGST</th>
                <th className={cell}>SGST</th>
              </>
            ) : (
              <th className={cell}>IGST</th>
            )}
            <th className={cell}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {inv.lines.map((l, i) => (
            <tr key={i}>
              <td className={`${cell} text-left`}>{i + 1}</td>
              <td className={`${cell} text-left`}>{l.name}</td>
              <td className={`${cell} text-left`}>{l.hsn || '–'}</td>
              <td className={cell}>{l.qty}</td>
              <td className={cell}>{l.rate}</td>
              <td className={cell}>{l.taxable}</td>
              <td className={cell}>{Number(l.gstRate)}</td>
              {inv.intraState ? (
                <>
                  <td className={cell}>{l.cgst}</td>
                  <td className={cell}>{l.sgst}</td>
                </>
              ) : (
                <td className={cell}>{l.igst}</td>
              )}
              <td className={cell}>{l.total}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-4 flex flex-wrap justify-between gap-6">
        <div className="max-w-sm space-y-2">
          <p>
            <span className="text-xs font-semibold text-muted uppercase">Amount in words</span>
            <br />
            <strong>{inv.totals.words}</strong>
          </p>
          {bank.length > 0 && (
            <p>
              <span className="text-xs font-semibold text-muted uppercase">Payment details</span>
              <br />
              {bank.join(' · ')}
            </p>
          )}
          {s.terms && <p className="text-xs whitespace-pre-line text-muted">{s.terms}</p>}
        </div>
        <dl className="min-w-56 space-y-1 tabular-nums">
          <Line label="Taxable value" value={money(inv.totals.taxable)} />
          {inv.intraState ? (
            <>
              <Line label="CGST" value={money(inv.totals.cgst!)} />
              <Line label="SGST" value={money(inv.totals.sgst!)} />
            </>
          ) : (
            <Line label="IGST" value={money(inv.totals.igst!)} />
          )}
          <Line label="Total" value={money(inv.totals.total)} strong />
          <Line label="Paid" value={money(inv.paid)} />
          <Line label="Balance due" value={money(inv.due)} strong />
        </dl>
      </section>

      <footer className="mt-10 flex items-end justify-between gap-4 text-xs text-muted">
        <p>This is a computer-made invoice.</p>
        <p className="text-right">
          For {s.legalName}
          <br />
          <br />
          <br />
          Authorised signatory
        </p>
      </footer>
    </article>
  )
}

const Line = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex justify-between gap-6 ${strong ? 'border-t border-charcoal/25 pt-1 font-semibold' : ''}`}>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
)

// ---------------------------------------------------------------------------
// Company details for invoices (Admin)
// ---------------------------------------------------------------------------

const EMPTY: Business = {
  legalName: '',
  tradeName: 'Charak Ayurveda',
  address: '',
  gstin: '',
  udyam: '',
  phone: '',
  email: 'official@ayurvedacharak.com',
  bankName: '',
  accountName: '',
  accountNumber: '',
  ifsc: '',
  upiId: '',
  invoicePrefix: 'CA',
  terms: '',
}

export function InvoiceSettingsPage() {
  const query = useQuery({
    queryKey: ['business'],
    queryFn: () => api<{ business: Business | null; updatedAt: string | null; by: string | null; states: States }>('/invoices/business'),
  })
  const [done, setDone] = useState(false)
  const save = useSave('/invoices/business', 'PUT', () => setDone(true))
  const errors = fieldErrors(save.error)
  return (
    <>
      <PageHeader
        title="Invoice settings"
        text="The company details printed on every GST invoice. GSTIN, registered name and Udyam number also show in the website footer."
      />
      <QueryView query={query}>
        {({ business, updatedAt, by }) => {
          const v = { ...EMPTY, ...business }
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setDone(false)
                save.mutate(Object.fromEntries(new FormData(e.currentTarget)))
              }}
              className="grid gap-6 lg:grid-cols-2"
              autoComplete="off"
            >
              <section className="card space-y-4 p-5">
                <h2 className="text-lg font-medium">Company</h2>
                <p className="-mt-3 text-xs text-muted">{updatedAt ? `Last saved ${showTime(updatedAt)}${by ? ` by ${by}` : ''}` : 'Not filled in yet: invoices cannot be made.'}</p>
                <FormError message={formError(save.error)} />
                <TextField label="Registered name (as on the GST certificate)" name="legalName" defaultValue={v.legalName} required error={errors.legalName} />
                <TextField label="Trade name (optional)" name="tradeName" defaultValue={v.tradeName} error={errors.tradeName} />
                <TextField label="Registered address" name="address" defaultValue={v.address} required error={errors.address} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="GSTIN" name="gstin" defaultValue={v.gstin} required maxLength={15} hint="15 characters, such as 07ABCDE1234F1Z5." error={errors.gstin} />
                  <TextField label="Udyam (MSME) number" name="udyam" defaultValue={v.udyam} hint="Such as UDYAM-DL-01-0012345." error={errors.udyam} />
                  <TextField label="Phone" name="phone" defaultValue={v.phone} error={errors.phone} />
                  <TextField label="Email" name="email" type="email" defaultValue={v.email} error={errors.email} />
                </div>
              </section>
              <section className="card space-y-4 p-5">
                <h2 className="text-lg font-medium">Payment and numbering</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Bank name" name="bankName" defaultValue={v.bankName} error={errors.bankName} />
                  <TextField label="Account name" name="accountName" defaultValue={v.accountName} error={errors.accountName} />
                  <TextField label="Account number" name="accountNumber" inputMode="numeric" defaultValue={v.accountNumber} error={errors.accountNumber} />
                  <TextField label="IFSC" name="ifsc" defaultValue={v.ifsc} maxLength={11} error={errors.ifsc} />
                  <TextField label="UPI ID" name="upiId" defaultValue={v.upiId} error={errors.upiId} />
                  <TextField label="Invoice number prefix" name="invoicePrefix" defaultValue={v.invoicePrefix} maxLength={6} hint="Numbers look like CA/2026-27/0001." error={errors.invoicePrefix} />
                </div>
                <TextField label="Terms printed at the bottom" name="terms" defaultValue={v.terms} maxLength={600} error={errors.terms} />
                <div className="flex items-center justify-end gap-3">
                  {done && <span className="text-sm text-success">Saved</span>}
                  <Button type="submit" disabled={save.isPending}>
                    {save.isPending ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </section>
            </form>
          )
        }}
      </QueryView>
    </>
  )
}
