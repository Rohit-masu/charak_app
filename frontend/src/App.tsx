import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell, navFor } from './components/AppShell'
import { EmptyState, ErrorState, PageLoader } from './components/states'
import { useMe, type Permission } from './lib/auth'
import { ChangePasswordPage } from './pages/ChangePassword'
import { DashboardPage } from './pages/Dashboard'
import { DoctorDetailPage } from './pages/DoctorDetail'
import { EditDoctorPage, NewDoctorPage } from './pages/DoctorForm'
import { DoctorsPage } from './pages/Doctors'
import { EmployeesPage } from './pages/Employees'
import { ExpiryPage } from './pages/Expiry'
import { LoginPage } from './pages/Login'
import { MyTeamPage } from './pages/MyTeam'
import { NotFoundPage } from './pages/NotFound'
import { ProductsPage } from './pages/Products'
import { ProductStockPage } from './pages/ProductStock'
import { RolesPage } from './pages/Roles'
import { TeamsPage } from './pages/Teams'
import { VisitsPage } from './pages/Visits'
import { AttendancePage } from './pages/Attendance'
import { InvoicePage, InvoiceSettingsPage } from './pages/Invoice'
import { EditOrderPage, NewOrderPage, OrderDetailPage, OrdersPage } from './pages/Orders'
import { PaymentsPage } from './pages/Payments'
import { ReportsPage } from './pages/Reports'
import { TargetsPage } from './pages/Targets'
import { TasksPage } from './pages/Tasks'
import { WebMediaPage, WebOffersPage, WebProductsPage, WebSettingsPage } from './pages/Website'

const DOCTORS: Permission[] = ['doctors.own', 'doctors.team', 'doctors.manage']
const ORDERS: Permission[] = ['orders.own', 'orders.team', 'orders.manage', 'payments.manage', 'reports.view']

export function App() {
  const me = useMe()
  if (me.isPending) return <PageLoader />
  // A failed background check (weak signal) must not replace the page being used.
  if (me.data === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <ErrorState error={me.error} onRetry={() => void me.refetch()} />
      </main>
    )
  }
  const user = me.data
  if (!user) return <LoginPage />
  if (user.mustChangePassword) return <ChangePasswordPage forced />

  // Without the dashboard, such as for a Team Leader, the first available page is home.
  const first = navFor(user)[0]
  const home =
    first?.to === '/' ? (
      <DashboardPage user={user} />
    ) : first ? (
      <Navigate to={first.to} replace />
    ) : (
      <EmptyState title="Nothing here yet" text="No modules are available to your account at the moment." />
    )
  const allow = (permissions: Permission[], page: ReactNode) =>
    permissions.some((p) => user.permissions.includes(p)) ? page : <NotFoundPage />

  return (
    <Routes>
      <Route element={<AppShell user={user} />}>
        <Route index element={home} />
        <Route path="doctors" element={allow(DOCTORS, <DoctorsPage user={user} />)} />
        <Route path="doctors/new" element={allow(['doctors.own'], <NewDoctorPage user={user} />)} />
        <Route path="doctors/:id" element={allow(DOCTORS, <DoctorDetailPage user={user} />)} />
        <Route path="doctors/:id/edit" element={allow(DOCTORS, <EditDoctorPage user={user} />)} />
        <Route path="visits" element={allow(['visits.own', 'visits.team', 'visits.view'], <VisitsPage user={user} />)} />
        <Route path="employees" element={allow(['employees.view', 'employees.manage'], <EmployeesPage user={user} />)} />
        <Route path="teams" element={allow(['teams.manage'], <TeamsPage />)} />
        <Route path="roles" element={allow(['roles.view', 'roles.manage'], <RolesPage user={user} />)} />
        <Route
          path="products"
          element={allow(['products.view', 'products.manage', 'stock.view', 'stock.manage'], <ProductsPage user={user} />)}
        />
        <Route path="products/:id" element={allow(['stock.view', 'stock.manage'], <ProductStockPage user={user} />)} />
        <Route path="expiry" element={allow(['stock.view', 'stock.manage'], <ExpiryPage />)} />
        <Route path="my-team" element={allow(['team.view'], <MyTeamPage />)} />
        <Route path="orders" element={allow(ORDERS, <OrdersPage user={user} />)} />
        <Route path="orders/new" element={allow(['orders.own'], <NewOrderPage />)} />
        <Route path="orders/:id" element={allow(ORDERS, <OrderDetailPage />)} />
        <Route path="orders/:id/edit" element={allow(['orders.own', 'orders.manage'], <EditOrderPage />)} />
        <Route path="orders/:id/invoice" element={allow(ORDERS, <InvoicePage />)} />
        <Route path="invoice-settings" element={allow(['orders.manage'], <InvoiceSettingsPage />)} />
        <Route path="payments" element={allow(['payments.manage', 'reports.view'], <PaymentsPage />)} />
        <Route path="attendance" element={allow(['attendance.own', 'attendance.team', 'attendance.view'], <AttendancePage user={user} />)} />
        <Route path="tasks" element={allow(['tasks.own', 'tasks.team', 'tasks.manage'], <TasksPage user={user} />)} />
        <Route path="targets" element={allow(['targets.own', 'targets.team', 'targets.manage', 'reports.view'], <TargetsPage user={user} />)} />
        <Route path="reports" element={allow(['reports.view'], <ReportsPage />)} />
        <Route path="website" element={<Navigate to="/website/products" replace />} />
        <Route path="website/products" element={allow(['website.manage'], <WebProductsPage />)} />
        <Route path="website/offers" element={allow(['website.manage'], <WebOffersPage />)} />
        <Route path="website/settings" element={allow(['website.manage'], <WebSettingsPage />)} />
        <Route path="website/media" element={allow(['website.manage'], <WebMediaPage />)} />
        <Route path="change-password" element={<ChangePasswordPage />} />
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
