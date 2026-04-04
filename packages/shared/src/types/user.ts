export interface User {
  id: string
  email: string
  displayName: string
  avatarUrl: string | null
  emailVerified: boolean
  createdAt: string
  updatedAt: string
}

export interface AuthUser {
  id: string
  email: string
  displayName: string
  avatarUrl: string | null
}
