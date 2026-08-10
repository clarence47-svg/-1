import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom'
import { AdminLayout } from '../layouts/AdminLayout'
import { DashboardPage } from '../pages/Dashboard'
import { FeatureComingSoon } from '../pages/FeatureComingSoon'
import { LoginPage } from '../pages/Login'
import { OrdersPage } from '../pages/Orders'
import { ProductionPage } from '../pages/Production'
import { ShippingPage } from '../pages/Shipping'
import { TechnicalPreparationPage } from '../pages/TechnicalPreparation'
import { WarehousePage } from '../pages/Warehouse'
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
          { path: '/receivables', element: <FeatureComingSoon /> },
          { path: '/invoices', element: <FeatureComingSoon /> },
          { path: '/after-sales', element: <FeatureComingSoon /> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={isAuthenticated() ? '/dashboard' : '/login'} replace />,
  },
])
