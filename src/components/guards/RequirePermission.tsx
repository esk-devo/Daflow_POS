import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { hasPermission } from '../../utils/permissions'

// Inside RequireAuth, so the session is loaded. The open-shift page sends a cashier with a shift on to the sell screen
export function RequirePermission({ permission }: { permission: string }) {
  const { session } = useAuth()
  return hasPermission(session, permission) ? <Outlet /> : <Navigate to="/shift/open" replace />
}
