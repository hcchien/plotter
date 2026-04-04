import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { api } from '@/lib/api'

async function uploadImageFile(file: File): Promise<string | null> {
  const form = new FormData()
  form.append('file', file)
  try {
    const res = await api.post<{ url: string }>('/uploads/images', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
    return `${base}${res.data.url}`
  } catch {
    return null
  }
}

// Handles paste and drag-drop of image files into the editor
export const ImageUploadHandler = Extension.create({
  name: 'imageUploadHandler',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            const items = Array.from(event.clipboardData?.items ?? [])
            const imageItem = items.find((item) => item.type.startsWith('image/'))
            if (!imageItem) return false

            const file = imageItem.getAsFile()
            if (!file) return false

            event.preventDefault()
            uploadImageFile(file).then((url) => {
              if (url) {
                this.editor.chain().focus().setImage({ src: url }).run()
              }
            })
            return true
          },

          handleDrop: (_view, event) => {
            const files = Array.from(event.dataTransfer?.files ?? [])
            const imageFiles = files.filter((f) => f.type.startsWith('image/'))
            if (imageFiles.length === 0) return false

            event.preventDefault()
            imageFiles.forEach((file) => {
              uploadImageFile(file).then((url) => {
                if (url) {
                  this.editor.chain().focus().setImage({ src: url }).run()
                }
              })
            })
            return true
          },
        },
      }),
    ]
  },
})

// Upload helper exported for slash command use
export { uploadImageFile }
