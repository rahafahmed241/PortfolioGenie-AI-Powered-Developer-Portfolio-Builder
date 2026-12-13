import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { auth } from '../lib/auth'
import { rememberDestination, signInPath } from './intent'

/** Live view of the account session — re-renders on sign-in, sign-out and expiry. */
export function useAuthUser() {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  useEffect(() => auth.onAuthChange(setUser), [])
  return { user, signedIn: !!user && auth.isAuthenticated() }
}

/**
 * Gate an action behind the account screen.
 *
 * `requireAuth(destination)` returns true when the person is signed in, so the
 * caller can continue. When they are not, it remembers where they were going and
 * sends them to PortfolioGenie's account screen, which returns them there.
 *
 * @example
 * const requireAuth = useRequireAuth()
 * if (requireAuth(`/build?template=${t.id}`)) navigate(`/build?template=${t.id}`)
 */
export function useRequireAuth() {
  const navigate = useNavigate()
  const location = useLocation()
  const here = `${location.pathname}${location.search}`

  return useCallback(
    (next) => {
      if (auth.isAuthenticated()) return true
      const destination = next || here
      rememberDestination(destination)
      navigate(signInPath(destination))
      return false
    },
    [here, navigate],
  )
}
