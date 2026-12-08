import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth } from '../components/guards/RequireAuth'
import { PosShell } from '../components/layout/PosShell'
import { LoginPage } from '../pages/auth/LoginPage'
import { OpenShiftPage } from '../pages/shift/OpenShiftPage'
import { CloseShiftPage } from '../pages/shift/CloseShiftPage'
import { ZReportPage } from '../pages/shift/ZReportPage'
import { OrdersListPage } from '../pages/orders/OrdersListPage'
import { OrderDetailsPage } from '../pages/orders/OrderDetailsPage'
import { RequirePermission } from '../components/guards/RequirePermission'
import { RequireShift } from '../components/guards/RequireShift'
import { ReturnLookupPage } from '../pages/returns/ReturnLookupPage'
import { ReturnFormPage } from '../pages/returns/ReturnFormPage'
import { ReturnsListPage } from '../pages/returns/ReturnsListPage'
import { CustomersListPage } from '../pages/customers/CustomersListPage'
import { CustomerDetailsPage } from '../pages/customers/CustomerDetailsPage'
import { ExpensesListPage } from '../pages/expenses/ExpensesListPage'
import { ExpenseDetailsPage } from '../pages/expenses/ExpenseDetailsPage'
import { TransfersListPage } from '../pages/transfers/TransfersListPage'
import { TransferDetailsPage } from '../pages/transfers/TransferDetailsPage'
import { NewTransferPage } from '../pages/transfers/NewTransferPage'
import { ReportsPage } from '../pages/reports/ReportsPage'
import { ProfilePage } from '../pages/profile/ProfilePage'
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
        {/* Expenses are listed without a shift; the pages offer changes only with one */}
        <Route path="/expenses" element={<ExpensesListPage />} />
        <Route path="/expenses/:id" element={<ExpenseDetailsPage />} />
        {/* Transfers are listed without a shift; sending one needs it */}
        <Route path="/transfers" element={<TransfersListPage />} />
        <Route path="/transfers/:id" element={<TransferDetailsPage />} />
        {/* Customers can be viewed without a shift */}
        <Route path="/customers" element={<CustomersListPage />} />
        <Route path="/customers/:id" element={<CustomerDetailsPage />} />
        {/* Reports and the profile need no shift */}
        <Route element={<RequirePermission permission="pos_reports:read" />}>
          <Route path="/reports" element={<ReportsPage />} />
        </Route>
        <Route path="/profile" element={<ProfilePage />} />
        {/* The returns list needs no shift; making a return does */}
        <Route path="/returns" element={<ReturnsListPage />} />
        <Route element={<RequireShift />}>
          <Route path="/returns/new" element={<ReturnLookupPage />} />
          <Route path="/returns/new/:orderId" element={<ReturnFormPage />} />
          <Route path="/transfers/new" element={<NewTransferPage />} />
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