'use client'

import { cn } from '@/lib/utils'
import type { CollabStatus } from '@/hooks/useCollabProvider'

interface Props {
  status: CollabStatus
  userCount: number
}

const STATUS_LABEL: Record<CollabStatus, string> = {
  connecting: 'Connecting…',
  connected: 'Connected',
  synced: 'Live',
  disconnected: 'Offline',
}

const STATUS_DOT: Record<CollabStatus, string> = {
  connecting: 'bg-yellow-400 animate-pulse',
  connected: 'bg-green-400 animate-pulse',
  synced: 'bg-green-500',
  disconnected: 'bg-red-400',
}

export function CollabStatus({ status, userCount }: Props) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground select-none">
      <span
        className={cn('inline-block h-2 w-2 rounded-full flex-shrink-0', STATUS_DOT[status])}
      />
      <span>{STATUS_LABEL[status]}</span>
      {userCount > 1 && (
        <span className="text-muted-foreground/70">· {userCount} online</span>
      )}
    </div>
  )
}
