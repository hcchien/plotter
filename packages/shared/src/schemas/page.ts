import { z } from 'zod'

export const createPageSchema = z.object({
  parentId: z.string().uuid().nullable().default(null),
  parentType: z.enum(['workspace', 'page']).default('workspace'),
  title: z.string().max(500).default(''),
  isDatabase: z.boolean().default(false),
})

export const updatePageSchema = z.object({
  title: z.string().max(500).optional(),
  icon: z
    .object({ type: z.enum(['emoji', 'url']), value: z.string() })
    .nullable()
    .optional(),
  coverUrl: z.string().url().nullable().optional(),
})

export type CreatePageInput = z.infer<typeof createPageSchema>
export type UpdatePageInput = z.infer<typeof updatePageSchema>
