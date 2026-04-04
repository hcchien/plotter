import { Node, mergeAttributes } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import { createRoot } from 'react-dom/client'
import React from 'react'
import type { SuggestionKeyDownProps, SuggestionProps } from '@tiptap/suggestion'
import type { PageTreeItem } from '@plotter/shared'
import { MentionList, type MentionListRef } from './MentionList'
import { usePageStore } from '@/store/page.store'

// ── PageMention node ──────────────────────────────────────────────────────────

export const PageMention = Node.create({
  name: 'pageMention',
  group: 'inline',
  inline: true,
  selectable: false,
  atom: true,

  addAttributes() {
    return {
      pageId: { default: null },
      label: { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-type="page-mention"]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'page-mention',
        'data-page-id': node.attrs.pageId,
        class: 'page-mention',
      }),
      `@${node.attrs.label}`,
    ]
  },

  addProseMirrorPlugins() {
    return [
      Suggestion<PageTreeItem>({
        editor: this.editor,
        char: '@',
        items: ({ query }) => {
          const pages = usePageStore.getState().pages
          const q = query.toLowerCase()
          return pages
            .filter((p) => !p.isDatabase && (p.title || 'Untitled').toLowerCase().includes(q))
            .slice(0, 10)
        },

        render: () => {
          let container: HTMLDivElement | null = null
          let root: ReturnType<typeof createRoot> | null = null
          let componentRef: MentionListRef | null = null

          const updatePosition = (clientRect: (() => DOMRect | null) | null | undefined) => {
            if (!container || !clientRect) return
            const rect = clientRect()
            if (!rect) return
            container.style.top = `${rect.bottom + window.scrollY + 6}px`
            container.style.left = `${rect.left + window.scrollX}px`
          }

          return {
            onStart: (props: SuggestionProps<PageTreeItem>) => {
              container = document.createElement('div')
              container.style.cssText = 'position:absolute;z-index:9999;'
              document.body.appendChild(container)
              updatePosition(props.clientRect)
              root = createRoot(container)
              root.render(
                React.createElement(MentionList, {
                  ...props,
                  ref: (r: MentionListRef | null) => { componentRef = r },
                })
              )
            },

            onUpdate: (props: SuggestionProps<PageTreeItem>) => {
              updatePosition(props.clientRect)
              root?.render(
                React.createElement(MentionList, {
                  ...props,
                  ref: (r: MentionListRef | null) => { componentRef = r },
                })
              )
            },

            onKeyDown: (props: SuggestionKeyDownProps) => {
              return componentRef?.onKeyDown(props) ?? false
            },

            onExit: () => {
              setTimeout(() => {
                root?.unmount()
                container?.remove()
                container = null
                root = null
                componentRef = null
              }, 0)
            },
          }
        },

        command: ({ editor, range, props }) => {
          editor
            .chain()
            .focus()
            .deleteRange(range)
            .insertContent({
              type: 'pageMention',
              attrs: {
                pageId: props.id,
                label: props.title || 'Untitled',
              },
            })
            .insertContent(' ')
            .run()
        },
      }),
    ]
  },
})
