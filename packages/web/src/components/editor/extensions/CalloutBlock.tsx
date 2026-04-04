'use client'

import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'

function CalloutView({ node, updateAttributes }: NodeViewProps) {
  const emoji = node.attrs.emoji as string

  const cycleEmoji = () => {
    const options = ['💡', '⚠️', '📌', '✅', '❗', '💬', '🔍', '📝']
    const idx = options.indexOf(emoji)
    updateAttributes({ emoji: options[(idx + 1) % options.length] })
  }

  return (
    <NodeViewWrapper>
      <div className="flex gap-3 items-start bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md px-4 py-3 my-1">
        <button
          contentEditable={false}
          onClick={cycleEmoji}
          title="Click to change icon"
          className="text-xl leading-relaxed mt-0.5 hover:opacity-70 transition-opacity select-none flex-shrink-0"
        >
          {emoji}
        </button>
        <div className="flex-1 min-w-0">
          <NodeViewContent className="focus:outline-none" />
        </div>
      </div>
    </NodeViewWrapper>
  )
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      setCallout: () => ReturnType
    }
  }
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'inline*',

  addAttributes() {
    return {
      emoji: { default: '💡' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'callout', 'data-emoji': node.attrs.emoji }),
      0,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView)
  },

  addCommands() {
    return {
      setCallout:
        () =>
        ({ commands }) =>
          commands.setNode(this.name),
    }
  },
})
