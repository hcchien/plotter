'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Send, Check, Trash2, CornerDownRight } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'

interface CommentAuthor {
  id: string
  displayName: string
  avatarUrl: string | null
}

interface Comment {
  id: string
  content: string
  userId: string
  parentId: string | null
  resolvedAt: string | null
  createdAt: string
  author: CommentAuthor
  replies: Comment[]
}

interface Props {
  pageId: string
  onClose: () => void
}

function Avatar({ author }: { author: CommentAuthor }) {
  if (author.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={author.avatarUrl} alt={author.displayName} className="h-7 w-7 rounded-full object-cover flex-shrink-0" />
  }
  return (
    <div className="h-7 w-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-semibold flex-shrink-0">
      {author.displayName.charAt(0).toUpperCase()}
    </div>
  )
}

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function CommentItem({
  comment,
  currentUserId,
  onReply,
  onResolve,
  onDelete,
}: {
  comment: Comment
  currentUserId: string
  onReply: (parentId: string, author: string) => void
  onResolve: (id: string, resolved: boolean) => void
  onDelete: (id: string) => void
}) {
  const isResolved = !!comment.resolvedAt
  const isAuthor = comment.userId === currentUserId

  return (
    <div className={`rounded-lg p-3 space-y-1 ${isResolved ? 'opacity-60' : 'bg-muted/40'}`}>
      <div className="flex items-start gap-2">
        <Avatar author={comment.author} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium truncate">{comment.author.displayName}</span>
            <span className="text-xs text-muted-foreground flex-shrink-0">{formatDate(comment.createdAt)}</span>
          </div>
          <p className="text-sm mt-1 whitespace-pre-wrap break-words">{comment.content}</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pl-9">
        {!comment.parentId && (
          <button
            onClick={() => onReply(comment.id, comment.author.displayName)}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <CornerDownRight className="h-3 w-3" />
            Reply
          </button>
        )}
        {!comment.parentId && (
          <button
            onClick={() => onResolve(comment.id, !isResolved)}
            className={`text-xs flex items-center gap-1 ${isResolved ? 'text-green-600' : 'text-muted-foreground hover:text-green-600'}`}
          >
            <Check className="h-3 w-3" />
            {isResolved ? 'Resolved' : 'Resolve'}
          </button>
        )}
        {isAuthor && (
          <button
            onClick={() => onDelete(comment.id)}
            className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Replies */}
      {comment.replies.length > 0 && (
        <div className="pl-9 space-y-2 mt-2">
          {comment.replies.map((reply) => (
            <div key={reply.id} className="flex items-start gap-2">
              <Avatar author={reply.author} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium truncate">{reply.author.displayName}</span>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <span className="text-xs text-muted-foreground">{formatDate(reply.createdAt)}</span>
                    {reply.userId === currentUserId && (
                      <button
                        onClick={() => onDelete(reply.id)}
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm mt-1 whitespace-pre-wrap break-words">{reply.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function CommentsPanel({ pageId, onClose }: Props) {
  const user = useAuthStore((s) => s.user)
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState<{ parentId: string; authorName: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showResolved, setShowResolved] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    api.get<{ comments: Comment[] }>(`/pages/${pageId}/comments`)
      .then((res) => setComments(res.data.comments))
      .finally(() => setLoading(false))
  }, [pageId])

  const handleSubmit = async () => {
    const content = draft.trim()
    if (!content || submitting) return
    setSubmitting(true)
    try {
      const res = await api.post<{ comment: Comment }>(`/pages/${pageId}/comments`, {
        content,
        parentId: replyTo?.parentId,
      })
      const newComment = res.data.comment
      if (replyTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTo.parentId
              ? { ...c, replies: [...c.replies, newComment] }
              : c
          )
        )
      } else {
        setComments((prev) => [...prev, newComment])
      }
      setDraft('')
      setReplyTo(null)
    } finally {
      setSubmitting(false)
    }
  }

  const handleResolve = async (id: string, resolved: boolean) => {
    await api.patch(`/comments/${id}`, { resolved })
    setComments((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, resolvedAt: resolved ? new Date().toISOString() : null }
          : c
      )
    )
  }

  const handleDelete = async (commentId: string) => {
    await api.delete(`/comments/${commentId}`)
    setComments((prev) => {
      // Remove top-level or reply
      return prev
        .filter((c) => c.id !== commentId)
        .map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== commentId) }))
    })
  }

  const handleReplyClick = (parentId: string, authorName: string) => {
    setReplyTo({ parentId, authorName })
    setTimeout(() => textareaRef.current?.focus(), 0)
  }

  const visible = showResolved
    ? comments
    : comments.filter((c) => !c.resolvedAt)

  const resolvedCount = comments.filter((c) => c.resolvedAt).length

  return (
    <div className="w-80 flex-shrink-0 border-l flex flex-col bg-background h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <h3 className="font-semibold text-sm">Comments</h3>
        <div className="flex items-center gap-2">
          {resolvedCount > 0 && (
            <button
              onClick={() => setShowResolved((v) => !v)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {showResolved ? 'Hide resolved' : `${resolvedCount} resolved`}
            </button>
          )}
          <button onClick={onClose} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {loading && <p className="text-sm text-muted-foreground text-center py-4">Loading…</p>}
        {!loading && visible.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            No comments yet. Be the first!
          </p>
        )}
        {visible.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            currentUserId={user?.id ?? ''}
            onReply={handleReplyClick}
            onResolve={handleResolve}
            onDelete={handleDelete}
          />
        ))}
      </div>

      {/* Compose area */}
      <div className="border-t px-3 py-3 space-y-2">
        {replyTo && (
          <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
            <span>Replying to <strong>{replyTo.authorName}</strong></span>
            <button onClick={() => setReplyTo(null)} className="hover:text-foreground">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <div className="flex gap-2 items-end">
          <textarea
            ref={textareaRef}
            className="flex-1 text-sm border rounded-lg px-3 py-2 resize-none bg-background focus:outline-none focus:ring-2 focus:ring-ring min-h-[60px]"
            placeholder={replyTo ? 'Write a reply…' : 'Add a comment…'}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit()
            }}
            rows={2}
          />
          <button
            onClick={handleSubmit}
            disabled={!draft.trim() || submitting}
            className="p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-colors flex-shrink-0"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-muted-foreground">⌘↵ to send</p>
      </div>
    </div>
  )
}
