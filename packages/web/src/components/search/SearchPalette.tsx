'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Search, FileText, Database, X } from 'lucide-react'
import { api } from '@/lib/api'
import type { PageIcon } from '@plotter/shared'
import { useDebouncedCallback } from 'use-debounce'

interface SearchResult {
  id: string
  workspaceId: string
  parentId: string | null
  title: string
  icon: PageIcon | null
  isDatabase: boolean
  updatedAt: string
  workspaceName: string
  workspaceSlug: string
}

interface Props {
  onClose: () => void
}

export function SearchPalette({ onClose }: Props) {
  const router = useRouter()
  const params = useParams()
  const workspaceSlug = params?.workspaceSlug as string | undefined

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const search = useDebouncedCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([])
      return
    }
    setLoading(true)
    try {
      const params = new URLSearchParams({ q })
      if (workspaceSlug) params.set('workspaceSlug', workspaceSlug)
      const res = await api.get<{ results: SearchResult[] }>(`/search?${params}`)
      setResults(res.data.results)
      setSelected(0)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, 300)

  const navigate = (result: SearchResult) => {
    router.push(`/ws/${result.workspaceSlug}/page/${result.id}`)
    onClose()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && results[selected]) {
      navigate(results[selected])
    }
  }

  // Scroll selected item into view
  useEffect(() => {
    const item = listRef.current?.children[selected] as HTMLElement | undefined
    item?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] bg-black/40">
      {/* Backdrop */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Palette */}
      <div className="relative bg-background rounded-xl shadow-2xl w-full max-w-xl mx-4 overflow-hidden border">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b">
          <Search className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search pages…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              search(e.target.value)
            }}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
          />
          {loading && (
            <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin flex-shrink-0" />
          )}
          <button
            onClick={onClose}
            className="p-0.5 rounded hover:bg-accent text-muted-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Results */}
        {results.length > 0 && (
          <ul ref={listRef} className="max-h-80 overflow-y-auto py-1">
            {results.map((result, i) => (
              <li key={result.id}>
                <button
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    i === selected ? 'bg-accent' : 'hover:bg-accent/50'
                  }`}
                  onClick={() => navigate(result)}
                  onMouseEnter={() => setSelected(i)}
                >
                  {/* Icon */}
                  <span className="flex-shrink-0 w-5 text-center">
                    {result.icon?.type === 'emoji' ? (
                      <span>{result.icon.value}</span>
                    ) : result.isDatabase ? (
                      <Database className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    )}
                  </span>

                  {/* Title */}
                  <span className="flex-1 min-w-0 text-sm truncate">
                    {result.title || 'Untitled'}
                  </span>

                  {/* Workspace badge */}
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {result.workspaceName}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!loading && query.trim() && results.length === 0 && (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            No pages found for &ldquo;{query}&rdquo;
          </div>
        )}

        {/* Hint */}
        <div className="px-4 py-2 border-t flex items-center gap-3 text-xs text-muted-foreground">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  )
}
