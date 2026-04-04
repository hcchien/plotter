import type { FastifyInstance } from 'fastify'
import { eq, and } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { comments, pages, workspaceMembers, users } from '../../db/schema'

const createCommentSchema = z.object({
  content: z.string().min(1).max(5000),
  parentId: z.string().uuid().optional(),
})

const updateCommentSchema = z.object({
  content: z.string().min(1).max(5000).optional(),
  resolved: z.boolean().optional(),
})

async function assertPageAccess(pageId: string, userId: string): Promise<boolean> {
  const [page] = await db
    .select({ workspaceId: pages.workspaceId })
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
    .limit(1)

  if (!page) return false

  const [member] = await db
    .select({ id: workspaceMembers.id })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, page.workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )
    .limit(1)

  return !!member
}

// Shape of a comment in API responses (with author info)
interface CommentWithAuthor {
  id: string
  pageId: string
  userId: string
  content: string
  parentId: string | null
  resolvedAt: Date | null
  createdAt: Date
  updatedAt: Date
  author: {
    id: string
    displayName: string
    avatarUrl: string | null
  }
  replies: CommentWithAuthor[]
}

export async function commentRoutes(app: FastifyInstance) {
  // ── GET /pages/:pageId/comments ──────────────────────────────────────────
  app.get(
    '/pages/:pageId/comments',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      if (!(await assertPageAccess(pageId, request.userId))) {
        return reply.status(403).send({ error: 'Access denied' })
      }

      // Fetch all comments for this page (top-level + replies)
      const rows = await db
        .select({
          id: comments.id,
          pageId: comments.pageId,
          userId: comments.userId,
          content: comments.content,
          parentId: comments.parentId,
          resolvedAt: comments.resolvedAt,
          createdAt: comments.createdAt,
          updatedAt: comments.updatedAt,
          authorId: users.id,
          authorDisplayName: users.displayName,
          authorAvatarUrl: users.avatarUrl,
        })
        .from(comments)
        .innerJoin(users, eq(comments.userId, users.id))
        .where(eq(comments.pageId, pageId))
        .orderBy(comments.createdAt)

      // Build threaded structure
      const byId = new Map<string, CommentWithAuthor>()
      const topLevel: CommentWithAuthor[] = []

      for (const row of rows) {
        const c: CommentWithAuthor = {
          id: row.id,
          pageId: row.pageId,
          userId: row.userId,
          content: row.content,
          parentId: row.parentId,
          resolvedAt: row.resolvedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          author: {
            id: row.authorId,
            displayName: row.authorDisplayName,
            avatarUrl: row.authorAvatarUrl,
          },
          replies: [],
        }
        byId.set(c.id, c)
        if (!c.parentId) topLevel.push(c)
      }

      for (const row of rows) {
        if (row.parentId) {
          const parent = byId.get(row.parentId)
          const child = byId.get(row.id)
          if (parent && child) parent.replies.push(child)
        }
      }

      return reply.send({ comments: topLevel })
    }
  )

  // ── POST /pages/:pageId/comments ─────────────────────────────────────────
  app.post(
    '/pages/:pageId/comments',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const body = createCommentSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      if (!(await assertPageAccess(pageId, request.userId))) {
        return reply.status(403).send({ error: 'Access denied' })
      }

      // If replying, ensure parent exists on same page
      if (body.data.parentId) {
        const [parent] = await db
          .select({ id: comments.id })
          .from(comments)
          .where(and(eq(comments.id, body.data.parentId), eq(comments.pageId, pageId)))
          .limit(1)
        if (!parent) return reply.status(404).send({ error: 'Parent comment not found' })
      }

      const [comment] = await db
        .insert(comments)
        .values({
          pageId,
          userId: request.userId,
          content: body.data.content,
          parentId: body.data.parentId ?? null,
        })
        .returning()

      const [author] = await db
        .select({ id: users.id, displayName: users.displayName, avatarUrl: users.avatarUrl })
        .from(users)
        .where(eq(users.id, request.userId))
        .limit(1)

      return reply.status(201).send({ comment: { ...comment, author, replies: [] } })
    }
  )

  // ── PATCH /comments/:commentId ───────────────────────────────────────────
  app.patch(
    '/comments/:commentId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { commentId } = request.params as { commentId: string }

      const body = updateCommentSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [existing] = await db
        .select({ userId: comments.userId, pageId: comments.pageId })
        .from(comments)
        .where(eq(comments.id, commentId))
        .limit(1)

      if (!existing) return reply.status(404).send({ error: 'Comment not found' })

      // Only the author can edit content; anyone with page access can resolve
      const hasAccess = await assertPageAccess(existing.pageId, request.userId)
      if (!hasAccess) return reply.status(403).send({ error: 'Access denied' })
      if (body.data.content !== undefined && existing.userId !== request.userId) {
        return reply.status(403).send({ error: 'Only the author can edit a comment' })
      }

      const updates: Record<string, unknown> = { updatedAt: new Date() }
      if (body.data.content !== undefined) updates.content = body.data.content
      if (body.data.resolved === true) updates.resolvedAt = new Date()
      if (body.data.resolved === false) updates.resolvedAt = null

      const [updated] = await db
        .update(comments)
        .set(updates)
        .where(eq(comments.id, commentId))
        .returning()

      return reply.send({ comment: updated })
    }
  )

  // ── DELETE /comments/:commentId ──────────────────────────────────────────
  app.delete(
    '/comments/:commentId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { commentId } = request.params as { commentId: string }

      const [existing] = await db
        .select({ userId: comments.userId, pageId: comments.pageId })
        .from(comments)
        .where(eq(comments.id, commentId))
        .limit(1)

      if (!existing) return reply.status(404).send({ error: 'Comment not found' })
      if (existing.userId !== request.userId) {
        return reply.status(403).send({ error: 'Only the author can delete a comment' })
      }

      await db.delete(comments).where(eq(comments.id, commentId))
      return reply.status(204).send()
    }
  )
}
