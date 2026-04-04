import { z } from 'zod'

const richTextSchema = z.object({
  text: z.string(),
  annotations: z
    .object({
      bold: z.boolean().optional(),
      italic: z.boolean().optional(),
      strikethrough: z.boolean().optional(),
      underline: z.boolean().optional(),
      code: z.boolean().optional(),
      color: z.string().optional(),
    })
    .optional(),
  href: z.string().optional(),
})

const blockTypeSchema = z.enum([
  'paragraph',
  'heading_1',
  'heading_2',
  'heading_3',
  'bulleted_list_item',
  'numbered_list_item',
  'to_do',
  'toggle',
  'code',
  'quote',
  'callout',
  'divider',
  'image',
  'child_page',
  'child_database',
  'column_list',
  'column',
])

export const createBlockSchema = z.object({
  type: blockTypeSchema,
  content: z.array(richTextSchema).default([]),
  properties: z.record(z.unknown()).default({}),
  parentId: z.string().uuid().nullable().default(null),
  afterBlockId: z.string().uuid().nullable().default(null),
})

export const updateBlockSchema = z.object({
  content: z.array(richTextSchema).optional(),
  properties: z.record(z.unknown()).optional(),
})

export type CreateBlockInput = z.infer<typeof createBlockSchema>
export type UpdateBlockInput = z.infer<typeof updateBlockSchema>
