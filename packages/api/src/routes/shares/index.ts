import type { FastifyInstance } from 'fastify'
import { eq, and } from 'drizzle-orm'
import crypto from 'crypto'
import { db } from '../../db'
import { pageShares, pages, users } from '../../db/schema'
import { z } from 'zod'

const upsertShareSchema = z.object({
  accessLevel: z.enum(['view', 'comment', 'edit']).default('view'),
  expiresAt: z.string().datetime().nullable().optional(),
})

export async function shareRoutes(app: FastifyInstance) {
  // Get current share link for a page
  app.get('/pages/:pageId/share', { preHandler: app.authenticate }, async (request, reply) => {
    const { pageId } = request.params as { pageId: string }

    const [share] = await db
      .select()
      .from(pageShares)
      .where(eq(pageShares.pageId, pageId))
      .orderBy(pageShares.createdAt)
      .limit(1)

    return reply.send({ share: share ?? null })
  })

  // Create or replace share link
  app.put('/pages/:pageId/share', { preHandler: app.authenticate }, async (request, reply) => {
    const { pageId } = request.params as { pageId: string }

    const body = upsertShareSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
    }

    // Verify caller has access to this page
    const [page] = await db
      .select({ id: pages.id })
      .from(pages)
      .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
      .limit(1)
    if (!page) return reply.status(404).send({ error: 'Page not found' })

    // Revoke any existing share for this page
    await db.delete(pageShares).where(eq(pageShares.pageId, pageId))

    const token = crypto.randomBytes(32).toString('hex')
    const [share] = await db
      .insert(pageShares)
      .values({
        pageId,
        token,
        accessLevel: body.data.accessLevel,
        createdById: request.userId,
        expiresAt: body.data.expiresAt ? new Date(body.data.expiresAt) : null,
      })
      .returning()

    return reply.status(201).send({ share })
  })

  // Revoke share link
  app.delete('/pages/:pageId/share', { preHandler: app.authenticate }, async (request, reply) => {
    const { pageId } = request.params as { pageId: string }
    await db.delete(pageShares).where(eq(pageShares.pageId, pageId))
    return reply.status(204).send()
  })

  // Public: access page via share token (no auth required)
  app.get('/share/:token', async (request, reply) => {
    const { token } = request.params as { token: string }

    const [share] = await db
      .select()
      .from(pageShares)
      .where(eq(pageShares.token, token))
      .limit(1)

    if (!share) return reply.status(404).send({ error: 'Share link not found or revoked' })

    if (share.expiresAt && share.expiresAt < new Date()) {
      return reply.status(410).send({ error: 'Share link has expired' })
    }

    const [page] = await db
      .select()
      .from(pages)
      .where(and(eq(pages.id, share.pageId), eq(pages.isDeleted, false)))
      .limit(1)

    if (!page) return reply.status(404).send({ error: 'Page not found' })

    return reply.send({
      page,
      accessLevel: share.accessLevel,
    })
  })
}
