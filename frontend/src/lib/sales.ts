export type OrderStatus = 'PLACED' | 'CONFIRMED' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED'
export type PaymentState = 'UNPAID' | 'PARTIAL' | 'PAID'
export type PaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER'

export const ORDER_STATUS: Record<OrderStatus, string> = {
  PLACED: 'Placed',
  CONFIRMED: 'Confirmed',
  DISPATCHED: 'Dispatched',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
}
export const PAYMENT_STATE: Record<PaymentState, string> = { UNPAID: 'Not paid', PARTIAL: 'Part paid', PAID: 'Paid' }
export const PAYMENT_MODE: Record<PaymentMode, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
}

export const statusTone = (status: OrderStatus) =>
  status === 'CANCELLED' ? 'danger' : status === 'DELIVERED' ? 'success' : 'neutral'

interface Person {
  id: string
  fullName: string
}

/** Amounts are missing for users who may not see them, such as a Team Leader. */
interface Amounts {
  total?: string
  paidAmount?: string
  dueAmount?: string
  payment?: PaymentState
}

export interface ListedOrder extends Amounts {
  id: string
  number: string
  status: OrderStatus
  placedAt: string
  mr: Person
  doctor: { id: string; name: string; clinicName: string; city: string }
  lines: number
  units: number
}

export interface OrderDetail extends Amounts {
  id: string
  number: string
  status: OrderStatus
  notes: string | null
  version: number
  placedAt: string
  confirmedAt: string | null
  dispatchedAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
  mr: Person & { phone: string | null }
  doctor: { id: string; name: string; clinicName: string; city: string; phone: string; address: string | null; canOpen: boolean }
  items: {
    id: string
    productId: string
    productName: string
    packSize: string
    qty: number
    batches: { batchNo: string; expiryDate: string; qty: number }[]
    unitPrice?: string
    gstRate?: string
    lineTotal?: string
    gstAmount?: string
  }[]
  subtotal?: string
  gstAmount?: string
  payments?: {
    id: string
    amount: string
    mode: PaymentMode
    receivedOn: string
    reference: string | null
    note: string | null
    by: string
    at: string
  }[]
  /** Shown only to users who see amounts. */
  invoice?: { number: string; date: string } | null
  actions: { confirm: boolean; dispatch: boolean; deliver: boolean; cancel: boolean; pay: boolean; correct: boolean; edit: boolean; invoice: boolean }
}

export interface AttendanceDay {
  id: string
  day: string
  startAt: string
  endAt: string | null
  start: { lat: number; lng: number; accuracyM: number }
  end: { lat: number; lng: number; accuracyM: number | null } | null
  minutes: number | null
  user?: Person
}

export const hoursText = (minutes: number | null) =>
  minutes === null ? 'Not ended' : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`

export const mapLink = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`

export type TaskStatus = 'OPEN' | 'DONE' | 'CANCELLED'
export interface Task {
  id: string
  title: string
  details: string | null
  dueDate: string | null
  isOverdue: boolean
  status: TaskStatus
  doneNote: string | null
  closedAt: string | null
  createdAt: string
  assignee: Person
  assignedBy: Person
  doctor: { id: string; name: string; clinicName: string } | null
  canComplete: boolean
  canCancel: boolean
}

export interface TargetRow {
  id: string
  user: Person
  setBy: string
  visits: { target: number; done: number; percent: number | null }
  orders: number
  orderValue?: { target: string | null; done: string; percent: number | null }
}

/** "2026-12" for the month that is running in India. */
export const monthInIndia = () =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date()).slice(0, 7)

const monthFormat = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export const showMonth = (month: string) => monthFormat.format(new Date(`${month}-01`))

/** Builds a query string, leaving out empty values. */
export const queryOf = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value))
  const text = params.toString()
  return text ? `?${text}` : ''
}

/** The seller's details, entered once under Sales → Invoice settings. */
export interface Business {
  legalName: string
  tradeName: string
  address: string
  gstin: string
  udyam: string
  phone: string
  email: string
  bankName: string
  accountName: string
  accountNumber: string
  ifsc: string
  upiId: string
  invoicePrefix: string
  terms: string
}

export interface Invoice {
  number: string
  date: string
  order: string
  seller: Business
  buyer: { name: string; address: string; gstin: string | null }
  placeOfSupply: { code: string; name: string }
  intraState: boolean
  lines: {
    name: string
    hsn: string
    qty: number
    rate: string
    taxable: string
    gstRate: string
    cgst: string | null
    sgst: string | null
    igst: string | null
    total: string
  }[]
  totals: { taxable: string; cgst: string | null; sgst: string | null; igst: string | null; gst: string; total: string; words: string }
  paid: string
  due: string
}

/** GST state code → name, such as "07" → "Delhi". */
export type States = Record<string, string>
export const stateOptions = (states: States) => Object.entries(states).map(([code, name]) => [code, `${code} · ${name}`])
