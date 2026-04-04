'use client'

import { useEffect, useState } from 'react'
import { X, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { api } from '@/lib/api'
import type { PropertySchema } from '@plotter/shared'
import type { Page } from '@plotter/shared'
import { Editor } from '@/components/editor/Editor'
import { CellRenderer } from './DatabaseView'
import type { RowWithMeta, UseDatabaseDataResult } from './useDatabaseData'

interface Props {
  row: RowWithMeta
  schema: Record<string, PropertySchema>
  data: UseDatabaseDataResult
  onClose: () => void
}

export function RowDetailPanel({ row, schema, data, onClose }: Props) {
  const params = useParams()
  const workspaceSlug = params?.workspaceSlug as string | undefined
  const { updateCell } = data

  const [page, setPage] = useState<Page | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.get<{ page: Page }>(`/pages/${row.pageId}`)
      .then((res) => setPage(res.data.page))
      .finally(() => setLoading(false))
  }, [row.pageId])

  // Ordered properties: title first, then others
  const propEntries = Object.entries(schema)
  const titleEntry = propEntries.find(([, p]) => p.type === 'title')
  const otherEntries = propEntries.filter(([, p]) => p.type !== 'title')
  const orderedProps = [...(titleEntry ? [titleEntry] : []), ...otherEntries]

  return (
    <div className="w-[480px] flex-shrink-0 border-l flex flex-col bg-background h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm truncate">
            {row.pageTitle || 'Untitled'}
          </span>
          {workspaceSlug && (
            <Link
              href={`/ws/${workspaceSlug}/page/${row.pageId}`}
              className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
              title="Open as full page"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Properties */}
      <div className="flex-shrink-0 border-b px-4 py-3 space-y-2">
        {orderedProps.map(([propId, prop]) => (
          <div key={propId} className="flex items-center gap-3 min-h-[28px]">
            <span className="text-xs text-muted-foreground w-32 flex-shrink-0 truncate">{prop.name}</span>
            <div className="flex-1 min-w-0">
              <CellRenderer row={row} propId={propId} prop={prop} updateCell={updateCell} />
            </div>
          </div>
        ))}
      </div>

      {/* Page content / editor */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {loading && (
          <div className="flex items-center justify-center h-full">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {!loading && page && (
          <div className="h-full overflow-y-auto">
            <Editor page={page} compact />
          </div>
        )}
      </div>
    </div>
  )
}
