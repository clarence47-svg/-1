import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom'
import { AdminLayout } from '../layouts/AdminLayout'
import { DashboardPage } from '../pages/Dashboard'
import { LoginPage } from '../pages/Login'
import { InvoicesPage } from '../pages/Invoices'
import { OrdersPage } from '../pages/Orders'
import { ProductionPage } from '../pages/Production'
import { ReceivablesPage } from '../pages/Receivables'
import { ShippingPage } from '../pages/Shipping'
import { TechnicalPreparationPage } from '../pages/TechnicalPreparation'
import { WarehousePage } from '../pages/Warehouse'
import { AfterSalesPage } from '../pages/AfterSales'
import { PersonnelAttendancePage } from '../pages/PersonnelAttendance'
import { PersonnelManagementPage } from '../pages/PersonnelManagement'
import { SalaryPage } from '../pages/Salary'
import { isAuthenticated } from '../utils/auth'

const ProtectedRoute = () => {
  const location = useLocation()

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

const LoginRoute = () => {
  if (isAuthenticated()) {
    return <Navigate to="/dashboard" replace />
  }

  return <LoginPage />
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginRoute />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/technical-preparation', element: <TechnicalPreparationPage /> },
          { path: '/production', element: <ProductionPage /> },
          { path: '/warehouse', element: <WarehousePage /> },
          { path: '/shipping', element: <ShippingPage /> },
          { path: '/outbound', element: <Navigate to="/shipping" replace /> },
          { path: '/receivables', element: <ReceivablesPage /> },
          { path: '/invoices', element: <InvoicesPage /> },
          { path: '/after-sales', element: <AfterSalesPage /> },
          { path: '/personnel-management', element: <PersonnelManagementPage /> },
          { path: '/personnel-attendance', element: <PersonnelAttendancePage /> },
          { path: '/salary', element: <SalaryPage /> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={isAuthenticated() ? '/dashboard' : '/login'} replace />,
  },
])
