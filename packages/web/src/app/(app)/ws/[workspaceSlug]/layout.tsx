'use client'

import { useEffect, useState } from 'react'
import { Sidebar } from '@/components/layout/Sidebar'
import { ShareModal } from '@/components/modals/ShareModal'
import { HistoryPanel } from '@/components/modals/HistoryPanel'
import { MembersModal } from '@/components/modals/MembersModal'
import { WorkspaceSettingsModal } from '@/components/modals/WorkspaceSettingsModal'
import { SearchPalette } from '@/components/search/SearchPalette'
import { usePageStore } from '@/store/page.store'

interface Props {
  children: React.ReactNode
  params: { workspaceSlug: string }
}

export default function WorkspaceLayout({ children, params }: Props) {
  const { workspaceSlug } = params
  const { updatePage } = usePageStore()
  const [sharePageId, setSharePageId] = useState<string | null>(null)
  const [historyPageId, setHistoryPageId] = useState<string | null>(null)
  const [showMembers, setShowMembers] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [workspaceName, setWorkspaceName] = useState(workspaceSlug)

  const sharePageTitle =
    sharePageId
      ? (usePageStore.getState().pages.find((p) => p.id === sharePageId)?.title ?? '')
      : ''

  // ⌘K / Ctrl+K global shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setShowSearch((v) => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar
        workspaceSlug={workspaceSlug}
        workspaceName={workspaceName}
        onShare={setSharePageId}
        onHistory={setHistoryPageId}
        onManageMembers={() => setShowMembers(true)}
        onWorkspaceSettings={() => setShowSettings(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Search shortcut hint in top bar */}
        <div className="flex-shrink-0 px-4 py-2 border-b flex items-center justify-end">
          <button
            onClick={() => setShowSearch(true)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded px-2 py-1 hover:bg-accent transition-colors"
          >
            Search
            <kbd className="text-[10px] bg-muted px-1 rounded">⌘K</kbd>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
      </div>

      {sharePageId && (
        <ShareModal
          pageId={sharePageId}
          pageTitle={sharePageTitle}
          onClose={() => setSharePageId(null)}
        />
      )}

      {historyPageId && (
        <HistoryPanel
          pageId={historyPageId}
          onClose={() => setHistoryPageId(null)}
          onRestored={(title) => {
            updatePage(historyPageId, { title })
          }}
        />
      )}

      {showMembers && (
        <MembersModal
          workspaceSlug={workspaceSlug}
          onClose={() => setShowMembers(false)}
        />
      )}

      {showSettings && (
        <WorkspaceSettingsModal
          workspaceSlug={workspaceSlug}
          onClose={() => setShowSettings(false)}
          onUpdated={(name) => setWorkspaceName(name)}
        />
      )}

      {showSearch && (
        <SearchPalette onClose={() => setShowSearch(false)} />
      )}
    </div>
  )
}
