import { z } from 'zod'

/** GST state and union-territory codes, as used in GSTINs and for the place of supply. */
export const GST_STATES: Record<string, string> = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
}

export const stateCodeSchema = z.string().refine((code) => code in GST_STATES, 'Choose the state.')

/** 15 characters: state code, PAN, entity number, Z, check character. */
export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter the 15-character GSTIN, such as 07ABCDE1234F1Z5.')
  .refine((gstin) => gstin.slice(0, 2) in GST_STATES, 'The GSTIN must start with a valid state code.')

export const optionalGstin = z.union([z.literal('').transform(() => null), gstinSchema, z.null()]).default(null)

/** The Indian financial year (April to March) a date falls in, written 2026-27. */
export function financialYear(date: Date) {
  const year = date.getUTCFullYear()
  const start = date.getUTCMonth() >= 3 ? year : year - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function belowHundred(n: number) {
  return n < 20 ? ONES[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`
}
function belowThousand(n: number) {
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  return [hundreds ? `${ONES[hundreds]} Hundred` : '', rest ? belowHundred(rest) : ''].filter(Boolean).join(' ')
}

/** Whole number in the Indian system: crore, lakh, thousand. */
function wholeInWords(n: number): string {
  if (n === 0) return 'Zero'
  const parts: string[] = []
  const crore = Math.floor(n / 10_000_000)
  if (crore) parts.push(`${wholeInWords(crore)} Crore`)
  n %= 10_000_000
  const lakh = Math.floor(n / 100_000)
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`)
  n %= 100_000
  const thousand = Math.floor(n / 1000)
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`)
  n %= 1000
  if (n) parts.push(belowThousand(n))
  return parts.join(' ')
}

/** "Rupees Four Thousand One Hundred Ninety Eight and Fifty Paise Only" for "4198.50". */
export function rupeesInWords(amount: string) {
  const [rupees = '0', paise = '0'] = amount.split('.')
  const p = Number(paise.padEnd(2, '0').slice(0, 2))
  return `Rupees ${wholeInWords(Number(rupees))}${p ? ` and ${belowHundred(p)} Paise` : ''} Only`
}
