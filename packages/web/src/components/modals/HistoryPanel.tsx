'use client'

import { useEffect, useState } from 'react'
import { X, RotateCcw, Clock } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { api } from '@/lib/api'

interface Snapshot {
  id: string
  title: string
  createdAt: string
  createdBy: { id: string; displayName: string; avatarUrl: string | null }
}

interface Props {
  pageId: string
  onClose: () => void
  onRestored: (title: string) => void
}

export function HistoryPanel({ pageId, onClose, onRestored }: Props) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [loading, setLoading] = useState(true)
  const [restoring, setRestoring] = useState<string | null>(null)

  useEffect(() => {
    api
      .get<{ snapshots: Snapshot[] }>(`/pages/${pageId}/history`)
      .then((res) => setSnapshots(res.data.snapshots))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [pageId])

  async function createSnapshot() {
    try {
      const res = await api.post<{ snapshot: Snapshot }>(`/pages/${pageId}/history`)
      setSnapshots((prev) => [res.data.snapshot, ...prev])
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      alert(msg ?? 'Failed to create snapshot')
    }
  }

  async function restore(snapshotId: string) {
    if (!confirm('Restore this version? Current state will be saved as a new snapshot.')) return
    setRestoring(snapshotId)
    try {
      const res = await api.post<{ restoredTitle: string }>(
        `/pages/${pageId}/history/${snapshotId}/restore`
      )
      onRestored(res.data.restoredTitle)
      onClose()
    } catch (err) {
      console.error(err)
      alert('Failed to restore snapshot')
    } finally {
      setRestoring(null)
    }
  }

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-80 bg-background border-l shadow-xl flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium text-sm">Page history</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-accent">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Save now */}
      <div className="px-4 py-3 border-b">
        <button
          onClick={createSnapshot}
          className="w-full text-sm border rounded py-1.5 hover:bg-accent transition-colors"
        >
          Save snapshot now
        </button>
      </div>

      {/* Snapshots list */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : snapshots.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No snapshots yet</p>
        ) : (
          snapshots.map((snap) => (
            <div
              key={snap.id}
              className="flex items-start gap-3 px-4 py-3 border-b hover:bg-muted/30 group"
            >
              <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold flex-shrink-0 mt-0.5">
                {snap.createdBy.displayName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{snap.title || 'Untitled'}</p>
                <p className="text-xs text-muted-foreground">
                  {snap.createdBy.displayName} ·{' '}
                  {formatDistanceToNow(new Date(snap.createdAt), { addSuffix: true })}
                </p>
              </div>
              <button
                onClick={() => restore(snap.id)}
                disabled={restoring === snap.id}
                className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-xs border rounded px-2 py-1 hover:bg-accent transition-all disabled:opacity-50"
                title="Restore this version"
              >
                <RotateCcw className="h-3 w-3" />
                {restoring === snap.id ? '…' : 'Restore'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
