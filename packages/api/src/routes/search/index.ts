import type { FastifyInstance } from 'fastify'
import { eq, and, ilike, or } from 'drizzle-orm'
import { db } from '../../db'
import { pages, workspaces, workspaceMembers } from '../../db/schema'
import { z } from 'zod'

const searchSchema = z.object({
  q: z.string().min(1).max(200),
  workspaceSlug: z.string().optional(),
})

export async function searchRoutes(app: FastifyInstance) {
  app.get(
    '/search',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const query = searchSchema.safeParse(request.query)
      if (!query.success) {
        return reply.status(400).send({ error: 'Invalid query', issues: query.error.issues })
      }

      const { q, workspaceSlug } = query.data
      const term = `%${q}%`

      // Build base: find all workspaces the user belongs to
      let workspaceIds: string[]

      if (workspaceSlug) {
        const [ws] = await db
          .select({ id: workspaces.id })
          .from(workspaces)
          .innerJoin(
            workspaceMembers,
            and(
              eq(workspaceMembers.workspaceId, workspaces.id),
              eq(workspaceMembers.userId, request.userId)
            )
          )
          .where(eq(workspaces.slug, workspaceSlug))
          .limit(1)

        if (!ws) return reply.send({ results: [] })
        workspaceIds = [ws.id]
      } else {
        const rows = await db
          .select({ workspaceId: workspaceMembers.workspaceId })
          .from(workspaceMembers)
          .where(eq(workspaceMembers.userId, request.userId))
        workspaceIds = rows.map((r) => r.workspaceId)
      }

      if (workspaceIds.length === 0) return reply.send({ results: [] })

      // Search: title match. We search across all user's accessible workspaces.
      // For simplicity use multiple OR clauses per workspace — scalable enough for <1000 ws.
      const results = await db
        .select({
          id: pages.id,
          workspaceId: pages.workspaceId,
          parentId: pages.parentId,
          title: pages.title,
          icon: pages.icon,
          isDatabase: pages.isDatabase,
          updatedAt: pages.updatedAt,
          workspaceName: workspaces.name,
          workspaceSlug: workspaces.slug,
        })
        .from(pages)
        .innerJoin(workspaces, eq(pages.workspaceId, workspaces.id))
        .where(
          and(
            ilike(pages.title, term),
            eq(pages.isDeleted, false),
            or(...workspaceIds.map((id) => eq(pages.workspaceId, id)))
          )
        )
        .orderBy(pages.updatedAt)
        .limit(30)

      return reply.send({ results })
    }
  )
}
