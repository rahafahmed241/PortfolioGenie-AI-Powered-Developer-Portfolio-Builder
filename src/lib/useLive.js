/**
 * Live lists — same hooks the app used on Whacka:
 *   const { data, loading, error, refetch } = useLive('portfolios', { order: '-updatedAt' })
 *   const { data, loading, error, refetch } = useLiveShared('gallery', { order: '-updatedAt' })
 * The list re-reads after any write on this page and on database change notices
 * (Supabase Realtime), and again when the tab comes back into view.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from './db'
import { auth } from './auth'

const DEBOUNCE_MS = 300

function useAuthUserId() {
  const [uid, setUid] = useState(() => auth.getCurrentUser()?.id || null)
  useEffect(() => auth.onAuthChange((u) => setUid(u ? u.id : null)), [])
  return uid
}

function createLiveHook(shared) {
  return function useLiveData(collection, opts = {}) {
    const { filters, where, limit, order, offset, enabled = true } = opts || {}
    const f = filters || where || {}
    const key = JSON.stringify([collection, f, limit, order, offset])
    const uid = useAuthUserId()
    const [data, setData] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const alive = useRef(true)
    const timer = useRef(null)
    const seq = useRef(0)

    const read = useCallback(async () => {
      if (!enabled || !collection) { setLoading(false); return }
      const mine = ++seq.current
      try {
        const rows = shared
          ? await db.selectShared(collection, f, { limit, order, offset })
          : await db.select(collection, f, { limit, order, offset })
        if (!alive.current || mine !== seq.current) return
        setData(rows || [])
        setError(null)
      } catch (e) {
        if (!alive.current || mine !== seq.current) return
        setError(e)
      } finally {
        if (alive.current && mine === seq.current) setLoading(false)
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, enabled, uid])

    const soon = useCallback(() => {
      clearTimeout(timer.current)
      timer.current = setTimeout(read, DEBOUNCE_MS)
    }, [read])

    useEffect(() => {
      alive.current = true
      setLoading(true)
      read()
      const stop = enabled && collection ? (shared ? db.subscribeShared : db.subscribe)(collection, soon) : null
      const onVisible = () => { if (document.visibilityState === 'visible') soon() }
      document.addEventListener('visibilitychange', onVisible)
      window.addEventListener('online', soon)
      return () => {
        alive.current = false
        clearTimeout(timer.current)
        if (stop) stop()
        document.removeEventListener('visibilitychange', onVisible)
        window.removeEventListener('online', soon)
      }
    }, [read, soon, enabled, collection])

    return { data, loading, error, refetch: read }
  }
}

export const useLive = createLiveHook(false)
export const useLiveShared = createLiveHook(true)
export default useLive
