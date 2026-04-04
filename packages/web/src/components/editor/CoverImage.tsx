'use client'

import { useRef } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'

interface CoverImageProps {
  coverUrl: string | null
  pageId: string
  onChange: (url: string | null) => void
}

async function uploadCover(file: File): Promise<string | null> {
  const form = new FormData()
  form.append('file', file)
  try {
    const res = await api.post<{ url: string }>('/uploads/images', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.url
  } catch {
    return null
  }
}

export function CoverImage({ coverUrl, pageId, onChange }: CoverImageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = await uploadCover(file)
    if (!url) return
    await api.patch(`/pages/${pageId}`, { coverUrl: url })
    onChange(url)
    // Reset so same file can be re-selected
    e.target.value = ''
  }

  const handleRemove = async () => {
    await api.patch(`/pages/${pageId}`, { coverUrl: null })
    onChange(null)
  }

  if (!coverUrl) return null

  return (
    <div className="group/cover relative w-full h-48 overflow-hidden bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={coverUrl}
        alt="Page cover"
        className="w-full h-full object-cover"
      />
      {/* Hover controls */}
      <div className="absolute bottom-3 right-4 flex gap-2 opacity-0 group-hover/cover:opacity-100 transition-opacity">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-background/80 backdrop-blur-sm text-xs font-medium hover:bg-background shadow text-foreground"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          Change cover
        </button>
        <button
          onClick={handleRemove}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-background/80 backdrop-blur-sm text-xs font-medium hover:bg-background shadow text-foreground"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  )
}

// Shown in the page title area when no cover exists (ghost button)
export function AddCoverButton({ pageId, onChange }: { pageId: string; onChange: (url: string) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = await uploadCover(file)
    if (!url) return
    await api.patch(`/pages/${pageId}`, { coverUrl: url })
    onChange(url)
    e.target.value = ''
  }

  return (
    <>
      <button
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ImagePlus className="h-3.5 w-3.5" />
        Add cover
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </>
  )
}
