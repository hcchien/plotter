'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import { api } from '@/lib/api'
import type { AuthUser } from '@plotter/shared'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isInitialized, setAuth, setInitialized, clearAuth } = useAuthStore()

  useEffect(() => {
    if (isInitialized) return

    api
      .post<{ accessToken: string; user?: AuthUser }>('/auth/refresh', {})
      .then((res) => {
        if (res.data.user) {
          setAuth(res.data.accessToken, res.data.user)
        } else {
          // Need to fetch current user separately if refresh only returns token
          api
            .get<{ user: AuthUser }>('/auth/me')
            .then((r) => setAuth(res.data.accessToken, r.data.user))
            .catch(() => { clearAuth(); router.push('/login') })
        }
        setInitialized()
      })
      .catch(() => {
        clearAuth()
        setInitialized()
        router.push('/login')
      })
  }, [isInitialized, setAuth, setInitialized, clearAuth, router])

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return <>{children}</>
}
