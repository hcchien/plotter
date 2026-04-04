'use client'

import { useEffect, useState } from 'react'
import { X, UserMinus, ShieldCheck, Shield, Eye } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'

interface Member {
  id: string
  role: 'owner' | 'admin' | 'editor' | 'viewer'
  joinedAt: string | null
  user: {
    id: string
    email: string
    displayName: string
    avatarUrl: string | null
  }
}

interface Props {
  workspaceSlug: string
  onClose: () => void
}

const ROLE_ICONS = {
  owner: <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />,
  admin: <Shield className="h-3.5 w-3.5 text-blue-500" />,
  editor: <Shield className="h-3.5 w-3.5 text-muted-foreground" />,
  viewer: <Eye className="h-3.5 w-3.5 text-muted-foreground" />,
}

const ROLE_LABELS = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  viewer: 'Viewer',
}

export function MembersModal({ workspaceSlug, onClose }: Props) {
  const currentUser = useAuthStore((s) => s.user)
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'admin' | 'editor' | 'viewer'>('editor')
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState('')

  const currentMember = members.find((m) => m.user.id === currentUser?.id)
  const canManage = currentMember?.role === 'owner' || currentMember?.role === 'admin'

  useEffect(() => {
    api
      .get<{ members: Member[] }>(`/workspaces/${workspaceSlug}/members`)
      .then((res) => setMembers(res.data.members))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [workspaceSlug])

  const invite = async () => {
    if (!inviteEmail.trim()) return
    setInviting(true)
    setInviteError('')
    try {
      const res = await api.post<{ member: Member }>(
        `/workspaces/${workspaceSlug}/members`,
        { email: inviteEmail.trim(), role: inviteRole }
      )
      setMembers((prev) => {
        const existing = prev.findIndex((m) => m.user.id === res.data.member.user.id)
        if (existing >= 0) {
          const next = [...prev]
          next[existing] = res.data.member
          return next
        }
        return [...prev, res.data.member]
      })
      setInviteEmail('')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } }
      setInviteError(axiosErr.response?.data?.error ?? 'Failed to invite member')
    } finally {
      setInviting(false)
    }
  }

  const updateRole = async (userId: string, role: 'admin' | 'editor' | 'viewer') => {
    try {
      await api.patch(`/workspaces/${workspaceSlug}/members/${userId}`, { role })
      setMembers((prev) =>
        prev.map((m) => (m.user.id === userId ? { ...m, role } : m))
      )
    } catch {
      // ignore
    }
  }

  const remove = async (userId: string) => {
    try {
      await api.delete(`/workspaces/${workspaceSlug}/members/${userId}`)
      setMembers((prev) => prev.filter((m) => m.user.id !== userId))
    } catch {
      // ignore
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-background rounded-xl shadow-xl w-full max-w-lg mx-4 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0">
          <h2 className="text-base font-semibold">Members</h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-accent text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Invite form — only for owners/admins */}
        {canManage && (
          <div className="px-6 py-4 border-b flex-shrink-0">
            <p className="text-xs font-medium text-muted-foreground mb-2">Invite by email</p>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="name@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') invite() }}
                className="flex-1 px-3 py-1.5 text-sm border rounded bg-background focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as typeof inviteRole)}
                className="px-2 py-1.5 text-sm border rounded bg-background"
              >
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                onClick={invite}
                disabled={inviting || !inviteEmail.trim()}
                className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded font-medium disabled:opacity-50"
              >
                {inviting ? '...' : 'Invite'}
              </button>
            </div>
            {inviteError && (
              <p className="text-xs text-destructive mt-1">{inviteError}</p>
            )}
          </div>
        )}

        {/* Members list */}
        <div className="flex-1 overflow-y-auto px-6 py-3">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <ul className="space-y-1">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-3 py-2 px-2 rounded hover:bg-accent/30 group"
                >
                  {/* Avatar */}
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium flex-shrink-0">
                    {m.user.displayName.charAt(0).toUpperCase()}
                  </div>

                  {/* Name + email */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.user.displayName}</p>
                    <p className="text-xs text-muted-foreground truncate">{m.user.email}</p>
                  </div>

                  {/* Role */}
                  {canManage && m.role !== 'owner' ? (
                    <select
                      value={m.role}
                      onChange={(e) =>
                        updateRole(m.user.id, e.target.value as 'admin' | 'editor' | 'viewer')
                      }
                      className="text-xs border rounded px-1.5 py-1 bg-background"
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {ROLE_ICONS[m.role]}
                      {ROLE_LABELS[m.role]}
                    </span>
                  )}

                  {/* Remove button */}
                  {(canManage || m.user.id === currentUser?.id) && m.role !== 'owner' && (
                    <button
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-accent text-muted-foreground hover:text-destructive transition-opacity"
                      onClick={() => remove(m.user.id)}
                      title={m.user.id === currentUser?.id ? 'Leave workspace' : 'Remove member'}
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
