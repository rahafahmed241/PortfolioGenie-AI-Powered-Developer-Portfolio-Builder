import { Navigate, useLocation } from 'react-router-dom'
import { useAuthUser } from '../hooks/useRequireAuth'
import { rememberDestination, signInPath } from '../hooks/intent'

/**
 * Route-level gate: the builder needs an account, whether someone arrives from a
 * button or pastes the URL straight in. Browsing Home, Templates and Explore is
 * untouched. The destination (including ?template= and ?fix=) rides along, so
 * signing in drops the person back exactly where they were heading.
 */
export default function RequireAuth({ children }) {
  const location = useLocation()
  const { signedIn } = useAuthUser()

  if (!signedIn) {
    const destination = `${location.pathname}${location.search}`
    rememberDestination(destination)
    return <Navigate to={signInPath(destination)} replace />
  }

  return children
}
