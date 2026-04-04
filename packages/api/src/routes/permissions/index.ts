import type { FastifyInstance } from 'fastify'
import { eq, and } from 'drizzle-orm'
import { db } from '../../db'
import { pagePermissions, users } from '../../db/schema'
import { z } from 'zod'

const grantSchema = z.object({
  email: z.string().email(),
  accessLevel: z.enum(['view', 'comment', 'edit']).default('view'),
})

const updateSchema = z.object({
  accessLevel: z.enum(['view', 'comment', 'edit']),
})

export async function permissionRoutes(app: FastifyInstance) {
  // List permissions for a page
  app.get(
    '/pages/:pageId/permissions',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const perms = await db
        .select({
          id: pagePermissions.id,
          accessLevel: pagePermissions.accessLevel,
          createdAt: pagePermissions.createdAt,
          user: {
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
          },
        })
        .from(pagePermissions)
        .innerJoin(users, eq(pagePermissions.userId, users.id))
        .where(eq(pagePermissions.pageId, pageId))

      return reply.send({ permissions: perms })
    }
  )

  // Grant permission to a user (by email)
  app.post(
    '/pages/:pageId/permissions',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const body = grantSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [targetUser] = await db
        .select({ id: users.id, email: users.email, displayName: users.displayName, avatarUrl: users.avatarUrl })
        .from(users)
        .where(eq(users.email, body.data.email.toLowerCase()))
        .limit(1)

      if (!targetUser) {
        return reply.status(404).send({ error: 'User not found' })
      }

      // Upsert: update if already exists
      const [perm] = await db
        .insert(pagePermissions)
        .values({
          pageId,
          userId: targetUser.id,
          accessLevel: body.data.accessLevel,
          grantedById: request.userId,
        })
        .onConflictDoUpdate({
          target: [pagePermissions.pageId, pagePermissions.userId],
          set: {
            accessLevel: body.data.accessLevel,
            updatedAt: new Date(),
          },
        })
        .returning()

      return reply.status(201).send({ permission: { ...perm, user: targetUser } })
    }
  )

  // Update access level
  app.patch(
    '/pages/:pageId/permissions/:userId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId, userId } = request.params as { pageId: string; userId: string }

      const body = updateSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [updated] = await db
        .update(pagePermissions)
        .set({ accessLevel: body.data.accessLevel, updatedAt: new Date() })
        .where(and(eq(pagePermissions.pageId, pageId), eq(pagePermissions.userId, userId)))
        .returning()

      if (!updated) return reply.status(404).send({ error: 'Permission not found' })

      return reply.send({ permission: updated })
    }
  )

  // Revoke permission
  app.delete(
    '/pages/:pageId/permissions/:userId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId, userId } = request.params as { pageId: string; userId: string }

      await db
        .delete(pagePermissions)
        .where(and(eq(pagePermissions.pageId, pageId), eq(pagePermissions.userId, userId)))

      return reply.status(204).send()
    }
  )
}
