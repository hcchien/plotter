'use client'

import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { ChevronRight } from 'lucide-react'

// ── ToggleSummary ────────────────────────────────────────────────────────────
// The always-visible title row of a toggle block.
function ToggleSummaryView() {
  return (
    <NodeViewWrapper as="div" data-type="toggle-summary" className="flex-1 min-w-0">
      <NodeViewContent className="focus:outline-none" />
    </NodeViewWrapper>
  )
}

export const ToggleSummary = Node.create({
  name: 'toggleSummary',
  content: 'inline*',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-type="toggle-summary"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toggle-summary' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ToggleSummaryView)
  },
})

// ── ToggleContent ─────────────────────────────────────────────────────────────
// The collapsible body of a toggle block. Hidden via CSS when parent is closed.
function ToggleContentView() {
  return (
    <NodeViewWrapper as="div" data-type="toggle-content" className="pl-5">
      <NodeViewContent className="focus:outline-none" />
    </NodeViewWrapper>
  )
}

export const ToggleContent = Node.create({
  name: 'toggleContent',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-type="toggle-content"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toggle-content' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ToggleContentView)
  },
})

// ── Toggle (container) ────────────────────────────────────────────────────────
function ToggleView({ node, updateAttributes }: NodeViewProps) {
  const open = node.attrs.open as boolean

  return (
    <NodeViewWrapper>
      <div data-type="toggle" data-open={String(open)} className="my-1">
        <div className="flex items-start gap-1 group/toggle">
          <button
            contentEditable={false}
            onClick={() => updateAttributes({ open: !open })}
            className="mt-0.5 p-0.5 rounded hover:bg-accent transition-colors select-none flex-shrink-0"
            aria-label={open ? 'Collapse' : 'Expand'}
          >
            <ChevronRight
              className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 ${
                open ? 'rotate-90' : ''
              }`}
            />
          </button>
          {/* NodeViewContent renders toggleSummary + toggleContent as siblings */}
          <NodeViewContent className="flex-1 min-w-0" />
        </div>
      </div>
    </NodeViewWrapper>
  )
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    toggle: {
      setToggle: () => ReturnType
    }
  }
}

export const Toggle = Node.create({
  name: 'toggle',
  group: 'block',
  content: 'toggleSummary toggleContent',

  addAttributes() {
    return {
      open: { default: true },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="toggle"]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'toggle',
        'data-open': String(node.attrs.open),
      }),
      0,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ToggleView)
  },

  addCommands() {
    return {
      setToggle:
        () =>
        ({ commands, state }) => {
          const { selection } = state
          return commands.insertContentAt(selection.$anchor.pos, {
            type: this.name,
            attrs: { open: true },
            content: [
              {
                type: 'toggleSummary',
                content: [{ type: 'text', text: '' }],
              },
              {
                type: 'toggleContent',
                content: [{ type: 'paragraph' }],
              },
            ],
          })
        },
    }
  },
})
