export type PropertyType =
  | 'title'
  | 'text'
  | 'number'
  | 'select'
  | 'multi_select'
  | 'date'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone'
  | 'relation'
  | 'rollup'
  | 'formula'
  | 'created_at'
  | 'last_edited_at'
  | 'created_by'
  | 'last_edited_by'

export interface SelectOption {
  id: string
  name: string
  color: string
}

export interface PropertySchema {
  id: string
  name: string
  type: PropertyType
  // select / multi_select
  options?: SelectOption[]
  // number
  format?: 'number' | 'percent' | 'dollar' | 'euro'
  // relation
  relationDatabaseId?: string
}

export type DatabaseSchema = Record<string, PropertySchema>

export type DatabaseViewType = 'table' | 'board' | 'gallery' | 'calendar' | 'list' | 'timeline'

export interface FilterCondition {
  propertyId: string
  operator: string
  value: unknown
}

export interface SortCondition {
  propertyId: string
  direction: 'asc' | 'desc'
}

export interface DatabaseView {
  id: string
  databaseId: string
  name: string
  type: DatabaseViewType
  filters: FilterCondition[]
  sorts: SortCondition[]
  groupBy: string | null
  propertiesVisibility: Record<string, boolean>
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface Database {
  id: string
  pageId: string
  workspaceId: string
  title: string
  schema: DatabaseSchema
  views: DatabaseView[]
  createdAt: string
  updatedAt: string
}

export type PropertyValue =
  | { type: 'title'; value: string }
  | { type: 'text'; value: string }
  | { type: 'number'; value: number | null }
  | { type: 'select'; value: string | null }
  | { type: 'multi_select'; value: string[] }
  | { type: 'date'; value: string | null }
  | { type: 'checkbox'; value: boolean }
  | { type: 'url'; value: string | null }
  | { type: 'email'; value: string | null }
  | { type: 'phone'; value: string | null }

export type RowProperties = Record<string, PropertyValue>

export interface DatabaseRow {
  id: string
  databaseId: string
  pageId: string
  properties: RowProperties
  sortOrder: number
  createdAt: string
  updatedAt: string
}
