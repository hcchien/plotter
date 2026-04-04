'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  FileText,
  Database,
  Plus,
  Loader2,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  Trash2,
  Share2,
  History,
  Users,
  Settings,
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { api } from '@/lib/api'
import { usePageStore } from '@/store/page.store'
import { cn } from '@/lib/utils'
import type { PageTreeItem } from '@plotter/shared'

interface SidebarProps {
  workspaceSlug: string
  workspaceName: string
  onManageMembers?: () => void
  onWorkspaceSettings?: () => void
}

// ── Sortable page item ────────────────────────────────────────────────────

interface PageItemProps {
  page: PageTreeItem
  workspaceSlug: string
  depth: number
  onDelete: (id: string) => void
  onShare: (id: string) => void
  onHistory: (id: string) => void
}

function SortablePageItem(props: PageItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: props.page.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <PageItem {...props} dragListeners={listeners} />
    </div>
  )
}

function PageItem({
  page,
  workspaceSlug,
  depth,
  onDelete,
  onShare,
  onHistory,
  dragListeners,
}: PageItemProps & { dragListeners?: object }) {
  const router = useRouter()
  const params = useParams()
  const currentPageId = params?.pageId as string | undefined
  const { expandedIds, toggleExpanded, setExpanded, addPage, pages } = usePageStore()
  const [menuOpen, setMenuOpen] = useState(false)

  const isExpanded = expandedIds.has(page.id)
  const isActive = currentPageId === page.id
  const children = pages.filter((p) => p.parentId === page.id)

  async function handleCreateChild(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    try {
      const res = await api.post<{ page: PageTreeItem }>(
        `/workspaces/${workspaceSlug}/pages`,
        { parentId: page.id, parentType: 'page', title: '' }
      )
      addPage(res.data.page)
      setExpanded(page.id, true)
      router.push(`/ws/${workspaceSlug}/page/${res.data.page.id}`)
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div>
      <div
        className={cn(
          'group flex items-center gap-0.5 pr-1 rounded-sm cursor-pointer text-sm hover:bg-accent transition-colors',
          isActive && 'bg-accent font-medium'
        )}
        style={{ paddingLeft: `${8 + depth * 16}px` }}
      >
        {/* Drag handle */}
        <span
          {...dragListeners}
          className="opacity-0 group-hover:opacity-40 hover:!opacity-100 cursor-grab active:cursor-grabbing p-0.5 text-muted-foreground"
          title="Drag to reorder"
        >
          ⠿
        </span>

        {/* Expand toggle */}
        <button
          className="p-0.5 rounded hover:bg-muted text-muted-foreground flex-shrink-0"
          onClick={(e) => { e.preventDefault(); toggleExpanded(page.id) }}
        >
          {isExpanded
            ? <ChevronDown className="h-3 w-3" />
            : <ChevronRight className="h-3 w-3" />}
        </button>

        {/* Page link */}
        <Link
          href={`/ws/${workspaceSlug}/page/${page.id}`}
          className="flex items-center gap-1.5 flex-1 min-w-0 py-1"
        >
          {page.icon?.type === 'emoji' ? (
            <span className="text-sm leading-none w-4 text-center">{page.icon.value}</span>
          ) : page.isDatabase ? (
            <Database className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
          ) : (
            <FileText className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
          )}
          <span className="truncate">{page.title || 'Untitled'}</span>
        </Link>

        {/* Hover actions */}
        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5">
          <button
            onClick={handleCreateChild}
            className="p-0.5 rounded hover:bg-muted text-muted-foreground"
            title="Add page inside"
          >
            <Plus className="h-3 w-3" />
          </button>
          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v) }}
              className="p-0.5 rounded hover:bg-muted text-muted-foreground"
              title="More options"
            >
              <MoreHorizontal className="h-3 w-3" />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-6 z-20 w-44 bg-popover border rounded-md shadow-md py-1 text-sm">
                  <button
                    className="flex items-center gap-2 w-full px-3 py-1.5 hover:bg-accent"
                    onClick={() => { setMenuOpen(false); onShare(page.id) }}
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share
                  </button>
                  <button
                    className="flex items-center gap-2 w-full px-3 py-1.5 hover:bg-accent"
                    onClick={() => { setMenuOpen(false); onHistory(page.id) }}
                  >
                    <History className="h-3.5 w-3.5" /> Page history
                  </button>
                  <div className="my-1 border-t" />
                  <button
                    className="flex items-center gap-2 w-full px-3 py-1.5 hover:bg-accent text-destructive"
                    onClick={() => { setMenuOpen(false); onDelete(page.id) }}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Children */}
      {isExpanded && children.length > 0 && (
        <div>
          {children.map((child) => (
            <SortablePageItem
              key={child.id}
              page={child}
              workspaceSlug={workspaceSlug}
              depth={depth + 1}
              onDelete={onDelete}
              onShare={onShare}
              onHistory={onHistory}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main Sidebar ──────────────────────────────────────────────────────────

export function Sidebar({
  workspaceSlug,
  workspaceName,
  onShare,
  onHistory,
  onManageMembers,
  onWorkspaceSettings,
}: SidebarProps & {
  onShare: (pageId: string) => void
  onHistory: (pageId: string) => void
}) {
  const router = useRouter()
  const { pages, setPages, addPage, removePage, updatePage } = usePageStore()
  const [loading, setLoading] = useState(true)
  const [rootOrder, setRootOrder] = useState<string[]>([])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  useEffect(() => {
    api
      .get<{ pages: PageTreeItem[] }>(`/workspaces/${workspaceSlug}/pages`)
      .then((res) => {
        setPages(res.data.pages)
        setRootOrder(
          res.data.pages
            .filter((p) => p.parentId === null)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((p) => p.id)
        )
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [workspaceSlug, setPages])

  const rootPages = rootOrder
    .map((id) => pages.find((p) => p.id === id))
    .filter((p): p is PageTreeItem => !!p)

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = rootOrder.indexOf(active.id as string)
    const newIndex = rootOrder.indexOf(over.id as string)
    const next = arrayMove(rootOrder, oldIndex, newIndex)
    setRootOrder(next)

    // Persist
    try {
      await api.patch(`/workspaces/${workspaceSlug}/pages/reorder`, { orderedIds: next })
    } catch (err) {
      console.error('Reorder failed:', err)
      setRootOrder(rootOrder) // rollback
    }
  }

  async function createRootPage(isDatabase = false) {
    try {
      const res = await api.post<{ page: PageTreeItem }>(
        `/workspaces/${workspaceSlug}/pages`,
        { parentId: null, parentType: 'workspace', title: '', isDatabase }
      )
      addPage(res.data.page)
      setRootOrder((prev) => [...prev, res.data.page.id])
      router.push(`/ws/${workspaceSlug}/page/${res.data.page.id}`)
    } catch (err) {
      console.error(err)
    }
  }

  async function handleDelete(pageId: string) {
    try {
      await api.delete(`/pages/${pageId}`)
      removePage(pageId)
      setRootOrder((prev) => prev.filter((id) => id !== pageId))
      router.push(`/ws/${workspaceSlug}`)
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <aside className="w-60 flex-shrink-0 border-r bg-muted/20 flex flex-col h-full select-none">
      <div className="px-4 py-3 border-b flex items-center justify-between">
        <span className="font-semibold text-sm truncate">{workspaceName}</span>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {onManageMembers && (
            <button
              onClick={onManageMembers}
              className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
              title="Manage members"
            >
              <Users className="h-3.5 w-3.5" />
            </button>
          )}
          {onWorkspaceSettings && (
            <button
              onClick={onWorkspaceSettings}
              className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
              title="Workspace settings"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-1">
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : rootPages.length === 0 ? (
          <p className="text-xs text-muted-foreground px-3 py-2">No pages yet</p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={rootOrder} strategy={verticalListSortingStrategy}>
              {rootPages.map((page) => (
                <SortablePageItem
                  key={page.id}
                  page={page}
                  workspaceSlug={workspaceSlug}
                  depth={0}
                  onDelete={handleDelete}
                  onShare={onShare}
                  onHistory={onHistory}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      <div className="p-3 border-t flex gap-1">
        <button
          onClick={() => createRootPage(false)}
          className="flex items-center gap-1.5 flex-1 text-sm text-muted-foreground hover:text-foreground transition-colors px-1 py-1"
        >
          <Plus className="h-3.5 w-3.5" />
          New page
        </button>
        <button
          onClick={() => createRootPage(true)}
          title="New database"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
        >
          <Database className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  )
}
