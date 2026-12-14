import { useEffect, useState } from 'react'
import { auth } from '../lib/auth'

/** true while the signed-in person is the app owner. */
export function useIsOwner() {
  const [owner, setOwner] = useState(() => auth.isAppOwner())
  useEffect(() => auth.onAuthChange(() => setOwner(auth.isAppOwner())), [])
  return owner
}
