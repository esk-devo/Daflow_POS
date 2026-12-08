import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../../context/AuthContext'

// Returns and transfers are made on the open shift (inside RequireAuth, so the session is loaded)
export function RequireShift() {
  const { session } = useAuth()
  return session?.activeShift ? <Outlet /> : <Navigate to="/shift/open" replace />
}
