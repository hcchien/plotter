export type BlockType =
  | 'paragraph'
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'bulleted_list_item'
  | 'numbered_list_item'
  | 'to_do'
  | 'toggle'
  | 'code'
  | 'quote'
  | 'callout'
  | 'divider'
  | 'image'
  | 'child_page'
  | 'child_database'
  | 'column_list'
  | 'column'

export interface RichTextAnnotations {
  bold?: boolean
  italic?: boolean
  strikethrough?: boolean
  underline?: boolean
  code?: boolean
  color?: string
}

export interface RichText {
  text: string
  annotations?: RichTextAnnotations
  href?: string
}

export interface BlockProperties {
  // to_do
  checked?: boolean
  // code
  language?: string
  // callout
  icon?: { type: 'emoji' | 'url'; value: string }
  // heading
  is_toggleable?: boolean
  // general
  color?: string
}

export interface Block {
  id: string
  pageId: string
  parentId: string | null  // non-null for nested blocks (toggle children, columns)
  type: BlockType
  content: RichText[]      // rich text content
  properties: BlockProperties
  sortOrder: number
  createdAt: string
  updatedAt: string
  children?: Block[]       // populated on fetch when needed
}
