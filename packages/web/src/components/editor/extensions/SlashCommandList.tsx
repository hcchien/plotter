'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from 'react'
import type { SuggestionProps } from '@tiptap/suggestion'
import type { Editor } from '@tiptap/core'

export interface SlashCommand {
  title: string
  description: string
  icon: string
  command: (args: { editor: Editor; range: { from: number; to: number } }) => void
}

export interface SlashCommandListRef {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean
}

export const SlashCommandList = forwardRef<
  SlashCommandListRef,
  SuggestionProps<SlashCommand>
>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0)

  const { items, command } = props

  useEffect(() => {
    setSelectedIndex(0)
  }, [items])

  const selectItem = (index: number) => {
    const item = items[index]
    if (item) command(item)
  }

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        setSelectedIndex((i) => (i - 1 + items.length) % items.length)
        return true
      }
      if (event.key === 'ArrowDown') {
        setSelectedIndex((i) => (i + 1) % items.length)
        return true
      }
      if (event.key === 'Enter') {
        selectItem(selectedIndex)
        return true
      }
      return false
    },
  }))

  if (items.length === 0) return null

  return (
    <div className="bg-popover border rounded-lg shadow-lg overflow-hidden w-72 max-h-80 overflow-y-auto py-1">
      {items.map((item, index) => (
        <button
          key={item.title}
          className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm transition-colors ${
            index === selectedIndex
              ? 'bg-accent text-accent-foreground'
              : 'hover:bg-accent/50'
          }`}
          onClick={() => selectItem(index)}
          onMouseEnter={() => setSelectedIndex(index)}
        >
          <span className="text-xl w-7 text-center flex-shrink-0">{item.icon}</span>
          <div>
            <div className="font-medium leading-tight">{item.title}</div>
            <div className="text-xs text-muted-foreground leading-tight">{item.description}</div>
          </div>
        </button>
      ))}
    </div>
  )
})

SlashCommandList.displayName = 'SlashCommandList'
