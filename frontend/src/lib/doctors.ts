import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from './api'

export type DoctorStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type PhotoKind = 'DOCTOR' | 'CLINIC' | 'VISITING_CARD' | 'OTHER'
export type VisitOutcome = 'MET' | 'NOT_AVAILABLE' | 'ORDER_TAKEN'

export const PHOTOS: { kind: PhotoKind; label: string }[] = [
  { kind: 'DOCTOR', label: 'Doctor' },
  { kind: 'CLINIC', label: 'Clinic' },
  { kind: 'VISITING_CARD', label: 'Visiting card' },
  { kind: 'OTHER', label: 'Other' },
]
export const STATUS_LABEL: Record<DoctorStatus, string> = {
  PENDING: 'Waiting for approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
}
export const OUTCOME_LABEL: Record<VisitOutcome, string> = {
  MET: 'Met the doctor',
  NOT_AVAILABLE: 'Doctor not available',
  ORDER_TAKEN: 'Order taken',
}

export interface Person {
  id: string
  fullName: string
  isActive: boolean
}
export interface Point {
  lat: number
  lng: number
}
export interface ListedDoctor {
  id: string
  name: string
  clinicName: string
  speciality: string | null
  phone: string
  area: string | null
  city: string
  status: DoctorStatus
  assignedMr: Person
}
export interface Doctor extends ListedDoctor {
  whatsapp: string | null
  email: string | null
  address: string | null
  pincode: string | null
  location: Point | null
  rejectionReason: string | null
  consentAt: string
  createdAt: string
  createdBy: Person
  decidedBy: Person | null
  decidedAt: string | null
  version: number
  photos: { id: string; kind: PhotoKind }[]
}
export interface DoctorDetail {
  doctor: Doctor
  can: { edit: boolean; decide: boolean; reassign: boolean; checkIn: boolean }
}
export interface Visit {
  id: string
  checkinAt: string
  outcome: VisitOutcome
  notes: string | null
  nextVisitDate: string | null
  location: Point & { accuracyM: number }
  mr: { id: string; fullName: string }
  doctor: { id: string; name: string; clinicName: string; canOpen: boolean }
  isFar?: boolean
  distanceM?: number | null
}

const queryString = (values: Record<string, string | number>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value) params.set(key, String(value))
  return params.toString()
}

export const useDoctors = (filters: { search?: string; status?: string; mrId?: string; page?: number }) =>
  useQuery({
    queryKey: ['doctors', filters],
    queryFn: () => api<{ doctors: ListedDoctor[]; total: number; pageSize: number }>(`/doctors?${queryString(filters)}`),
    placeholderData: keepPreviousData,
  })

export const useDoctor = (id: string) =>
  useQuery({ queryKey: ['doctor', id], queryFn: () => api<DoctorDetail>(`/doctors/${id}`) })

export const useVisits = (filters: { doctorId?: string; mrId?: string; from?: string; to?: string; page?: number }) =>
  useQuery({
    queryKey: ['visits', filters],
    queryFn: () => api<{ visits: Visit[]; total: number; pageSize: number }>(`/visits?${queryString(filters)}`),
    placeholderData: keepPreviousData,
  })

export const useMrs = (enabled: boolean) =>
  useQuery({
    queryKey: ['mrs'],
    queryFn: async () => (await api<{ mrs: Person[] }>('/doctors/mrs')).mrs,
    enabled,
  })

/** Waits until typing pauses before searching. */
export function useDebounced(value: string) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 300)
    return () => clearTimeout(timer)
  }, [value])
  return settled
}

export const mapLink = ({ lat, lng }: Point) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`

/** Today's date in India, as YYYY-MM-DD. */
export const todayInIndia = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10)
