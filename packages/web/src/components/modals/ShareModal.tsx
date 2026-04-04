'use client'

import { useEffect, useState } from 'react'
import { Link2, Copy, Check, X, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface ShareData {
  id: string
  token: string
  accessLevel: 'view' | 'comment' | 'edit'
  expiresAt: string | null
}

interface Permission {
  id: string
  accessLevel: 'view' | 'comment' | 'edit'
  user: { id: string; email: string; displayName: string; avatarUrl: string | null }
}

interface Props {
  pageId: string
  pageTitle: string
  onClose: () => void
}

const ACCESS_LABELS = { view: 'View only', comment: 'Can comment', edit: 'Can edit' }

export function ShareModal({ pageId, pageTitle, onClose }: Props) {
  const [share, setShare] = useState<ShareData | null>(null)
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [accessLevel, setAccessLevel] = useState<'view' | 'comment' | 'edit'>('view')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteAccess, setInviteAccess] = useState<'view' | 'comment' | 'edit'>('view')
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<{ share: ShareData | null }>(`/pages/${pageId}/share`),
      api.get<{ permissions: Permission[] }>(`/pages/${pageId}/permissions`),
    ])
      .then(([shareRes, permRes]) => {
        setShare(shareRes.data.share)
        if (shareRes.data.share) setAccessLevel(shareRes.data.share.accessLevel)
        setPermissions(permRes.data.permissions)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [pageId])

  async function generateLink() {
    const res = await api.put<{ share: ShareData }>(`/pages/${pageId}/share`, { accessLevel })
    setShare(res.data.share)
  }

  async function revokeLink() {
    await api.delete(`/pages/${pageId}/share`)
    setShare(null)
  }

  async function updateLinkAccess(level: 'view' | 'comment' | 'edit') {
    setAccessLevel(level)
    if (share) {
      const res = await api.put<{ share: ShareData }>(`/pages/${pageId}/share`, {
        accessLevel: level,
      })
      setShare(res.data.share)
    }
  }

  async function copyLink() {
    if (!share) return
    const url = `${window.location.origin}/share/${share.token}`
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function inviteUser() {
    if (!inviteEmail.trim()) return
    try {
      const res = await api.post<{ permission: Permission }>(`/pages/${pageId}/permissions`, {
        email: inviteEmail.trim().toLowerCase(),
        accessLevel: inviteAccess,
      })
      setPermissions((prev) => {
        const idx = prev.findIndex((p) => p.user.id === res.data.permission.user.id)
        return idx >= 0
          ? prev.map((p, i) => (i === idx ? res.data.permission : p))
          : [...prev, res.data.permission]
      })
      setInviteEmail('')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      alert(msg ?? 'Failed to invite user')
    }
  }

  async function revokePermission(userId: string) {
    await api.delete(`/pages/${pageId}/permissions/${userId}`)
    setPermissions((prev) => prev.filter((p) => p.user.id !== userId))
  }

  const shareUrl = share ? `${typeof window !== 'undefined' ? window.location.origin : ''}/share/${share.token}` : ''

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-background border rounded-xl shadow-xl w-full max-w-md mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <h2 className="font-semibold text-sm">Share</h2>
            <p className="text-xs text-muted-foreground truncate max-w-xs">{pageTitle || 'Untitled'}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Invite by email */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase">Invite people</p>
            <div className="flex gap-2">
              <input
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && inviteUser()}
                placeholder="name@example.com"
                className="flex-1 border rounded px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <select
                value={inviteAccess}
                onChange={(e) => setInviteAccess(e.target.value as typeof inviteAccess)}
                className="border rounded px-2 py-1.5 text-sm bg-background"
              >
                <option value="view">View</option>
                <option value="comment">Comment</option>
                <option value="edit">Edit</option>
              </select>
              <button
                onClick={inviteUser}
                className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded hover:opacity-90"
              >
                Invite
              </button>
            </div>
          </div>

          {/* People with access */}
          {permissions.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase">People with access</p>
              {permissions.map((perm) => (
                <div key={perm.id} className="flex items-center gap-2 py-1.5">
                  <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                    {perm.user.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{perm.user.displayName}</p>
                    <p className="text-xs text-muted-foreground truncate">{perm.user.email}</p>
                  </div>
                  <select
                    value={perm.accessLevel}
                    onChange={async (e) => {
                      const level = e.target.value as 'view' | 'comment' | 'edit'
                      await api.patch(`/pages/${pageId}/permissions/${perm.user.id}`, { accessLevel: level })
                      setPermissions((prev) => prev.map((p) => p.id === perm.id ? { ...p, accessLevel: level } : p))
                    }}
                    className="text-xs border rounded px-1.5 py-0.5 bg-background"
                  >
                    <option value="view">View</option>
                    <option value="comment">Comment</option>
                    <option value="edit">Edit</option>
                  </select>
                  <button
                    onClick={() => revokePermission(perm.user.id)}
                    className="p-1 rounded hover:bg-accent text-muted-foreground"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground uppercase">Public link</p>
              {share && (
                <select
                  value={accessLevel}
                  onChange={(e) => updateLinkAccess(e.target.value as typeof accessLevel)}
                  className="text-xs border rounded px-1.5 py-0.5 bg-background"
                >
                  <option value="view">View only</option>
                  <option value="comment">Can comment</option>
                  <option value="edit">Can edit</option>
                </select>
              )}
            </div>

            {share ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 border rounded px-3 py-1.5 bg-muted/30 text-sm text-muted-foreground overflow-hidden">
                  <Link2 className="h-3.5 w-3.5 flex-shrink-0" />
                  <span className="truncate text-xs">{shareUrl}</span>
                </div>
                <button
                  onClick={copyLink}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 text-sm rounded border transition-colors',
                    copied ? 'bg-green-50 border-green-200 text-green-700' : 'hover:bg-accent'
                  )}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={revokeLink}
                  className="p-1.5 rounded border hover:bg-accent text-muted-foreground"
                  title="Revoke link"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={generateLink}
                className="flex items-center gap-2 w-full border rounded px-3 py-2 text-sm hover:bg-accent transition-colors"
              >
                <Link2 className="h-4 w-4 text-muted-foreground" />
                Generate share link
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
