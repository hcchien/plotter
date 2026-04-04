'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Editor } from '@/components/editor/Editor'
import { DatabasePage } from '@/components/database/DatabasePage'
import type { Page } from '@plotter/shared'

interface Props {
  workspaceSlug: string
  pageId: string
}

export function PageEditorClient({ pageId }: Props) {
  const [page, setPage] = useState<Page | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    api
      .get<{ page: Page }>(`/pages/${pageId}`)
      .then((res) => setPage(res.data.page))
      .catch(() => setError('Failed to load page'))
      .finally(() => setLoading(false))
  }, [pageId])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !page) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        {error || 'Page not found'}
      </div>
    )
  }

  if (page.isDatabase) {
    return <DatabasePage pageId={pageId} pageTitle={page.title} />
  }

  return <Editor page={page} />
}
