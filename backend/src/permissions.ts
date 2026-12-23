/**
 * Every permission the application knows. A module adds its permissions here when it is built.
 * Permissions say which action is allowed; which records it applies to is checked separately.
 */
export const PERMISSIONS = {
  'employees.view': 'View all employees',
  'employees.manage': 'Add, edit, activate and deactivate employees, and reset passwords',
  'teams.manage': 'Choose which employees each Team Leader can access',
  'team.view': 'View the employees assigned to me as Team Leader',
  'roles.view': 'View roles and their permissions',
  'roles.manage': 'Change the permissions of a role',
  'dashboard.view': 'View the dashboard',
  'doctors.own': 'Add doctors, and view doctors assigned to me',
  'doctors.team': 'View and edit approved doctors of my team',
  'doctors.manage': 'View and edit all doctors, approve, reject and reassign',
  'visits.own': 'Check in at visits, and view my visits',
  'visits.team': 'View visits of my team',
  'visits.view': 'View all visits',
  'products.view': 'View active products, prices and available stock',
  'products.manage': 'Add and edit products and prices',
  'stock.view': 'View batches, expiry and stock history',
  'stock.manage': 'Receive and adjust stock, and see purchase cost',
  'orders.own': 'Place orders for my doctors, and view my orders',
  'orders.team': 'View orders of my team (quantities, without amounts)',
  'orders.manage': 'View all orders, confirm, dispatch, deliver and cancel them',
  'payments.manage': 'Record payments against orders',
  'attendance.own': 'Start and end my working day',
  'attendance.team': 'View attendance of my team',
  'attendance.view': 'View attendance of everyone',
  'tasks.own': 'View and complete tasks given to me',
  'tasks.team': 'Give tasks to my team and follow them',
  'tasks.manage': 'Give tasks to anyone and follow all tasks',
  'targets.own': 'View my monthly targets and progress',
  'targets.team': 'View targets and progress of my team (without amounts)',
  'targets.manage': 'Set monthly targets for anyone',
  'reports.view': 'View sales and field reports and download them',
  'website.manage': 'Change products, offers, banners and contact details on the public website',
} as const

export type Permission = keyof typeof PERMISSIONS
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[]
export const isPermission = (value: string): value is Permission => Object.hasOwn(PERMISSIONS, value)

export const ADMIN_ROLE = 'ADMIN'
export const TL_ROLE = 'TL'
export const MR_ROLE = 'MR'
