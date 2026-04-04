'use client'

import { useState } from 'react'
import { LayoutList, Kanban } from 'lucide-react'
import { useDatabaseData } from './useDatabaseData'
import { TableView } from './DatabaseView'
import { BoardView } from './BoardView'
import { RowDetailPanel } from './RowDetailPanel'
import type { PropertySchema } from '@plotter/shared'
import type { RowWithMeta } from './useDatabaseData'

type ViewMode = 'table' | 'board'

interface Props {
  pageId: string
  pageTitle: string
}

export function DatabasePage({ pageId, pageTitle }: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [openRow, setOpenRow] = useState<RowWithMeta | null>(null)
  const data = useDatabaseData(pageId)

  if (data.loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (data.error || !data.database) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        {data.error || 'Database not found'}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 px-8 pt-10 pb-3 border-b">
        <h1 className="text-3xl font-bold mb-4">{pageTitle || 'Untitled'}</h1>

        {/* View switcher tabs */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors ${
              viewMode === 'table'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent'
            }`}
          >
            <LayoutList className="h-3.5 w-3.5" />
            Table
          </button>
          <button
            onClick={() => setViewMode('board')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors ${
              viewMode === 'board'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent'
            }`}
          >
            <Kanban className="h-3.5 w-3.5" />
            Board
          </button>
        </div>
      </div>

      {/* View content + detail panel */}
      <div className="flex-1 overflow-hidden flex">
        <div className="flex-1 overflow-hidden">
          {viewMode === 'table' && (
            <TableView data={data} onRowClick={(row) => setOpenRow(row)} />
          )}
          {viewMode === 'board' && <BoardView data={data} />}
        </div>

        {openRow && data.database && (
          <RowDetailPanel
            row={openRow}
            schema={data.database.schema as Record<string, PropertySchema>}
            data={data}
            onClose={() => setOpenRow(null)}
          />
        )}
      </div>
    </div>
  )
}
