import { create } from 'zustand'
import type { PageTreeItem } from '@plotter/shared'

interface PageState {
  pages: PageTreeItem[]
  expandedIds: Set<string>
  setPages: (pages: PageTreeItem[]) => void
  addPage: (page: PageTreeItem) => void
  removePage: (id: string) => void
  updatePage: (id: string, partial: Partial<PageTreeItem>) => void
  toggleExpanded: (id: string) => void
  setExpanded: (id: string, value: boolean) => void
}

export const usePageStore = create<PageState>((set) => ({
  pages: [],
  expandedIds: new Set(),
  setPages: (pages) => set({ pages }),
  addPage: (page) => set((s) => ({ pages: [...s.pages, page] })),
  removePage: (id) => set((s) => ({ pages: s.pages.filter((p) => p.id !== id) })),
  updatePage: (id, partial) =>
    set((s) => ({
      pages: s.pages.map((p) => (p.id === id ? { ...p, ...partial } : p)),
    })),
  toggleExpanded: (id) =>
    set((s) => {
      const next = new Set(s.expandedIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { expandedIds: next }
    }),
  setExpanded: (id, value) =>
    set((s) => {
      const next = new Set(s.expandedIds)
      if (value) next.add(id)
      else next.delete(id)
      return { expandedIds: next }
    }),
}))
