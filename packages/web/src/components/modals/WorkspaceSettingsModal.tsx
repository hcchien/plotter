'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, AlertTriangle, LogOut } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'

interface Workspace {
  id: string
  name: string
  slug: string
  description: string | null
  ownerId: string
  role: 'owner' | 'admin' | 'editor' | 'viewer'
}

interface Props {
  workspaceSlug: string
  onClose: () => void
  onUpdated?: (name: string) => void
}

export function WorkspaceSettingsModal({ workspaceSlug, onClose, onUpdated }: Props) {
  const router = useRouter()
  const { user } = useAuthStore()

  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Leave workspace
  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState('')

  useEffect(() => {
    api.get<{ workspace: Workspace }>(`/workspaces/${workspaceSlug}`)
      .then((res) => {
        setWorkspace(res.data.workspace)
        setName(res.data.workspace.name)
        setDescription(res.data.workspace.description ?? '')
      })
      .catch(() => setError('Failed to load workspace'))
      .finally(() => setLoading(false))
  }, [workspaceSlug])

  const canEdit = workspace?.role === 'owner' || workspace?.role === 'admin'
  const isOwner = workspace?.role === 'owner'

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canEdit) return
    setSaving(true)
    setSaveError('')
    setSaveSuccess(false)
    try {
      const res = await api.patch<{ workspace: Workspace }>(`/workspaces/${workspaceSlug}`, {
        name: name.trim(),
        description: description.trim() || null,
      })
      setWorkspace(res.data.workspace)
      setSaveSuccess(true)
      onUpdated?.(res.data.workspace.name)
      setTimeout(() => setSaveSuccess(false), 2000)
    } catch {
      setSaveError('Failed to save changes')
    } finally {
      setSaving(false)
    }
  }

  const handleLeave = async () => {
    if (!user || isOwner) return
    setLeaving(true)
    setLeaveError('')
    try {
      await api.delete(`/workspaces/${workspaceSlug}/members/${user.id}`)
      onClose()
      router.push('/')
    } catch {
      setLeaveError('Failed to leave workspace')
      setLeaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-background border rounded-xl shadow-xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-semibold text-base">Workspace settings</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-6">
          {loading && (
            <p className="text-sm text-muted-foreground text-center py-4">Loading…</p>
          )}

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          {!loading && workspace && (
            <>
              {/* General settings */}
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Name</label>
                  <input
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canEdit || saving}
                    maxLength={100}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">Description</label>
                  <textarea
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none disabled:opacity-60"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={!canEdit || saving}
                    maxLength={500}
                    placeholder="What is this workspace for?"
                  />
                </div>

                {saveError && (
                  <p className="text-sm text-destructive">{saveError}</p>
                )}

                {canEdit && (
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={saving || !name.trim()}
                      className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition-colors"
                    >
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    {saveSuccess && (
                      <span className="text-sm text-green-600">Saved!</span>
                    )}
                  </div>
                )}
              </form>

              {/* Danger zone */}
              {!isOwner && (
                <div className="border border-destructive/30 rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="text-sm font-medium">Danger zone</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Leave workspace</p>
                      <p className="text-xs text-muted-foreground">
                        You will lose access to all pages in this workspace.
                      </p>
                    </div>
                    <button
                      onClick={handleLeave}
                      disabled={leaving}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-destructive text-destructive text-sm hover:bg-destructive/10 disabled:opacity-60 transition-colors flex-shrink-0 ml-4"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {leaving ? 'Leaving…' : 'Leave'}
                    </button>
                  </div>
                  {leaveError && (
                    <p className="text-sm text-destructive">{leaveError}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
