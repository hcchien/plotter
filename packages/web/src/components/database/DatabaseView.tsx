'use client'

import { useRef, useState } from 'react'
import { Plus, Trash2, Type, Hash, ToggleLeft, Calendar, Link } from 'lucide-react'
import type { PropertySchema, PropertyType } from '@plotter/shared'
import type { RowWithMeta, UseDatabaseDataResult } from './useDatabaseData'

// ── Cell editors ──────────────────────────────────────────────────────────────

export function TextCell({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  const startEdit = () => {
    setDraft(value)
    setEditing(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const commit = () => {
    setEditing(false)
    if (draft !== value) onChange(draft)
  }

  if (!editing) {
    return (
      <div
        className="px-2 py-1 min-h-[28px] cursor-text truncate hover:bg-accent/30 rounded text-sm"
        onClick={startEdit}
      >
        {value || <span className="text-muted-foreground/40">—</span>}
      </div>
    )
  }

  return (
    <input
      ref={inputRef}
      className="w-full px-2 py-1 bg-transparent border border-primary rounded outline-none text-sm"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') { setDraft(value); setEditing(false) }
      }}
    />
  )
}

export function NumberCell({
  value,
  onChange,
}: {
  value: number | null
  onChange: (v: number | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value != null ? String(value) : '')
  const inputRef = useRef<HTMLInputElement>(null)

  const startEdit = () => {
    setDraft(value != null ? String(value) : '')
    setEditing(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const commit = () => {
    setEditing(false)
    const num = draft === '' ? null : Number(draft)
    if (!isNaN(num as number) && num !== value) onChange(num)
  }

  if (!editing) {
    return (
      <div
        className="px-2 py-1 min-h-[28px] cursor-text text-right hover:bg-accent/30 rounded text-sm"
        onClick={startEdit}
      >
        {value != null ? value : <span className="text-muted-foreground/40">—</span>}
      </div>
    )
  }

  return (
    <input
      ref={inputRef}
      type="number"
      className="w-full px-2 py-1 bg-transparent border border-primary rounded outline-none text-sm text-right"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') { setDraft(value != null ? String(value) : ''); setEditing(false) }
      }}
    />
  )
}

export function CheckboxCell({
  value,
  onChange,
}: {
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex justify-center">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-primary cursor-pointer"
      />
    </div>
  )
}

export function SelectCell({
  value,
  options,
  onChange,
}: {
  value: string | null
  options: { id: string; name: string; color: string }[]
  onChange: (v: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.id === value)

  return (
    <div className="relative">
      <button
        className="w-full text-left px-2 py-1 min-h-[28px] hover:bg-accent/30 rounded"
        onClick={() => setOpen((v) => !v)}
      >
        {selected ? (
          <span
            className="inline-block px-2 py-0.5 rounded-full text-xs font-medium"
            style={{ backgroundColor: selected.color + '33', color: selected.color }}
          >
            {selected.name}
          </span>
        ) : (
          <span className="text-muted-foreground/40 text-sm">—</span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 mt-1 z-20 bg-popover border rounded shadow-lg p-1 min-w-[140px]">
            <button
              className="w-full text-left px-2 py-1 text-sm hover:bg-accent rounded text-muted-foreground"
              onClick={() => { onChange(null); setOpen(false) }}
            >
              None
            </button>
            {options.map((opt) => (
              <button
                key={opt.id}
                className="w-full text-left px-2 py-1 hover:bg-accent rounded"
                onClick={() => { onChange(opt.id); setOpen(false) }}
              >
                <span
                  className="inline-block px-2 py-0.5 rounded-full text-xs font-medium"
                  style={{ backgroundColor: opt.color + '33', color: opt.color }}
                >
                  {opt.name}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ── Shared helpers ────────────────────────────────────────────────────────────

export const PROP_ICONS: Record<PropertyType, React.ReactNode> = {
  title: <Type className="h-3.5 w-3.5" />,
  text: <Type className="h-3.5 w-3.5" />,
  number: <Hash className="h-3.5 w-3.5" />,
  select: <ToggleLeft className="h-3.5 w-3.5" />,
  multi_select: <ToggleLeft className="h-3.5 w-3.5" />,
  date: <Calendar className="h-3.5 w-3.5" />,
  checkbox: <ToggleLeft className="h-3.5 w-3.5" />,
  url: <Link className="h-3.5 w-3.5" />,
  email: <Type className="h-3.5 w-3.5" />,
  phone: <Type className="h-3.5 w-3.5" />,
  relation: <Link className="h-3.5 w-3.5" />,
  rollup: <Hash className="h-3.5 w-3.5" />,
  formula: <Hash className="h-3.5 w-3.5" />,
  created_at: <Calendar className="h-3.5 w-3.5" />,
  last_edited_at: <Calendar className="h-3.5 w-3.5" />,
  created_by: <Type className="h-3.5 w-3.5" />,
  last_edited_by: <Type className="h-3.5 w-3.5" />,
}

export const ADDABLE_TYPES: { type: PropertyType; label: string }[] = [
  { type: 'text', label: 'Text' },
  { type: 'number', label: 'Number' },
  { type: 'select', label: 'Select' },
  { type: 'multi_select', label: 'Multi-select' },
  { type: 'checkbox', label: 'Checkbox' },
  { type: 'date', label: 'Date' },
  { type: 'url', label: 'URL' },
  { type: 'email', label: 'Email' },
]

export function AddPropertyPopover({
  onAdd,
  onClose,
}: {
  onAdd: (name: string, type: PropertyType) => void
  onClose: () => void
}) {
  const [name, setName] = useState('Untitled')
  const [type, setType] = useState<PropertyType>('text')

  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute top-full right-0 mt-1 z-20 bg-popover border rounded-lg shadow-lg p-3 w-56">
        <p className="text-xs font-medium text-muted-foreground mb-2">New property</p>
        <input
          autoFocus
          className="w-full px-2 py-1.5 border rounded text-sm mb-2 bg-background"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Property name"
        />
        <select
          className="w-full px-2 py-1.5 border rounded text-sm mb-3 bg-background"
          value={type}
          onChange={(e) => setType(e.target.value as PropertyType)}
        >
          {ADDABLE_TYPES.map((t) => (
            <option key={t.type} value={t.type}>{t.label}</option>
          ))}
        </select>
        <button
          className="w-full px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm font-medium"
          onClick={() => { if (name.trim()) onAdd(name.trim(), type) }}
        >
          Add property
        </button>
      </div>
    </>
  )
}

// ── Date cell ─────────────────────────────────────────────────────────────────

export function DateCell({
  value,
  onChange,
}: {
  value: string | null
  onChange: (v: string | null) => void
}) {
  return (
    <input
      type="date"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
      className="w-full px-2 py-1 bg-transparent text-sm hover:bg-accent/30 rounded outline-none focus:border focus:border-primary focus:bg-background cursor-pointer"
    />
  )
}

// ── Multi-select cell ──────────────────────────────────────────────────────────

export function MultiSelectCell({
  value,
  options,
  onChange,
}: {
  value: string[]
  options: { id: string; name: string; color: string }[]
  onChange: (v: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const selected = options.filter((o) => value.includes(o.id))

  const toggle = (optionId: string) => {
    if (value.includes(optionId)) {
      onChange(value.filter((v) => v !== optionId))
    } else {
      onChange([...value, optionId])
    }
  }

  return (
    <div className="relative">
      <button
        className="w-full text-left px-2 py-1 min-h-[28px] hover:bg-accent/30 rounded flex flex-wrap gap-1"
        onClick={() => setOpen((v) => !v)}
      >
        {selected.length > 0 ? (
          selected.map((opt) => (
            <span
              key={opt.id}
              className="inline-block px-1.5 py-0.5 rounded-full text-xs font-medium"
              style={{ backgroundColor: opt.color + '33', color: opt.color }}
            >
              {opt.name}
            </span>
          ))
        ) : (
          <span className="text-muted-foreground/40 text-sm">—</span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 mt-1 z-20 bg-popover border rounded shadow-lg p-1 min-w-[160px]">
            {options.length === 0 && (
              <p className="px-2 py-1 text-xs text-muted-foreground">No options defined</p>
            )}
            {options.map((opt) => {
              const checked = value.includes(opt.id)
              return (
                <button
                  key={opt.id}
                  className={`w-full text-left px-2 py-1.5 hover:bg-accent rounded flex items-center gap-2 ${
                    checked ? 'bg-accent/50' : ''
                  }`}
                  onClick={() => toggle(opt.id)}
                >
                  <span
                    className={`h-3.5 w-3.5 rounded border flex items-center justify-center flex-shrink-0 ${
                      checked ? 'bg-primary border-primary' : 'border-muted-foreground'
                    }`}
                  >
                    {checked && (
                      <svg viewBox="0 0 10 8" className="h-2 w-2 fill-primary-foreground">
                        <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                  <span
                    className="inline-block px-2 py-0.5 rounded-full text-xs font-medium"
                    style={{ backgroundColor: opt.color + '33', color: opt.color }}
                  >
                    {opt.name}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// ── Table cell renderer (reused in board cards too) ───────────────────────────

export function CellRenderer({
  row,
  propId,
  prop,
  updateCell,
}: {
  row: RowWithMeta
  propId: string
  prop: PropertySchema
  updateCell: (rowId: string, propId: string, value: unknown) => void
}) {
  const rawVal = (row.properties as Record<string, unknown>)[propId]

  if (prop.type === 'title') {
    return (
      <TextCell
        value={(rawVal as string) ?? row.pageTitle ?? ''}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  if (prop.type === 'text' || prop.type === 'email' || prop.type === 'phone' || prop.type === 'url') {
    return (
      <TextCell
        value={(rawVal as string) ?? ''}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  if (prop.type === 'number') {
    return (
      <NumberCell
        value={rawVal != null ? Number(rawVal) : null}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  if (prop.type === 'checkbox') {
    return (
      <CheckboxCell
        value={(rawVal as boolean) ?? false}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  if (prop.type === 'select') {
    return (
      <SelectCell
        value={(rawVal as string | null) ?? null}
        options={prop.options ?? []}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  if (prop.type === 'multi_select') {
    return (
      <MultiSelectCell
        value={(rawVal as string[]) ?? []}
        options={prop.options ?? []}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  if (prop.type === 'date') {
    return (
      <DateCell
        value={(rawVal as string | null) ?? null}
        onChange={(v) => updateCell(row.id, propId, v)}
      />
    )
  }
  return (
    <div className="px-2 py-1 text-sm text-muted-foreground">
      {rawVal != null ? String(rawVal) : '—'}
    </div>
  )
}

// ── Table View ────────────────────────────────────────────────────────────────

interface TableViewProps {
  data: UseDatabaseDataResult
  onRowClick?: (row: RowWithMeta) => void
}

export function TableView({ data, onRowClick }: TableViewProps) {
  const { database, rows, addRow, deleteRow, updateCell, addProperty } = data
  const [showAddProp, setShowAddProp] = useState(false)

  if (!database) return null

  const schema = database.schema as Record<string, PropertySchema>
  const propEntries = Object.entries(schema)
  const titleProp = propEntries.find(([, p]) => p.type === 'title')
  const otherProps = propEntries.filter(([, p]) => p.type !== 'title')
  const orderedProps = [...(titleProp ? [titleProp] : []), ...otherProps]

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Table header */}
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="flex items-center min-w-max">
          <div className="w-8 flex-shrink-0 border-r" />
          {orderedProps.map(([id, prop]) => (
            <div
              key={id}
              className={`border-r flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-muted-foreground ${
                prop.type === 'title' ? 'min-w-[240px]' : 'min-w-[160px]'
              }`}
            >
              <span className="opacity-60">{PROP_ICONS[prop.type]}</span>
              {prop.name}
            </div>
          ))}
          <div className="relative flex-shrink-0 px-2">
            <button
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors py-2 px-1"
              onClick={() => setShowAddProp((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
            {showAddProp && (
              <AddPropertyPopover
                onAdd={async (name, type) => {
                  await addProperty(name, type)
                  setShowAddProp(false)
                }}
                onClose={() => setShowAddProp(false)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Rows */}
      <div className="flex-1">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex items-center border-b hover:bg-accent/20 group min-w-max"
          >
            <div className="w-8 flex-shrink-0 border-r flex items-center justify-center opacity-0 group-hover:opacity-100">
              <button
                className="p-0.5 hover:text-destructive text-muted-foreground"
                onClick={() => deleteRow(row.id)}
                title="Delete row"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {orderedProps.map(([propId, prop]) => (
              <div
                key={propId}
                className={`border-r py-0.5 relative group/cell ${
                  prop.type === 'title' ? 'min-w-[240px]' : 'min-w-[160px]'
                }`}
              >
                <CellRenderer row={row} propId={propId} prop={prop} updateCell={updateCell} />
                {prop.type === 'title' && onRowClick && (
                  <button
                    className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/cell:opacity-100 p-0.5 rounded hover:bg-accent text-muted-foreground text-xs transition-opacity"
                    onClick={(e) => { e.stopPropagation(); onRowClick(row) }}
                    title="Open detail"
                  >
                    ↗
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}

        <button
          className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent/20 w-full border-b transition-colors"
          onClick={addRow}
        >
          <Plus className="h-3.5 w-3.5" />
          New row
        </button>
      </div>
    </div>
  )
}
