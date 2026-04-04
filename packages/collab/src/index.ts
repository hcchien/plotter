import { Server } from '@hocuspocus/server'
import { Database } from '@hocuspocus/extension-database'
import { Logger } from '@hocuspocus/extension-logger'
import jwt from 'jsonwebtoken'
import { eq, and } from 'drizzle-orm'
import { config } from './config'
import { db, pages, workspaceMembers, pagePermissions } from './db'

// Assign a stable colour to each user based on their userId
function userColor(userId: string): string {
  const COLORS = [
    '#3B82F6', '#10B981', '#F59E0B', '#EF4444',
    '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16',
  ]
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return COLORS[Math.abs(hash) % COLORS.length]
}

type CollabUser = { id: string; email: string; color: string }

const server = Server.configure({
  port: config.port,

  // ── Authentication ────────────────────────────────────────────────────────
  async onAuthenticate({ token }) {
    if (!token) {
      throw new Error('Missing authentication token')
    }

    let payload: { userId: string; email: string }
    try {
      payload = jwt.verify(token, config.jwtAccessSecret) as typeof payload
    } catch {
      throw new Error('Invalid or expired token')
    }

    // Return user data — available as context in subsequent hooks
    return {
      id: payload.userId,
      email: payload.email,
      color: userColor(payload.userId),
    }
  },

  // ── Authorisation: M3 page-level ACL ─────────────────────────────────────
  async onLoadDocument({ documentName, context }) {
    if (!documentName.startsWith('page-')) {
      throw new Error('Invalid document name')
    }

    const pageId = documentName.replace('page-', '')
    const user = context as CollabUser

    // Load page to get workspaceId
    const [page] = await db
      .select({ workspaceId: pages.workspaceId })
      .from(pages)
      .where(eq(pages.id, pageId))
      .limit(1)

    if (!page) {
      throw new Error('Page not found')
    }

    // Fast path: workspace membership grants access to all pages in the workspace
    const [member] = await db
      .select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, page.workspaceId),
          eq(workspaceMembers.userId, user.id)
        )
      )
      .limit(1)

    if (member) return // ✅ workspace member — access granted

    // Slow path: check page-level permission (invited collaborator)
    const [perm] = await db
      .select({ id: pagePermissions.id })
      .from(pagePermissions)
      .where(
        and(
          eq(pagePermissions.pageId, pageId),
          eq(pagePermissions.userId, user.id)
        )
      )
      .limit(1)

    if (!perm) {
      throw new Error('Access denied')
    }
    // ✅ explicit page permission — access granted
  },

  extensions: [
    new Logger(),

    // ── PostgreSQL persistence ───────────────────────────────────────────────
    new Database({
      fetch: async ({ documentName }) => {
        const pageId = documentName.replace('page-', '')
        const [page] = await db
          .select({ ydocState: pages.ydocState })
          .from(pages)
          .where(eq(pages.id, pageId))
          .limit(1)

        return page?.ydocState ?? null
      },

      store: async ({ documentName, state }) => {
        const pageId = documentName.replace('page-', '')
        await db
          .update(pages)
          .set({ ydocState: state, updatedAt: new Date() })
          .where(eq(pages.id, pageId))
      },
    }),
  ],
})

server.listen().then(() => {
  console.log(`Hocuspocus collaboration server running on ws://localhost:${config.port}`)
})
