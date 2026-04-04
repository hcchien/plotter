import type { FastifyInstance } from 'fastify'
import { eq, and, isNull } from 'drizzle-orm'
import { db } from '../../db'
import { pages, workspaces, workspaceMembers } from '../../db/schema'
import { createPageSchema, updatePageSchema } from '@plotter/shared'

async function assertWorkspaceAccess(
  slug: string,
  userId: string
): Promise<string | null> {
  const [row] = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .innerJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.workspaceId, workspaces.id),
        eq(workspaceMembers.userId, userId)
      )
    )
    .where(eq(workspaces.slug, slug))
    .limit(1)
  return row?.id ?? null
}

export async function pageRoutes(app: FastifyInstance) {
  // List root pages in workspace (flat list for sidebar)
  app.get(
    '/workspaces/:slug/pages',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug } = request.params as { slug: string }
      const workspaceId = await assertWorkspaceAccess(slug, request.userId)
      if (!workspaceId) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }

      const rootPages = await db
        .select({
          id: pages.id,
          parentId: pages.parentId,
          title: pages.title,
          icon: pages.icon,
          isDatabase: pages.isDatabase,
          sortOrder: pages.sortOrder,
          createdAt: pages.createdAt,
          updatedAt: pages.updatedAt,
        })
        .from(pages)
        .where(
          and(
            eq(pages.workspaceId, workspaceId),
            eq(pages.isDeleted, false)
          )
        )
        .orderBy(pages.sortOrder, pages.createdAt)

      return reply.send({ pages: rootPages })
    }
  )

  // Get children of a page
  app.get(
    '/pages/:pageId/children',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const children = await db
        .select({
          id: pages.id,
          parentId: pages.parentId,
          title: pages.title,
          icon: pages.icon,
          isDatabase: pages.isDatabase,
          sortOrder: pages.sortOrder,
          createdAt: pages.createdAt,
          updatedAt: pages.updatedAt,
        })
        .from(pages)
        .where(and(eq(pages.parentId, pageId), eq(pages.isDeleted, false)))
        .orderBy(pages.sortOrder, pages.createdAt)

      return reply.send({ pages: children })
    }
  )

  // Create page
  app.post(
    '/workspaces/:slug/pages',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug } = request.params as { slug: string }
      const workspaceId = await assertWorkspaceAccess(slug, request.userId)
      if (!workspaceId) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }

      const body = createPageSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [page] = await db
        .insert(pages)
        .values({
          workspaceId,
          parentId: body.data.parentId,
          parentType: body.data.parentType,
          title: body.data.title,
          isDatabase: body.data.isDatabase,
          createdById: request.userId,
          lastEditedById: request.userId,
        })
        .returning()

      return reply.status(201).send({ page })
    }
  )

  // Get page by id
  app.get('/pages/:pageId', { preHandler: app.authenticate }, async (request, reply) => {
    const { pageId } = request.params as { pageId: string }

    const [page] = await db
      .select()
      .from(pages)
      .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
      .limit(1)

    if (!page) {
      return reply.status(404).send({ error: 'Page not found' })
    }

    return reply.send({ page })
  })

  // Update page (title, icon, cover)
  app.patch('/pages/:pageId', { preHandler: app.authenticate }, async (request, reply) => {
    const { pageId } = request.params as { pageId: string }

    const body = updatePageSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
    }

    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
      lastEditedById: request.userId,
    }
    if (body.data.title !== undefined) updateData.title = body.data.title
    if (body.data.icon !== undefined) updateData.icon = body.data.icon
    if (body.data.coverUrl !== undefined) updateData.coverUrl = body.data.coverUrl

    const [updated] = await db
      .update(pages)
      .set(updateData)
      .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
      .returning()

    if (!updated) {
      return reply.status(404).send({ error: 'Page not found' })
    }

    return reply.send({ page: updated })
  })

  // Soft delete page
  app.delete('/pages/:pageId', { preHandler: app.authenticate }, async (request, reply) => {
    const { pageId } = request.params as { pageId: string }

    const [deleted] = await db
      .update(pages)
      .set({ isDeleted: true, updatedAt: new Date() })
      .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
      .returning({ id: pages.id })

    if (!deleted) {
      return reply.status(404).send({ error: 'Page not found' })
    }

    return reply.status(204).send()
  })

  // Bulk-update sortOrder for sibling pages (drag-and-drop reorder)
  app.patch(
    '/workspaces/:slug/pages/reorder',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug } = request.params as { slug: string }
      const workspaceId = await assertWorkspaceAccess(slug, request.userId)
      if (!workspaceId) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }

      const { orderedIds } = request.body as { orderedIds: string[] }
      if (!Array.isArray(orderedIds)) {
        return reply.status(400).send({ error: 'orderedIds must be an array' })
      }

      await Promise.all(
        orderedIds.map((id, index) =>
          db
            .update(pages)
            .set({ sortOrder: index })
            .where(and(eq(pages.id, id), eq(pages.workspaceId, workspaceId)))
        )
      )

      return reply.send({ ok: true })
    }
  )
}
