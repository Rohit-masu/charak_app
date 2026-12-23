import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api } from './api'

export type Permission =
  | 'employees.view'
  | 'employees.manage'
  | 'teams.manage'
  | 'team.view'
  | 'roles.view'
  | 'roles.manage'
  | 'dashboard.view'
  | 'doctors.own'
  | 'doctors.team'
  | 'doctors.manage'
  | 'visits.own'
  | 'visits.team'
  | 'visits.view'
  | 'products.view'
  | 'products.manage'
  | 'stock.view'
  | 'stock.manage'
  | 'orders.own'
  | 'orders.team'
  | 'orders.manage'
  | 'payments.manage'
  | 'attendance.own'
  | 'attendance.team'
  | 'attendance.view'
  | 'tasks.own'
  | 'tasks.team'
  | 'tasks.manage'
  | 'targets.own'
  | 'targets.team'
  | 'targets.manage'
  | 'reports.view'
  | 'website.manage'

export interface RoleRef {
  id: string
  key: string
  name: string
}

export interface Me {
  id: string
  username: string
  fullName: string
  mustChangePassword: boolean
  isAdmin: boolean
  roles: RoleRef[]
  permissions: Permission[]
}

export interface Employee {
  id: string
  username: string
  fullName: string
  phone: string | null
  isActive: boolean
  roles: RoleRef[]
}

/** Decides what to show. The server checks access again on every request. */
export const can = (user: Me, permission: Permission) => user.permissions.includes(permission)

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api<{ user: Me | null }>('/auth/me')).user,
    // Notices a deactivated account or changed permissions while the app stays open.
    refetchInterval: 60_000,
  })

export function useLogout() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => api('/auth/logout', 'POST', {}),
    onSuccess: () => {
      navigate('/')
      // Nothing of this user may stay on a shared device.
      sessionStorage.clear()
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' })
      queryClient.setQueryData(['me'], null)
    },
  })
}
