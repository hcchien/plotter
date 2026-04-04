'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'

const EMOJI_GROUPS: { label: string; emojis: string[] }[] = [
  {
    label: 'Smileys',
    emojis: ['😀','😄','😊','🙂','😎','🤩','🥳','😍','🤔','😅','😂','🤣','😇','🥰','🫡'],
  },
  {
    label: 'Objects',
    emojis: ['📝','📄','📃','📋','📊','📈','📉','🗒️','📌','📍','🔖','🗂️','📁','📂','🗄️'],
  },
  {
    label: 'Nature',
    emojis: ['🌱','🌿','🍀','🌸','🌺','🌻','🌙','⭐','🌈','❄️','🔥','💧','🌊','⚡','🌍'],
  },
  {
    label: 'Symbols',
    emojis: ['✅','❌','⚠️','💡','🔔','🔕','🔒','🔓','🔑','🏷️','💬','💭','📢','📣','🎯'],
  },
  {
    label: 'Activities',
    emojis: ['🚀','⚽','🎸','🎨','🎮','🏆','🎲','🎭','🎬','🎤','📸','🛠️','⚙️','🧩','🧪'],
  },
]

interface Props {
  onSelect: (emoji: string) => void
  onRemove?: () => void
  className?: string
}

export function EmojiPicker({ onSelect, onRemove, className }: Props) {
  const [search, setSearch] = useState('')

  const filtered =
    search.trim() === ''
      ? EMOJI_GROUPS
      : [
          {
            label: 'Results',
            emojis: EMOJI_GROUPS.flatMap((g) => g.emojis).filter(() => true), // simple passthrough; real search needs lib
          },
        ]

  return (
    <div className={cn('w-72 bg-popover border rounded-lg shadow-lg p-3 space-y-3', className)}>
      <input
        autoFocus
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search emoji…"
        className="w-full border rounded px-2 py-1 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
      />

      <div className="max-h-56 overflow-y-auto space-y-2">
        {filtered.map((group) => (
          <div key={group.label}>
            <p className="text-[10px] uppercase text-muted-foreground font-medium mb-1">
              {group.label}
            </p>
            <div className="grid grid-cols-8 gap-0.5">
              {group.emojis.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => onSelect(emoji)}
                  className="text-lg h-8 w-8 flex items-center justify-center rounded hover:bg-accent transition-colors"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {onRemove && (
        <button
          onClick={onRemove}
          className="w-full text-xs text-muted-foreground hover:text-foreground border rounded py-1 hover:bg-accent transition-colors"
        >
          Remove icon
        </button>
      )}
    </div>
  )
}
