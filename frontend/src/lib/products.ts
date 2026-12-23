import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export interface Product {
  id: string
  name: string
  packSize: string
  sku: string | null
  category: string | null
  description: string | null
  mrp: string | null
  price: string
  gstRate: string
  hsn: string | null
  lowStockThreshold: number
  isActive: boolean
}

export interface ListedProduct extends Product {
  availableQty: number
  isLow: boolean
  /** Present only for users who manage products or see stock. */
  expiredQty?: number
  nearestExpiry?: string | null
  expiringSoon?: boolean
}

export interface Batch {
  id: string
  batchNo: string
  mfgDate: string | null
  expiryDate: string
  daysLeft: number
  qtyAvailable: number
  /** Present only for users who manage stock. */
  purchaseCost?: string | null
}

export const useProducts = () =>
  useQuery({
    queryKey: ['products'],
    queryFn: async () => (await api<{ products: ListedProduct[] }>('/products')).products,
  })

export const useExpiry = () =>
  useQuery({
    queryKey: ['expiry'],
    queryFn: async () =>
      (
        await api<{ batches: (Batch & { product: Pick<Product, 'id' | 'name' | 'packSize'> })[] }>('/stock/expiry')
      ).batches,
  })

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const money = (value: string) => rupees.format(Number(value))

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const showDate = (value: string) => dateFormat.format(new Date(value))

const timeFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
export const showTime = (value: string) => timeFormat.format(new Date(value))

export const daysLeftText = (days: number) => {
  if (days < 0) return 'Expired'
  if (days === 0) return 'Expires today'
  return `${days} ${days === 1 ? 'day' : 'days'} left`
}
