import type { FastifyInstance } from 'fastify'
import { eq, and, desc } from 'drizzle-orm'
import { db } from '../../db'
import { pageSnapshots, pages, users } from '../../db/schema'

export async function historyRoutes(app: FastifyInstance) {
  // List snapshots for a page
  app.get(
    '/pages/:pageId/history',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const snapshots = await db
        .select({
          id: pageSnapshots.id,
          title: pageSnapshots.title,
          createdAt: pageSnapshots.createdAt,
          createdBy: {
            id: users.id,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
          },
        })
        .from(pageSnapshots)
        .innerJoin(users, eq(pageSnapshots.createdById, users.id))
        .where(eq(pageSnapshots.pageId, pageId))
        .orderBy(desc(pageSnapshots.createdAt))
        .limit(50)

      return reply.send({ snapshots })
    }
  )

  // Create snapshot (manual or triggered by collab server on save)
  app.post(
    '/pages/:pageId/history',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const [page] = await db
        .select({ id: pages.id, title: pages.title, ydocState: pages.ydocState })
        .from(pages)
        .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
        .limit(1)

      if (!page) return reply.status(404).send({ error: 'Page not found' })
      if (!page.ydocState) {
        return reply.status(400).send({ error: 'Page has no content to snapshot' })
      }

      const [snapshot] = await db
        .insert(pageSnapshots)
        .values({
          pageId,
          title: page.title,
          ydocState: page.ydocState,
          createdById: request.userId,
        })
        .returning()

      return reply.status(201).send({ snapshot })
    }
  )

  // Restore a snapshot — copies its ydoc_state back to the page
  app.post(
    '/pages/:pageId/history/:snapshotId/restore',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId, snapshotId } = request.params as {
        pageId: string
        snapshotId: string
      }

      const [snapshot] = await db
        .select()
        .from(pageSnapshots)
        .where(
          and(eq(pageSnapshots.id, snapshotId), eq(pageSnapshots.pageId, pageId))
        )
        .limit(1)

      if (!snapshot) return reply.status(404).send({ error: 'Snapshot not found' })
      if (!snapshot.ydocState) {
        return reply.status(400).send({ error: 'Snapshot has no content' })
      }

      // Before restoring, save current state as a snapshot
      const [current] = await db
        .select({ ydocState: pages.ydocState, title: pages.title })
        .from(pages)
        .where(eq(pages.id, pageId))
        .limit(1)

      if (current?.ydocState) {
        await db.insert(pageSnapshots).values({
          pageId,
          title: current.title,
          ydocState: current.ydocState,
          createdById: request.userId,
        })
      }

      // Restore snapshot state
      await db
        .update(pages)
        .set({
          ydocState: snapshot.ydocState,
          title: snapshot.title,
          updatedAt: new Date(),
          lastEditedById: request.userId,
        })
        .where(eq(pages.id, pageId))

      return reply.send({ ok: true, restoredTitle: snapshot.title })
    }
  )
}
