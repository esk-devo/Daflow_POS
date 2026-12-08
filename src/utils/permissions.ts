import type { PosSession } from '../types'

// Administrators pass every permission check
export const hasPermission = (session: PosSession | null, permission: string) =>
  !!session && (session.user.isAdmin || session.user.permissions.includes(permission))
