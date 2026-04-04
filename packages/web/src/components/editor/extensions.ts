import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Image from '@tiptap/extension-image'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import type * as Y from 'yjs'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import { Callout } from './extensions/CalloutBlock'
import { Toggle, ToggleSummary, ToggleContent } from './extensions/ToggleBlock'
import { SlashCommand } from './extensions/SlashCommand'
import { ImageUploadHandler } from './extensions/ImageUpload'
import { PageMention } from './extensions/MentionExtension'

interface CollaborationUser {
  name: string
  color: string
}

export function buildExtensions(
  ydoc: Y.Doc,
  provider: HocuspocusProvider,
  user: CollaborationUser
) {
  return [
    // StarterKit without history — Y.js handles undo/redo
    StarterKit.configure({
      history: false,
      heading: { levels: [1, 2, 3] },
      codeBlock: { languageClassPrefix: 'language-' },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    // M3 block types
    Callout,
    ToggleSummary,
    ToggleContent,
    Toggle,
    // Image with URL source + upload handler
    Image.configure({ inline: false, allowBase64: false }),
    ImageUploadHandler,
    // Slash command menu
    SlashCommand,
    // @mention pages
    PageMention,
    Placeholder.configure({
      placeholder: ({ node }) => {
        if (node.type.name === 'heading') return 'Heading'
        if (node.type.name === 'toggleSummary') return 'Toggle title'
        return "Type '/' for commands..."
      },
      includeChildren: true,
    }),
    CharacterCount,
    // Y.js collaboration — syncs the 'content' fragment of the ydoc
    Collaboration.configure({ document: ydoc }),
    // Show remote cursors with user name + colour
    CollaborationCursor.configure({ provider, user }),
  ]
}
