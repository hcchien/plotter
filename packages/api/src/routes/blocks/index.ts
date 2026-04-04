import type { FastifyInstance } from 'fastify'
import { eq, and, gt, sql } from 'drizzle-orm'
import { db } from '../../db'
import { blocks, pages } from '../../db/schema'
import { createBlockSchema, updateBlockSchema } from '@plotter/shared'

export async function blockRoutes(app: FastifyInstance) {
  // Get all blocks for a page (flat, ordered)
  app.get(
    '/pages/:pageId/blocks',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const [page] = await db
        .select({ id: pages.id })
        .from(pages)
        .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
        .limit(1)

      if (!page) {
        return reply.status(404).send({ error: 'Page not found' })
      }

      const pageBlocks = await db
        .select()
        .from(blocks)
        .where(eq(blocks.pageId, pageId))
        .orderBy(blocks.sortOrder, blocks.createdAt)

      return reply.send({ blocks: pageBlocks })
    }
  )

  // Create block in a page
  app.post(
    '/pages/:pageId/blocks',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const [page] = await db
        .select({ id: pages.id })
        .from(pages)
        .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
        .limit(1)

      if (!page) {
        return reply.status(404).send({ error: 'Page not found' })
      }

      const body = createBlockSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      // Determine sort order: insert after afterBlockId, or append at end
      let sortOrder = 0
      if (body.data.afterBlockId) {
        const [afterBlock] = await db
          .select({ sortOrder: blocks.sortOrder })
          .from(blocks)
          .where(eq(blocks.id, body.data.afterBlockId))
          .limit(1)

        if (afterBlock) {
          // Shift subsequent blocks up
          await db
            .update(blocks)
            .set({ sortOrder: sql`${blocks.sortOrder} + 1` })
            .where(
              and(
                eq(blocks.pageId, pageId),
                gt(blocks.sortOrder, afterBlock.sortOrder)
              )
            )
          sortOrder = afterBlock.sortOrder + 1
        }
      } else {
        const [last] = await db
          .select({ sortOrder: blocks.sortOrder })
          .from(blocks)
          .where(eq(blocks.pageId, pageId))
          .orderBy(sql`${blocks.sortOrder} DESC`)
          .limit(1)
        sortOrder = (last?.sortOrder ?? -1) + 1
      }

      const [block] = await db
        .insert(blocks)
        .values({
          pageId,
          parentId: body.data.parentId,
          type: body.data.type,
          content: body.data.content,
          properties: body.data.properties,
          sortOrder,
        })
        .returning()

      // Update page updatedAt
      await db
        .update(pages)
        .set({ updatedAt: new Date(), lastEditedById: request.userId })
        .where(eq(pages.id, pageId))

      return reply.status(201).send({ block })
    }
  )

  // Update block content / properties
  app.patch('/blocks/:blockId', { preHandler: app.authenticate }, async (request, reply) => {
    const { blockId } = request.params as { blockId: string }

    const body = updateBlockSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() }
    if (body.data.content !== undefined) updateData.content = body.data.content
    if (body.data.properties !== undefined) updateData.properties = body.data.properties

    const [updated] = await db
      .update(blocks)
      .set(updateData)
      .where(eq(blocks.id, blockId))
      .returning()

    if (!updated) {
      return reply.status(404).send({ error: 'Block not found' })
    }

    // Update parent page updatedAt
    await db
      .update(pages)
      .set({ updatedAt: new Date(), lastEditedById: request.userId })
      .where(eq(pages.id, updated.pageId))

    return reply.send({ block: updated })
  })

  // Delete block
  app.delete('/blocks/:blockId', { preHandler: app.authenticate }, async (request, reply) => {
    const { blockId } = request.params as { blockId: string }

    const [deleted] = await db
      .delete(blocks)
      .where(eq(blocks.id, blockId))
      .returning({ id: blocks.id, pageId: blocks.pageId })

    if (!deleted) {
      return reply.status(404).send({ error: 'Block not found' })
    }

    await db
      .update(pages)
      .set({ updatedAt: new Date(), lastEditedById: request.userId })
      .where(eq(pages.id, deleted.pageId))

    return reply.status(204).send()
  })

  // Reorder blocks
  app.patch(
    '/pages/:pageId/blocks/reorder',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }
      const { orderedIds } = request.body as { orderedIds: string[] }

      if (!Array.isArray(orderedIds)) {
        return reply.status(400).send({ error: 'orderedIds must be an array' })
      }

      // Update sort orders in bulk
      await Promise.all(
        orderedIds.map((id, index) =>
          db
            .update(blocks)
            .set({ sortOrder: index })
            .where(and(eq(blocks.id, id), eq(blocks.pageId, pageId)))
        )
      )

      return reply.send({ ok: true })
    }
  )
}
