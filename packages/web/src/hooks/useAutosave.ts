'use client'

import { useCallback, useEffect } from 'react'
import { useDebouncedCallback } from 'use-debounce'
import { api } from '@/lib/api'

interface UseAutosaveOptions {
  workspaceSlug: string
  docId: string
  enabled?: boolean
}

export function useAutosave({ workspaceSlug, docId, enabled = true }: UseAutosaveOptions) {
  const save = useCallback(
    async (data: { title?: string; content?: unknown }) => {
      if (!enabled) return
      try {
        await api.patch(`/workspaces/${workspaceSlug}/documents/${docId}`, data)
      } catch (err) {
        console.error('Autosave failed:', err)
      }
    },
    [workspaceSlug, docId, enabled]
  )

  const debouncedSave = useDebouncedCallback(save, 2000)

  const triggerSave = useCallback(
    (data: { title?: string; content?: unknown }) => {
      debouncedSave(data)
    },
    [debouncedSave]
  )

  // Flush on unmount
  useEffect(() => {
    return () => {
      debouncedSave.flush()
    }
  }, [debouncedSave])

  return { triggerSave }
}
