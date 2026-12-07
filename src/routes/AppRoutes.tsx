import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth } from '../components/guards/RequireAuth'
import { PosShell } from '../components/layout/PosShell'
import { LoginPage } from '../pages/auth/LoginPage'
import { OpenShiftPage } from '../pages/shift/OpenShiftPage'
import { CloseShiftPage } from '../pages/shift/CloseShiftPage'
import { ZReportPage } from '../pages/shift/ZReportPage'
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