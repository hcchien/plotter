export type PageParentType = 'workspace' | 'page'

export interface PageIcon {
  type: 'emoji' | 'url'
  value: string
}

export interface Page {
  id: string
  workspaceId: string
  parentId: string | null
  parentType: PageParentType
  title: string
  icon: PageIcon | null
  coverUrl: string | null
  isDatabase: boolean
  createdById: string
  lastEditedById: string | null
  isDeleted: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface PageTreeItem {
  id: string
  parentId: string | null
  title: string
  icon: PageIcon | null
  isDatabase: boolean
  sortOrder: number
  children?: PageTreeItem[]
}
