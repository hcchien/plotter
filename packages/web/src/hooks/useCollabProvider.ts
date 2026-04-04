'use client'

import { useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'
import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider'
import { useAuthStore } from '@/store/auth.store'

export type CollabStatus = 'connecting' | 'connected' | 'disconnected' | 'synced'

interface UseCollabProviderOptions {
  pageId: string
}

interface CollabProvider {
  ydoc: Y.Doc
  provider: HocuspocusProvider
  status: CollabStatus
}

const COLLAB_URL =
  process.env.NEXT_PUBLIC_COLLAB_URL ?? 'ws://localhost:1234'

// Single shared WebSocket connection across all providers (Hocuspocus multiplexes)
let sharedWebsocket: HocuspocusProviderWebsocket | null = null

function getSharedWebsocket(): HocuspocusProviderWebsocket {
  if (!sharedWebsocket) {
    sharedWebsocket = new HocuspocusProviderWebsocket({ url: COLLAB_URL })
  }
  return sharedWebsocket
}

export function useCollabProvider({ pageId }: UseCollabProviderOptions): CollabProvider | null {
  const accessToken = useAuthStore((s) => s.accessToken)
  const [status, setStatus] = useState<CollabStatus>('connecting')
  const providerRef = useRef<HocuspocusProvider | null>(null)
  const ydocRef = useRef<Y.Doc | null>(null)

  useEffect(() => {
    if (!accessToken) return

    const ydoc = new Y.Doc()
    ydocRef.current = ydoc

    const provider = new HocuspocusProvider({
      websocketProvider: getSharedWebsocket(),
      name: `page-${pageId}`,
      document: ydoc,
      token: accessToken,
      onStatus({ status: s }) {
        if (s === 'connected') setStatus('connected')
        else if (s === 'disconnected') setStatus('disconnected')
        else setStatus('connecting')
      },
      onSynced() {
        setStatus('synced')
      },
    })

    providerRef.current = provider

    return () => {
      provider.destroy()
      ydoc.destroy()
      providerRef.current = null
      ydocRef.current = null
    }
  }, [pageId, accessToken])

  if (!providerRef.current || !ydocRef.current) return null

  return {
    ydoc: ydocRef.current,
    provider: providerRef.current,
    status,
  }
}
