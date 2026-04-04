'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import type { Workspace } from '@plotter/shared'

export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    api
      .get<{ workspaces: (Workspace & { role: string })[] }>('/workspaces')
      .then((res) => {
        const first = res.data.workspaces[0]
        if (first) {
          router.replace(`/ws/${first.slug}`)
        } else {
          router.replace('/register')
        }
      })
      .catch(() => router.replace('/login'))
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
