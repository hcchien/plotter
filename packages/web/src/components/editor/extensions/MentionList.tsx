import React, { forwardRef, useImperativeHandle, useState } from 'react'
import type { SuggestionKeyDownProps, SuggestionProps } from '@tiptap/suggestion'
import type { PageTreeItem } from '@plotter/shared'

export interface MentionListRef {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean
}

type Props = SuggestionProps<PageTreeItem>

export const MentionList = forwardRef<MentionListRef, Props>((props, ref) => {
  const [selected, setSelected] = useState(0)
  const items = props.items

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        setSelected((s) => (s - 1 + items.length) % items.length)
        return true
      }
      if (event.key === 'ArrowDown') {
        setSelected((s) => (s + 1) % items.length)
        return true
      }
      if (event.key === 'Enter') {
        const item = items[selected]
        if (item) props.command(item)
        return true
      }
      return false
    },
  }))

  if (!items.length) return null

  return (
    <div className="bg-background border rounded-lg shadow-lg py-1 w-64 max-h-60 overflow-y-auto text-sm">
      {items.map((item, i) => (
        <button
          key={item.id}
          className={`flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-accent transition-colors ${
            i === selected ? 'bg-accent' : ''
          }`}
          onClick={() => props.command(item)}
        >
          {item.icon?.type === 'emoji' ? (
            <span className="text-base leading-none">{item.icon.value}</span>
          ) : (
            <span className="text-muted-foreground text-xs">📄</span>
          )}
          <span className="truncate">{item.title || 'Untitled'}</span>
        </button>
      ))}
    </div>
  )
})

MentionList.displayName = 'MentionList'
