export interface Workspace {
  id: string
  name: string
  slug: string
  description: string | null
  logoUrl: string | null
  ownerId: string
  createdAt: string
  updatedAt: string
}

export type WorkspaceMemberRole = 'owner' | 'admin' | 'editor' | 'viewer'

export interface WorkspaceMember {
  id: string
  workspaceId: string
  userId: string
  role: WorkspaceMemberRole
  invitedAt: string
  joinedAt: string | null
}
