'use client'

import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import { useDebouncedCallback } from 'use-debounce'
import { MessageSquare, Smile } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { useCollabProvider } from '@/hooks/useCollabProvider'
import { buildExtensions } from './extensions'
import { CollabStatus } from './CollabStatus'
import { AvatarStack } from './AvatarStack'
import { EmojiPicker } from './EmojiPicker'
import { CoverImage, AddCoverButton } from './CoverImage'
import { CommentsPanel } from '@/components/modals/CommentsPanel'
import { api } from '@/lib/api'
import { usePageStore } from '@/store/page.store'
import type { Page, PageIcon } from '@plotter/shared'

interface CollabUser {
  clientId: number
  name: string
  color: string
}

interface EditorProps {
  page: Page
  /** When true, hides the toolbar, cover image, and comments panel — for embedding in panels */
  compact?: boolean
}

export function Editor({ page, compact = false }: EditorProps) {
  const user = useAuthStore((s) => s.user)
  const { updatePage } = usePageStore()
  const [title, setTitle] = useState(page.title)
  const [icon, setIcon] = useState<PageIcon | null>(page.icon)
  const [coverUrl, setCoverUrl] = useState<string | null>(page.coverUrl)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState<CollabUser[]>([])
  const pageIdRef = useRef(page.id)
  pageIdRef.current = page.id

  const collab = useCollabProvider({ pageId: page.id })

  const saveTitle = useDebouncedCallback(async (value: string) => {
    try {
      await api.patch(`/pages/${pageIdRef.current}`, { title: value })
      updatePage(pageIdRef.current, { title: value })
    } catch (err) {
      console.error('Failed to save title:', err)
    }
  }, 1000)

  async function saveIcon(newIcon: PageIcon | null) {
    try {
      await api.patch(`/pages/${pageIdRef.current}`, { icon: newIcon })
      setIcon(newIcon)
      updatePage(pageIdRef.current, { icon: newIcon ?? undefined })
    } catch (err) {
      console.error('Failed to save icon:', err)
    }
  }

  const editor = useEditor(
    {
      extensions: collab
        ? buildExtensions(collab.ydoc, collab.provider, {
            name: user?.displayName ?? 'Anonymous',
            color: '#3B82F6',
          })
        : [],
      editorProps: {
        attributes: {
          class:
            'prose prose-neutral dark:prose-invert max-w-none focus:outline-none min-h-[60vh]',
        },
      },
    },
    // Re-create editor when ydoc changes (page switch)
    [collab?.ydoc]
  )

  // Track online users via awareness
  useEffect(() => {
    if (!collab?.provider) return

    const awareness = collab.provider.awareness
    if (!awareness) return

    function update() {
      const states = Array.from(awareness!.getStates().entries())
      const users: CollabUser[] = states
        .filter(([, state]) => state.user)
        .map(([clientId, state]) => ({
          clientId,
          name: (state.user as { name: string }).name,
          color: (state.user as { color: string }).color,
        }))
      setOnlineUsers(users)
    }

    awareness.on('change', update)
    update()
    return () => awareness.off('change', update)
  }, [collab?.provider])

  // Reset state when page changes
  useEffect(() => {
    setTitle(page.title)
    setIcon(page.icon)
    setCoverUrl(page.coverUrl)
    setShowEmojiPicker(false)
    setShowComments(false)
  }, [page.id, page.title, page.icon, page.coverUrl])

  if (!collab) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar: collab status + avatars + comments (hidden in compact mode) */}
      {!compact && (
        <div className="flex items-center justify-between px-8 py-2 border-b">
          <CollabStatus status={collab.status} userCount={onlineUsers.length} />
          <div className="flex items-center gap-2">
            <AvatarStack users={onlineUsers} />
            <button
              onClick={() => setShowComments((v) => !v)}
              className="flex items-center gap-1.5 px-2 py-1 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              title="Comments"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Comments
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Page content */}
        <div className="flex-1 overflow-y-auto">
          {/* Cover image (hidden in compact mode) */}
          {!compact && <CoverImage coverUrl={coverUrl} pageId={page.id} onChange={setCoverUrl} />}

          <div className={`max-w-3xl mx-auto w-full px-8 ${compact ? 'pt-6 pb-8' : coverUrl ? 'pt-8 pb-16' : 'pt-16 pb-16'}`}>
            {/* Page icon + action hints */}
            <div className="group flex items-center gap-3 mb-2">
              <div className="relative group/icon w-fit">
                {icon?.type === 'emoji' ? (
                  <button
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    className="text-5xl leading-none hover:opacity-80 transition-opacity"
                  >
                    {icon.value}
                  </button>
                ) : (
                  <button
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-xs text-muted-foreground border rounded px-2 py-1 hover:bg-accent transition-all"
                  >
                    <Smile className="h-3.5 w-3.5" /> Add icon
                  </button>
                )}
                {showEmojiPicker && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowEmojiPicker(false)}
                    />
                    <div className="absolute top-full left-0 mt-1 z-20">
                      <EmojiPicker
                        onSelect={(emoji) => {
                          saveIcon({ type: 'emoji', value: emoji })
                          setShowEmojiPicker(false)
                        }}
                        onRemove={icon ? () => { saveIcon(null); setShowEmojiPicker(false) } : undefined}
                      />
                    </div>
                  </>
                )}
              </div>
              {!coverUrl && (
                <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <AddCoverButton pageId={page.id} onChange={setCoverUrl} />
                </span>
              )}
            </div>

            {/* Title */}
            <input
              key={page.id}
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                saveTitle(e.target.value)
              }}
              placeholder="Untitled"
              className="text-4xl font-bold border-none outline-none bg-transparent placeholder:text-muted-foreground w-full mb-8 mt-4"
            />

            {/* Block content */}
            <EditorContent editor={editor} />
          </div>
        </div>

        {/* Comments panel (hidden in compact mode) */}
        {!compact && showComments && (
          <CommentsPanel pageId={page.id} onClose={() => setShowComments(false)} />
        )}
      </div>
    </div>
  )
}
