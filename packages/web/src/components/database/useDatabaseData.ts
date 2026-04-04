'use client'

import { useEffect, useState, useCallback } from 'react'
import { api } from '@/lib/api'
import type { Database, DatabaseRow } from '@plotter/shared'

export interface RowWithMeta extends DatabaseRow {
  pageTitle: string
  pageIcon: string | null
}

export interface UseDatabaseDataResult {
  database: Database | null
  rows: RowWithMeta[]
  loading: boolean
  error: string
  addRow: () => Promise<void>
  deleteRow: (rowId: string) => Promise<void>
  updateCell: (rowId: string, propId: string, value: unknown) => Promise<void>
  addProperty: (name: string, type: string) => Promise<void>
  addSelectOption: (propId: string, option: { id: string; name: string; color: string }) => Promise<void>
  setRows: React.Dispatch<React.SetStateAction<RowWithMeta[]>>
  setDatabase: React.Dispatch<React.SetStateAction<Database | null>>
}

export function useDatabaseData(pageId: string): UseDatabaseDataResult {
  const [database, setDatabase] = useState<Database | null>(null)
  const [rows, setRows] = useState<RowWithMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        setLoading(true)
        const dbRes = await api.get<{ database: Database }>(`/pages/${pageId}/database`)
        const db = dbRes.data.database
        if (cancelled) return
        setDatabase(db)
        const rowsRes = await api.get<{ rows: RowWithMeta[] }>(`/databases/${db.id}/rows`)
        if (cancelled) return
        setRows(rowsRes.data.rows)
      } catch {
        if (!cancelled) setError('Failed to load database')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [pageId])

  const addRow = useCallback(async () => {
    if (!database) return
    const res = await api.post<{ row: RowWithMeta }>(`/databases/${database.id}/rows`)
    setRows((prev) => [...prev, res.data.row])
  }, [database])

  const deleteRow = useCallback(async (rowId: string) => {
    await api.delete(`/database-rows/${rowId}`)
    setRows((prev) => prev.filter((r) => r.id !== rowId))
  }, [])

  const updateCell = useCallback(async (rowId: string, propId: string, value: unknown) => {
    await api.patch(`/database-rows/${rowId}`, { properties: { [propId]: value } })
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? { ...r, properties: { ...r.properties, [propId]: value } }
          : r
      )
    )
  }, [])

  const addProperty = useCallback(async (name: string, type: string) => {
    if (!database) return
    const res = await api.post<{ database: Database }>(`/databases/${database.id}/properties`, {
      name,
      type,
    })
    setDatabase(res.data.database)
  }, [database])

  const addSelectOption = useCallback(async (
    propId: string,
    option: { id: string; name: string; color: string }
  ) => {
    if (!database) return
    const schema = database.schema as Record<string, { options?: { id: string; name: string; color: string }[] }>
    const existing = schema[propId]?.options ?? []
    const res = await api.patch<{ database: Database }>(
      `/databases/${database.id}/properties/${propId}`,
      { options: [...existing, option] }
    )
    setDatabase(res.data.database)
  }, [database])

  return {
    database,
    rows,
    loading,
    error,
    addRow,
    deleteRow,
    updateCell,
    addProperty,
    addSelectOption,
    setRows,
    setDatabase,
  }
}
