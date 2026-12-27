import {
  BadgeIndianRupee,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  ChevronDown,
  Globe,
  Images,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPinCheck,
  Megaphone,
  Menu,
  Package,
  ReceiptIndianRupee,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Tag,
  Target,
  Users,
  UsersRound,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { formError } from '@/lib/api'
import { useLogout, type Me, type Permission } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'
import { FormError } from './ui/field'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  needs?: Permission[]
}

const GROUPS: { id: string; label: string; items: NavItem[] }[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, needs: ['dashboard.view'] },
      { to: '/reports', label: 'Reports', icon: BarChart3, needs: ['reports.view'] },
    ],
  },
  {
    id: 'field',
    label: 'Field work',
    items: [
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck, needs: ['attendance.own', 'attendance.team', 'attendance.view'] },
      { to: '/doctors', label: 'Doctors', icon: Stethoscope, needs: ['doctors.own', 'doctors.team', 'doctors.manage'] },
      { to: '/visits', label: 'Visits', icon: MapPinCheck, needs: ['visits.own', 'visits.team', 'visits.view'] },
      { to: '/tasks', label: 'Tasks', icon: ListChecks, needs: ['tasks.own', 'tasks.team', 'tasks.manage'] },
      { to: '/targets', label: 'Targets', icon: Target, needs: ['targets.own', 'targets.team', 'targets.manage', 'reports.view'] },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    items: [
      { to: '/orders', label: 'Orders', icon: ShoppingBag, needs: ['orders.own', 'orders.team', 'orders.manage', 'payments.manage', 'reports.view'] },
      { to: '/payments', label: 'Payments', icon: BadgeIndianRupee, needs: ['payments.manage', 'reports.view'] },
      { to: '/invoice-settings', label: 'Invoice settings', icon: ReceiptIndianRupee, needs: ['orders.manage'] },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    items: [
      { to: '/products', label: 'Products', icon: Package, needs: ['products.view', 'products.manage', 'stock.view', 'stock.manage'] },
      { to: '/expiry', label: 'Expiry', icon: CalendarClock, needs: ['stock.view', 'stock.manage'] },
    ],
  },
  {
    id: 'website',
    label: 'Website',
    items: [
      { to: '/website/products', label: 'Web products', icon: Globe, needs: ['website.manage'] },
      { to: '/website/offers', label: 'Offers', icon: Tag, needs: ['website.manage'] },
      { to: '/website/settings', label: 'Contact & banners', icon: Megaphone, needs: ['website.manage'] },
      { to: '/website/media', label: 'Images', icon: Images, needs: ['website.manage'] },
    ],
  },
  {
    id: 'people',
    label: 'People',
    items: [
      { to: '/my-team', label: 'My team', icon: UsersRound, needs: ['team.view'] },
      { to: '/employees', label: 'Employees', icon: Users, needs: ['employees.view', 'employees.manage'] },
      { to: '/teams', label: 'Teams', icon: Waypoints, needs: ['teams.manage'] },
      { to: '/roles', label: 'Roles', icon: ShieldCheck, needs: ['roles.view', 'roles.manage'] },
    ],
  },
]

/** The tabs at the bottom on phones, most used first. The rest are under Menu. */
const PHONE_TABS = ['/', '/attendance', '/doctors', '/orders', '/visits', '/tasks', '/reports']

const allowed = (user: Me, item: NavItem) =>
  (!item.needs || item.needs.some((p) => user.permissions.includes(p))) &&
  // Admin holds every permission but leads a team only with the Team Leader role.
  (item.to !== '/my-team' || user.roles.some((r) => r.key !== 'ADMIN'))

export function navGroupsFor(user: Me) {
  return GROUPS.map((g) => ({ ...g, items: g.items.filter((item) => allowed(user, item)) })).filter((g) => g.items.length > 0)
}

export const navFor = (user: Me) => navGroupsFor(user).flatMap((g) => g.items)

const isActivePath = (path: string, to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`))

const CLOSED_KEY = 'nav-closed-groups'
function useClosedGroups() {
  const [closed, setClosed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  const toggle = (id: string) =>
    setClosed((now) => {
      const next = now.includes(id) ? now.filter((g) => g !== id) : [...now, id]
      localStorage.setItem(CLOSED_KEY, JSON.stringify(next))
      return next
    })
  return { closed, toggle }
}

/** Which colour the app frame takes: Admin, MR, Team Leader or other office staff. */
export function roleTheme(user: Me) {
  if (user.roles.some((r) => r.key === 'ADMIN')) return { key: 'admin', label: 'Admin' }
  if (user.permissions.includes('orders.own')) return { key: 'mr', label: 'MR' }
  if (user.permissions.includes('team.view')) return { key: 'tl', label: 'Team Leader' }
  return { key: 'staff', label: 'Staff' }
}

function RoleChip({ label }: { label: string }) {
  return <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-accent uppercase ring-1 ring-accent/40">{label}</span>
}

export function Brand() {
  return (
    <span className="flex items-center gap-3">
      <img src="/favicon.svg" alt="" className="size-9" />
      <span className="font-display text-lg leading-tight text-ivory">Charak Ayurveda</span>
    </span>
  )
}

function SideNav({ user }: { user: Me }) {
  const { pathname } = useLocation()
  const { closed, toggle } = useClosedGroups()
  return (
    <nav aria-label="Main" className="-mr-2 mt-5 flex-1 space-y-2.5 overflow-y-auto pr-2">
      {navGroupsFor(user).map((group) => {
        const hasActive = group.items.some((i) => isActivePath(pathname, i.to))
        // The group of the open page always stays open.
        const open = hasActive || !closed.includes(group.id)
        return (
          <div key={group.id}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => toggle(group.id)}
              disabled={hasActive}
              className="flex min-h-8 w-full items-center justify-between rounded-md px-3 text-[11px] font-semibold tracking-[0.14em] text-ivory/50 uppercase hover:text-ivory/80 disabled:cursor-default disabled:hover:text-ivory/50"
            >
              {group.label}
              <ChevronDown className={cn('size-3.5 transition-transform', !open && '-rotate-90', hasActive && 'opacity-0')} />
            </button>
            {open && (
              <div className="mt-1 space-y-0.5">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ivory/75 hover:bg-shell-2 hover:text-ivory',
                        isActive && 'bg-shell-2 text-accent shadow-inner',
                      )
                    }
                  >
                    <Icon className="size-[18px]" />
                    {label}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}

export function AppShell({ user }: { user: Me }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const logout = useLogout()
  const items = navFor(user)
  const preferred = PHONE_TABS.map((to) => items.find((i) => i.to === to)).filter((i) => i !== undefined)
  const phoneTabs = [...preferred, ...items.filter((i) => !preferred.includes(i))].slice(0, 4)
  const roleNames = user.roles.map((r) => r.name).join(', ')
  const theme = roleTheme(user)

  return (
    <div data-role={theme.key} className="min-h-dvh lg:pl-64 print:pl-0">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-shell p-5 text-ivory lg:flex print:hidden">
        <Brand />
        <SideNav user={user} />
        <div className="border-t border-ivory/15 pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <RoleChip label={theme.label} />
          </div>
          <p className="truncate text-xs text-ivory/65">{roleNames}</p>
          <div className="mt-3 space-y-1">
            <NavLink to="/change-password" className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-ivory/75 hover:bg-shell-2 hover:text-ivory">
              <KeyRound className="size-4" /> Change password
            </NavLink>
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-ivory/75 hover:bg-shell-2 hover:text-ivory"
            >
              <LogOut className="size-4" /> Log out
            </button>
            {logout.isError && <p role="alert" className="px-3 text-xs text-accent">{formError(logout.error)}</p>}
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-shell px-4 shadow-md lg:hidden print:hidden">
        <Brand />
        <RoleChip label={theme.label} />
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:px-10 lg:py-10 print:max-w-none print:p-0">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-sandstone bg-paper pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_-8px_rgb(30_28_26/0.15)] lg:hidden print:hidden"
      >
        {phoneTabs.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted',
                isActive && 'text-shell [&_svg]:scale-110',
              )
            }
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted"
        >
          <Menu className="size-5" />
          Menu
        </button>
      </nav>

      {menuOpen && (
        <Dialog title={user.fullName} description={roleNames} onClose={() => setMenuOpen(false)}>
          <div className="space-y-4">
            {navGroupsFor(user).map((group) => (
              <section key={group.id} aria-label={group.label}>
                <h2 className="px-3 font-sans text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{group.label}</h2>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {group.items.map(({ to, label, icon: Icon }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={to === '/'}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        cn('flex min-h-12 items-center gap-2.5 rounded-lg px-3 text-sm font-medium hover:bg-sand', isActive && 'bg-sand text-bronze-dark')
                      }
                    >
                      <Icon className="size-5 shrink-0" />
                      {label}
                    </NavLink>
                  ))}
                </div>
              </section>
            ))}
            <div className="border-t border-sandstone pt-3">
              <NavLink
                to="/change-password"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium hover:bg-sand"
              >
                <KeyRound className="size-5" /> Change password
              </NavLink>
              <FormError message={formError(logout.error)} />
              <Button variant="outline" className="mt-2 w-full" disabled={logout.isPending} onClick={() => logout.mutate()}>
                <LogOut /> Log out
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
