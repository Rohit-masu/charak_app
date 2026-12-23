import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { navFor } from '@/components/AppShell'
import { EmptyState, PageHeader, QueryView } from '@/components/states'
import { api } from '@/lib/api'
import { can, type Employee, type Me } from '@/lib/auth'
import { todayInIndia, useDoctors, useVisits, type DoctorStatus } from '@/lib/doctors'
import { useExpiry, useProducts } from '@/lib/products'
import { MyDay } from './Attendance'

export function DashboardPage({ user }: { user: Me }) {
  const links = navFor(user).filter((item) => item.to !== '/')
  return (
    <>
      <PageHeader title={`Namaste, ${user.fullName.split(' ')[0]}`} text={user.roles.map((r) => r.name).join(', ')} />
      {can(user, 'attendance.own') && !user.isAdmin && <MyDay compact />}
      {(can(user, 'doctors.own') || can(user, 'doctors.manage')) && <FieldCounts user={user} />}
      {(can(user, 'stock.view') || can(user, 'stock.manage')) && <StockCounts />}
      {(can(user, 'employees.view') || can(user, 'employees.manage')) && <EmployeeCounts />}
      {links.length === 0 ? (
        <EmptyState title="Nothing here yet" text="No modules are available to your account at the moment." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {links.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-16 items-center gap-4 rounded-xl border border-sandstone bg-paper p-4 font-semibold hover:bg-sand"
            >
              <Icon className="size-5 text-bronze-dark" />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-4 text-muted" />
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

function FieldCounts({ user }: { user: Me }) {
  const seesVisits = can(user, 'visits.own') || can(user, 'visits.view')
  return (
    <section aria-label="Doctors and visits" className="mb-8">
      <h2 className="mb-3 text-lg font-medium">Doctors and visits</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DoctorCount label="Waiting for approval" status="PENDING" />
        <DoctorCount label="Approved doctors" status="APPROVED" />
        <DoctorCount label="Rejected" status="REJECTED" />
        {seesVisits && <VisitCount />}
      </div>
    </section>
  )
}

function DoctorCount({ label, status }: { label: string; status: DoctorStatus }) {
  const { data } = useDoctors({ status })
  return <CountCard label={label} value={data?.total} to={`/doctors?status=${status}`} />
}

function VisitCount() {
  const day = todayInIndia()
  const { data } = useVisits({ from: day, to: day })
  return <CountCard label="Visits today" value={data?.total} to="/visits" />
}

const CountCard = ({ label, value, to }: { label: string; value: number | undefined; to: string }) => (
  <Link to={to} className="rounded-xl border border-sandstone bg-paper p-4 hover:bg-sand">
    <span className="block font-display text-3xl">{value ?? '–'}</span>
    <span className="block text-sm text-muted">{label}</span>
  </Link>
)

function StockCounts() {
  const products = useProducts()
  const expiry = useExpiry()
  return (
    <section aria-label="Stock" className="mb-8">
      <h2 className="mb-3 text-lg font-medium">Stock</h2>
      <QueryView query={products}>
        {(list) => (
          <QueryView query={expiry}>
            {(batches) => (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {(
                  [
                    ['Active products', list.filter((p) => p.isActive).length, '/products'],
                    ['Low stock', list.filter((p) => p.isActive && p.isLow).length, '/products'],
                    ['Batches expiring in 30 days', batches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 30).length, '/expiry'],
                    ['Expired batches', batches.filter((b) => b.daysLeft < 0).length, '/expiry'],
                  ] as const
                ).map(([label, value, to]) => (
                  <CountCard key={label} label={label} value={value} to={to} />
                ))}
              </div>
            )}
          </QueryView>
        )}
      </QueryView>
    </section>
  )
}

function EmployeeCounts() {
  const query = useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await api<{ employees: Employee[] }>('/employees')).employees,
  })
  return (
    <section aria-label="Active employees" className="mb-8">
      <h2 className="mb-3 text-lg font-medium">Active employees</h2>
      <QueryView query={query}>
        {(employees) => {
          const active = employees.filter((e) => e.isActive)
          const counts = new Map<string, number>()
          for (const role of active.flatMap((e) => e.roles)) counts.set(role.name, (counts.get(role.name) ?? 0) + 1)
          return (
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[['Total', active.length] as const, ...[...counts].sort()].map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse justify-end rounded-xl border border-sandstone bg-paper p-4">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="font-display text-3xl">{value}</dd>
                </div>
              ))}
            </dl>
          )
        }}
      </QueryView>
    </section>
  )
}
