import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '@/hooks/useAuth'
import { ROLE_META } from '@/lib/constants'
import { canAccessPath, isComplainant, isStaff } from '@/lib/permissions'
import type { Role } from '@/types'

/** True when the path belongs to the portal this role does not use at all. */
function isWrongPortal(role: Role, path: string): boolean {
  if (path.startsWith('/student') && !isComplainant(role)) return true
  if (path.startsWith('/staff') && !isStaff(role)) return true
  return false
}

/**
 * Route guard.
 *
 * Signed out → /login, remembering where they were headed.
 * Wrong portal → the role's own home. A staff member who lands on a /student
 * URL has not done anything wrong, so an error page would be the wrong answer;
 * this also makes the demo role switcher behave sensibly mid-session.
 * Signed in but genuinely not entitled → /unauthorized.
 *
 * The check runs before children render, so a protected screen cannot flash
 * its contents while a redirect is pending.
 */
export function ProtectedRoute() {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    const loginPath = location.pathname.startsWith('/staff') ? '/login/admin' : '/login/student'
    return <Navigate to={loginPath} replace state={{ from: location.pathname }} />
  }

  /* A shared starting password must be replaced before anything else. */
  if (user.mustChangePassword && location.pathname !== '/account/password') {
    return <Navigate to="/account/password" replace />
  }

  if (isWrongPortal(user.role, location.pathname)) {
    return <Navigate to={ROLE_META[user.role].home} replace />
  }

  if (!canAccessPath(user.role, location.pathname)) {
    return <Navigate to="/unauthorized" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
