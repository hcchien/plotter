import { Extension } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import { createRoot } from 'react-dom/client'
import React from 'react'
import type { SuggestionKeyDownProps, SuggestionProps } from '@tiptap/suggestion'
import type { SlashCommand as SlashCommandItem, SlashCommandListRef } from './SlashCommandList'
import { SlashCommandList } from './SlashCommandList'
import { uploadImageFile } from './ImageUpload'

const COMMANDS: SlashCommandItem[] = [
  {
    title: 'Heading 1',
    description: 'Big section heading',
    icon: 'H₁',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run(),
  },
  {
    title: 'Heading 2',
    description: 'Medium section heading',
    icon: 'H₂',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run(),
  },
  {
    title: 'Heading 3',
    description: 'Small section heading',
    icon: 'H₃',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run(),
  },
  {
    title: 'Bulleted list',
    description: 'Create a simple bulleted list',
    icon: '•',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  },
  {
    title: 'Numbered list',
    description: 'Create a numbered list',
    icon: '1.',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  },
  {
    title: 'To-do list',
    description: 'Track tasks with checkboxes',
    icon: '☑',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleTaskList().run(),
  },
  {
    title: 'Toggle',
    description: 'Collapsible block of content',
    icon: '▶',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setToggle().run(),
  },
  {
    title: 'Callout',
    description: 'Highlighted info block',
    icon: '💡',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setCallout().run(),
  },
  {
    title: 'Quote',
    description: 'Capture a quote',
    icon: '"',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  },
  {
    title: 'Code block',
    description: 'Capture a code snippet',
    icon: '</>',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
  },
  {
    title: 'Divider',
    description: 'Visually divide content',
    icon: '─',
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },
  {
    title: 'Image',
    description: 'Upload or embed an image',
    icon: '🖼',
    command: ({ editor, range }) => {
      // First delete the slash command text
      editor.chain().focus().deleteRange(range).run()

      // Open file picker
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.onchange = async () => {
        const file = input.files?.[0]
        if (file) {
          const url = await uploadImageFile(file)
          if (url) {
            editor.chain().focus().setImage({ src: url }).run()
          }
        } else {
          // Fallback: ask for URL
          const url = window.prompt('Image URL')
          if (url) editor.chain().focus().setImage({ src: url }).run()
        }
      }
      input.click()
    },
  },
]

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addProseMirrorPlugins() {
    return [
      Suggestion<SlashCommandItem>({
        editor: this.editor,
        char: '/',
        items: ({ query }) =>
          COMMANDS.filter((cmd) =>
            cmd.title.toLowerCase().includes(query.toLowerCase())
          ),

        render: () => {
          let container: HTMLDivElement | null = null
          let root: ReturnType<typeof createRoot> | null = null
          let componentRef: SlashCommandListRef | null = null

          const updatePosition = (clientRect: (() => DOMRect | null) | null | undefined) => {
            if (!container || !clientRect) return
            const rect = clientRect()
            if (!rect) return
            container.style.top = `${rect.bottom + window.scrollY + 6}px`
            container.style.left = `${rect.left + window.scrollX}px`
          }

          return {
            onStart: (props: SuggestionProps<SlashCommandItem>) => {
              container = document.createElement('div')
              container.style.cssText =
                'position:absolute;z-index:9999;'
              document.body.appendChild(container)
              updatePosition(props.clientRect)

              root = createRoot(container)
              root.render(
                React.createElement(SlashCommandList, {
                  ...props,
                  ref: (r: SlashCommandListRef | null) => {
                    componentRef = r
                  },
                })
              )
            },

            onUpdate: (props: SuggestionProps<SlashCommandItem>) => {
              updatePosition(props.clientRect)
              root?.render(
                React.createElement(SlashCommandList, {
                  ...props,
                  ref: (r: SlashCommandListRef | null) => {
                    componentRef = r
                  },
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
          props.command({ editor, range })
        },
      }),
    ]
  },
})
