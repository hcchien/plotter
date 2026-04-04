'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { FileText, Database, Clock, Eye, MessageSquare, Edit3, ExternalLink } from 'lucide-react'
import type { PageIcon } from '@plotter/shared'

interface SharePageData {
  page: {
    id: string
    title: string
    icon: PageIcon | null
    isDatabase: boolean
    workspaceId: string
    updatedAt: string
  }
  accessLevel: 'view' | 'comment' | 'edit'
}

const ACCESS_INFO = {
  view: {
    icon: <Eye className="h-4 w-4" />,
    label: 'View only',
    description: 'You can read this page but cannot make changes.',
    color: 'text-blue-600 bg-blue-50 border-blue-200',
  },
  comment: {
    icon: <MessageSquare className="h-4 w-4" />,
    label: 'Can comment',
    description: 'You can read and comment on this page.',
    color: 'text-purple-600 bg-purple-50 border-purple-200',
  },
  edit: {
    icon: <Edit3 className="h-4 w-4" />,
    label: 'Can edit',
    description: 'You have edit access. Sign in to start editing.',
    color: 'text-green-600 bg-green-50 border-green-200',
  },
}

export default function SharePage() {
  const params = useParams()
  const router = useRouter()
  const token = params?.token as string

  const [data, setData] = useState<SharePageData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

  useEffect(() => {
    fetch(`${apiBase}/share/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.error ?? `Error ${res.status}`)
        }
        return res.json() as Promise<SharePageData>
      })
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [token, apiBase])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center max-w-sm mx-auto px-4">
          <div className="text-5xl mb-4">🔗</div>
          <h1 className="text-xl font-semibold mb-2">Link unavailable</h1>
          <p className="text-muted-foreground text-sm mb-6">
            {error === 'Share link has expired'
              ? 'This share link has expired.'
              : error === 'Share link not found or revoked'
              ? 'This share link has been revoked or never existed.'
              : 'This share link is no longer available.'}
          </p>
          <button
            onClick={() => router.push('/login')}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium"
          >
            Go to Plotter
          </button>
        </div>
      </div>
    )
  }

  const { page, accessLevel } = data
  const info = ACCESS_INFO[accessLevel]
  const updatedDate = new Date(page.updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="min-h-screen bg-background">
      {/* Minimal top bar */}
      <header className="border-b px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-primary">Plotter</span>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${info.color}`}
          >
            {info.icon}
            {info.label}
          </span>
          <button
            onClick={() => router.push(`/login?redirect=share/${token}`)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm border rounded-lg hover:bg-accent transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {accessLevel === 'edit' ? 'Sign in to edit' : 'Open in app'}
          </button>
        </div>
      </header>

      {/* Page preview */}
      <main className="max-w-3xl mx-auto px-8 py-16">
        {/* Icon */}
        {page.icon?.type === 'emoji' && (
          <div className="text-6xl mb-4">{page.icon.value}</div>
        )}

        {/* Title */}
        <div className="flex items-start gap-3 mb-6">
          {!page.icon && (
            page.isDatabase
              ? <Database className="h-8 w-8 text-muted-foreground mt-1 flex-shrink-0" />
              : <FileText className="h-8 w-8 text-muted-foreground mt-1 flex-shrink-0" />
          )}
          <h1 className="text-4xl font-bold leading-tight">
            {page.title || 'Untitled'}
          </h1>
        </div>

        {/* Metadata */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground mb-10 pb-6 border-b">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            Last edited {updatedDate}
          </span>
        </div>

        {/* Content notice */}
        <div className="rounded-xl border bg-muted/30 p-8 text-center">
          <div className="text-3xl mb-3">📄</div>
          <p className="text-sm text-muted-foreground mb-4">
            {info.description}
          </p>
          <button
            onClick={() => router.push(`/login?redirect=share/${token}`)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <ExternalLink className="h-4 w-4" />
            {accessLevel === 'edit' ? 'Sign in to edit this page' : 'Sign in to view in app'}
          </button>
        </div>
      </main>
    </div>
  )
}
