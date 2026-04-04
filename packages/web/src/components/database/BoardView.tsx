'use client'

import { useMemo, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, Plus, GripVertical, Trash2, X } from 'lucide-react'
import { api } from '@/lib/api'
import type { PropertySchema } from '@plotter/shared'
import type { RowWithMeta, UseDatabaseDataResult } from './useDatabaseData'
import { TextCell, CellRenderer } from './DatabaseView'

// ── Board card ────────────────────────────────────────────────────────────────

function BoardCard({
  row,
  schema,
  groupPropId,
  updateCell,
  deleteRow,
}: {
  row: RowWithMeta
  schema: Record<string, PropertySchema>
  groupPropId: string
  updateCell: (rowId: string, propId: string, value: unknown) => void
  deleteRow: (rowId: string) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  }

  // Title property
  const titleEntry = Object.entries(schema).find(([, p]) => p.type === 'title')
  const titlePropId = titleEntry?.[0]
  const title = titlePropId
    ? (row.properties as Record<string, unknown>)[titlePropId] as string ?? row.pageTitle
    : row.pageTitle

  // Visible properties on the card (all except the group-by prop and title)
  const visibleProps = Object.entries(schema).filter(
    ([id, p]) => id !== groupPropId && p.type !== 'title'
  )

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group bg-background border rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow cursor-default"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {titlePropId ? (
            <TextCell
              value={title ?? ''}
              onChange={(v) => updateCell(row.id, titlePropId, v)}
            />
          ) : (
            <p className="text-sm font-medium truncate">{title || 'Untitled'}</p>
          )}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 flex-shrink-0">
          <button
            {...attributes}
            {...listeners}
            className="p-0.5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing"
            title="Drag"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
          <button
            className="p-0.5 text-muted-foreground hover:text-destructive"
            onClick={() => deleteRow(row.id)}
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Extra visible properties */}
      {visibleProps.length > 0 && (
        <div className="mt-2 space-y-1">
          {visibleProps.map(([propId, prop]) => (
            <div key={propId} className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground w-20 truncate flex-shrink-0">
                {prop.name}
              </span>
              <div className="flex-1 min-w-0">
                <CellRenderer
                  row={row}
                  propId={propId}
                  prop={prop}
                  updateCell={updateCell}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Board column ──────────────────────────────────────────────────────────────

function BoardColumn({
  option,
  rows,
  schema,
  groupPropId,
  updateCell,
  deleteRow,
  addRow,
}: {
  option: { id: string | null; name: string; color: string }
  rows: RowWithMeta[]
  schema: Record<string, PropertySchema>
  groupPropId: string
  updateCell: (rowId: string, propId: string, value: unknown) => void
  deleteRow: (rowId: string) => void
  addRow: (groupValue: string | null) => void
}) {
  const rowIds = rows.map((r) => r.id)

  return (
    <div className="flex flex-col w-64 flex-shrink-0">
      {/* Column header */}
      <div className="flex items-center justify-between px-2 py-2 mb-2">
        <div className="flex items-center gap-2">
          {option.id ? (
            <span
              className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold"
              style={{ backgroundColor: option.color + '33', color: option.color }}
            >
              {option.name}
            </span>
          ) : (
            <span className="text-sm font-medium text-muted-foreground">No {schema[groupPropId]?.name ?? 'group'}</span>
          )}
          <span className="text-xs text-muted-foreground">{rows.length}</span>
        </div>
        <button
          className="p-0.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
          onClick={() => addRow(option.id)}
          title="Add card"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Cards */}
      <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-2 min-h-[80px] rounded-lg p-1 bg-muted/30">
          {rows.map((row) => (
            <BoardCard
              key={row.id}
              row={row}
              schema={schema}
              groupPropId={groupPropId}
              updateCell={updateCell}
              deleteRow={deleteRow}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  )
}

// ── Add column button ─────────────────────────────────────────────────────────

const OPTION_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
]

function AddColumnButton({ onAdd }: { onAdd: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const open_ = () => {
    setOpen(true)
    setName('')
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const cancel = () => { setOpen(false); setName('') }

  const submit = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setSaving(true)
    try {
      await onAdd(trimmed)
      setOpen(false)
      setName('')
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex-shrink-0 self-start mt-0"
        onClick={open_}
      >
        <Plus className="h-4 w-4" />
        Add column
      </button>
    )
  }

  return (
    <div className="flex flex-col w-64 flex-shrink-0 self-start">
      <div className="flex items-center gap-1 px-2 py-1.5 border rounded-lg bg-background shadow-sm">
        <input
          ref={inputRef}
          className="flex-1 text-sm outline-none bg-transparent placeholder:text-muted-foreground"
          placeholder="Column name…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
            if (e.key === 'Escape') cancel()
          }}
          disabled={saving}
        />
        <button
          className="p-0.5 text-green-600 hover:text-green-700 disabled:opacity-40"
          onClick={submit}
          disabled={saving || !name.trim()}
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button className="p-0.5 text-muted-foreground hover:text-foreground" onClick={cancel}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

// ── Board view ────────────────────────────────────────────────────────────────

interface BoardViewProps {
  data: UseDatabaseDataResult
}

export function BoardView({ data }: BoardViewProps) {
  const { database, rows, addRow, deleteRow, updateCell, setRows, addSelectOption } = data
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  // Find a select/multi_select property to group by (prefer first select property)
  const groupPropEntry = useMemo(() => {
    if (!database) return null
    const schema = database.schema as Record<string, PropertySchema>
    return Object.entries(schema).find(([, p]) => p.type === 'select') ?? null
  }, [database])

  const [groupPropId, setGroupPropId] = useState<string | null>(null)

  // Resolve the effective group property
  const effectiveGroupPropId = groupPropId ?? groupPropEntry?.[0] ?? null

  const schema = database?.schema as Record<string, PropertySchema> | undefined

  // Build columns from the options of the group property, plus a "No status" column
  const columns = useMemo(() => {
    if (!effectiveGroupPropId || !schema) return []
    const prop = schema[effectiveGroupPropId]
    if (!prop || prop.type !== 'select') return []
    const options: { id: string | null; name: string; color: string }[] = [
      { id: null, name: `No ${prop.name}`, color: '#94a3b8' },
      ...(prop.options ?? []),
    ]
    return options
  }, [effectiveGroupPropId, schema])

  const rowsByColumn = useMemo(() => {
    if (!effectiveGroupPropId) return {}
    const map: Record<string, RowWithMeta[]> = {}
    for (const col of columns) {
      map[col.id ?? '__none__'] = []
    }
    for (const row of rows) {
      const val = (row.properties as Record<string, unknown>)[effectiveGroupPropId] as string | null ?? null
      const key = val ?? '__none__'
      if (!map[key]) map[key] = []
      map[key].push(row)
    }
    return map
  }, [rows, effectiveGroupPropId, columns])

  const activeRow = useMemo(() => rows.find((r) => r.id === activeId), [rows, activeId])

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = event
    if (!over || active.id === over.id || !effectiveGroupPropId) return

    // Find which column over.id belongs to
    let targetColumnId: string | null = null
    for (const col of columns) {
      const colKey = col.id ?? '__none__'
      if (rowsByColumn[colKey]?.some((r) => r.id === over.id)) {
        targetColumnId = col.id
        break
      }
    }

    // Also allow dropping into the column header area (over.id = col key)
    if (targetColumnId === null) {
      const matchedCol = columns.find((c) => (c.id ?? '__none__') === over.id)
      if (matchedCol !== undefined) targetColumnId = matchedCol.id ?? null
    }

    if (targetColumnId === undefined) return

    // Optimistic update
    setRows((prev) =>
      prev.map((r) =>
        r.id === active.id
          ? { ...r, properties: { ...r.properties, [effectiveGroupPropId]: targetColumnId } }
          : r
      )
    )

    try {
      await api.patch(`/database-rows/${active.id}`, {
        properties: { [effectiveGroupPropId]: targetColumnId },
      })
    } catch {
      // Rollback on failure
      setRows((prev) =>
        prev.map((r) =>
          r.id === active.id
            ? { ...r, properties: { ...r.properties, [effectiveGroupPropId]: activeRow?.properties[effectiveGroupPropId as keyof typeof activeRow.properties] } }
            : r
        )
      )
    }
  }

  const addRowInColumn = async (groupValue: string | null) => {
    if (!database || !effectiveGroupPropId) return
    const res = await api.post<{ row: RowWithMeta }>(`/databases/${database.id}/rows`)
    const newRow = res.data.row
    // Set group property value
    if (groupValue !== null) {
      await api.patch(`/database-rows/${newRow.id}`, {
        properties: { [effectiveGroupPropId]: groupValue },
      })
    }
    setRows((prev) => [
      ...prev,
      { ...newRow, properties: { ...newRow.properties, [effectiveGroupPropId]: groupValue } },
    ])
  }

  const handleAddColumn = async (name: string) => {
    if (!effectiveGroupPropId) return
    const color = OPTION_COLORS[Math.floor(Math.random() * OPTION_COLORS.length)]
    const id = crypto.randomUUID()
    await addSelectOption(effectiveGroupPropId, { id, name, color })
  }

  if (!database) return null

  // No select property — show a prompt
  if (!effectiveGroupPropId || columns.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
        <p className="text-sm">Board view requires a <strong>select</strong> property to group by.</p>
        <p className="text-xs">Add a select property from the table view to enable board view.</p>
      </div>
    )
  }

  // Select property picker (top toolbar)
  const selectProps = Object.entries(schema!).filter(([, p]) => p.type === 'select')

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      {selectProps.length > 1 && (
        <div className="flex items-center gap-2 px-6 py-2 border-b text-xs text-muted-foreground flex-shrink-0">
          Group by:
          <select
            className="bg-background border rounded px-2 py-1 text-xs"
            value={effectiveGroupPropId}
            onChange={(e) => setGroupPropId(e.target.value)}
          >
            {selectProps.map(([id, p]) => (
              <option key={id} value={id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Columns */}
      <div className="flex-1 overflow-x-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 p-6 h-full items-start">
            {columns.map((col) => {
              const colKey = col.id ?? '__none__'
              return (
                <BoardColumn
                  key={colKey}
                  option={col}
                  rows={rowsByColumn[colKey] ?? []}
                  schema={schema!}
                  groupPropId={effectiveGroupPropId}
                  updateCell={updateCell}
                  deleteRow={deleteRow}
                  addRow={addRowInColumn}
                />
              )
            })}
            <AddColumnButton onAdd={handleAddColumn} />
          </div>

          <DragOverlay>
            {activeRow && schema ? (
              <div className="rotate-2 opacity-90">
                <BoardCard
                  row={activeRow}
                  schema={schema}
                  groupPropId={effectiveGroupPropId}
                  updateCell={() => {}}
                  deleteRow={() => {}}
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  )
}
