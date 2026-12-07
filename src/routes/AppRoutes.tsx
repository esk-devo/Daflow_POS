import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth } from '../components/guards/RequireAuth'
import { PosShell } from '../components/layout/PosShell'
import { LoginPage } from '../pages/auth/LoginPage'
import { OpenShiftPage } from '../pages/shift/OpenShiftPage'
import { CloseShiftPage } from '../pages/shift/CloseShiftPage'
import { ZReportPage } from '../pages/shift/ZReportPage'
import { OrdersListPage } from '../pages/orders/OrdersListPage'
import { OrderDetailsPage } from '../pages/orders/OrderDetailsPage'
import { RequireShift } from '../components/guards/RequireShift'
import { ReturnLookupPage } from '../pages/returns/ReturnLookupPage'
import { ReturnFormPage } from '../pages/returns/ReturnFormPage'
import { ReturnsListPage } from '../pages/returns/ReturnsListPage'
import SellPage from '../pages/sell/SellPage'
import { CartProvider } from '../context/CartContext'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/shift/open" element={<OpenShiftPage />} />
        <Route path="/shift/close" element={<CloseShiftPage />} />
        <Route path="/shift/report/:id" element={<ZReportPage />} />
        {/* Orders need no shift and no cart */}
        <Route path="/orders" element={<OrdersListPage />} />
        <Route path="/orders/:id" element={<OrderDetailsPage />} />
        {/* The returns list needs no shift; making a return does */}
        <Route path="/returns" element={<ReturnsListPage />} />
        <Route element={<RequireShift />}>
          <Route path="/returns/new" element={<ReturnLookupPage />} />
          <Route path="/returns/new/:orderId" element={<ReturnFormPage />} />
        </Route>
        <Route
          path="/sell"
          element={
            <CartProvider>
              <PosShell>
                <SellPage />
              </PosShell>
            </CartProvider>
          }
        />
        <Route path="/" element={<Navigate to="/sell" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}