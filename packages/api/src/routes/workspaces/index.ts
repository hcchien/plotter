import type { FastifyInstance } from 'fastify'
import { eq, and } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '../../db'
import { workspaces, workspaceMembers, users } from '../../db/schema'
import { createWorkspaceSchema } from '@plotter/shared'
import { z } from 'zod'

const updateWorkspaceSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
})

const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'editor', 'viewer']).default('editor'),
})

const updateMemberSchema = z.object({
  role: z.enum(['admin', 'editor', 'viewer']),
})

export async function workspaceRoutes(app: FastifyInstance) {
  // List workspaces for current user
  app.get('/workspaces', { preHandler: app.authenticate }, async (request, reply) => {
    const rows = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        description: workspaces.description,
        logoUrl: workspaces.logoUrl,
        ownerId: workspaces.ownerId,
        role: workspaceMembers.role,
        createdAt: workspaces.createdAt,
        updatedAt: workspaces.updatedAt,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, request.userId))

    return reply.send({ workspaces: rows })
  })

  // Create workspace
  app.post('/workspaces', { preHandler: app.authenticate }, async (request, reply) => {
    const body = createWorkspaceSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
    }

    const [existing] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, body.data.slug))
      .limit(1)

    if (existing) {
      return reply.status(409).send({ error: 'Slug already taken' })
    }

    const [workspace] = await db
      .insert(workspaces)
      .values({ ...body.data, ownerId: request.userId })
      .returning()

    await db.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: request.userId,
      role: 'owner',
      joinedAt: new Date(),
    })

    return reply.status(201).send({ workspace })
  })

  // Get workspace by slug
  app.get('/workspaces/:slug', { preHandler: app.authenticate }, async (request, reply) => {
    const { slug } = request.params as { slug: string }

    const [row] = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        description: workspaces.description,
        logoUrl: workspaces.logoUrl,
        ownerId: workspaces.ownerId,
        role: workspaceMembers.role,
        createdAt: workspaces.createdAt,
        updatedAt: workspaces.updatedAt,
      })
      .from(workspaces)
      .innerJoin(
        workspaceMembers,
        and(
          eq(workspaceMembers.workspaceId, workspaces.id),
          eq(workspaceMembers.userId, request.userId)
        )
      )
      .where(eq(workspaces.slug, slug))
      .limit(1)

    if (!row) {
      return reply.status(404).send({ error: 'Workspace not found or access denied' })
    }

    return reply.send({ workspace: row })
  })

  // ── Update workspace settings ──────────────────────────────────────────────
  app.patch(
    '/workspaces/:slug',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug } = request.params as { slug: string }

      const body = updateWorkspaceSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      // Only owner or admin can update settings
      const [callerRow] = await db
        .select({ workspaceId: workspaceMembers.workspaceId, role: workspaceMembers.role })
        .from(workspaceMembers)
        .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
        .where(and(eq(workspaces.slug, slug), eq(workspaceMembers.userId, request.userId)))
        .limit(1)

      if (!callerRow) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }
      if (callerRow.role !== 'owner' && callerRow.role !== 'admin') {
        return reply.status(403).send({ error: 'Only owners and admins can update workspace settings' })
      }

      const updates: Record<string, unknown> = { updatedAt: new Date() }
      if (body.data.name !== undefined) updates.name = body.data.name
      if (body.data.description !== undefined) updates.description = body.data.description

      const [updated] = await db
        .update(workspaces)
        .set(updates)
        .where(eq(workspaces.id, callerRow.workspaceId))
        .returning()

      return reply.send({ workspace: updated })
    }
  )

  // List members
  app.get(
    '/workspaces/:slug/members',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug } = request.params as { slug: string }

      const [workspace] = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .innerJoin(
          workspaceMembers,
          and(
            eq(workspaceMembers.workspaceId, workspaces.id),
            eq(workspaceMembers.userId, request.userId)
          )
        )
        .where(eq(workspaces.slug, slug))
        .limit(1)

      if (!workspace) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }

      const members = await db
        .select({
          id: workspaceMembers.id,
          role: workspaceMembers.role,
          joinedAt: workspaceMembers.joinedAt,
          user: {
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
          },
        })
        .from(workspaceMembers)
        .innerJoin(users, eq(workspaceMembers.userId, users.id))
        .where(eq(workspaceMembers.workspaceId, workspace.id))

      return reply.send({ members })
    }
  )

  // ── Invite member by email ─────────────────────────────────────────────────
  app.post(
    '/workspaces/:slug/members',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug } = request.params as { slug: string }

      const body = inviteMemberSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      // Caller must be owner or admin
      const [callerRow] = await db
        .select({ workspaceId: workspaceMembers.workspaceId, role: workspaceMembers.role })
        .from(workspaceMembers)
        .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
        .where(
          and(eq(workspaces.slug, slug), eq(workspaceMembers.userId, request.userId))
        )
        .limit(1)

      if (!callerRow) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }
      if (callerRow.role !== 'owner' && callerRow.role !== 'admin') {
        return reply.status(403).send({ error: 'Only owners and admins can invite members' })
      }

      // Find target user
      const [targetUser] = await db
        .select({ id: users.id, email: users.email, displayName: users.displayName, avatarUrl: users.avatarUrl })
        .from(users)
        .where(eq(users.email, body.data.email.toLowerCase()))
        .limit(1)

      if (!targetUser) {
        return reply.status(404).send({ error: 'User not found' })
      }

      // Upsert membership
      const [member] = await db
        .insert(workspaceMembers)
        .values({
          workspaceId: callerRow.workspaceId,
          userId: targetUser.id,
          role: body.data.role,
          joinedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [workspaceMembers.workspaceId, workspaceMembers.userId],
          set: { role: body.data.role },
        })
        .returning()

      return reply.status(201).send({ member: { ...member, user: targetUser } })
    }
  )

  // ── Update member role ─────────────────────────────────────────────────────
  app.patch(
    '/workspaces/:slug/members/:userId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug, userId } = request.params as { slug: string; userId: string }

      const body = updateMemberSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [callerRow] = await db
        .select({ workspaceId: workspaceMembers.workspaceId, role: workspaceMembers.role })
        .from(workspaceMembers)
        .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
        .where(and(eq(workspaces.slug, slug), eq(workspaceMembers.userId, request.userId)))
        .limit(1)

      if (!callerRow || (callerRow.role !== 'owner' && callerRow.role !== 'admin')) {
        return reply.status(403).send({ error: 'Insufficient permissions' })
      }

      const [updated] = await db
        .update(workspaceMembers)
        .set({ role: body.data.role })
        .where(
          and(
            eq(workspaceMembers.workspaceId, callerRow.workspaceId),
            eq(workspaceMembers.userId, userId)
          )
        )
        .returning()

      if (!updated) return reply.status(404).send({ error: 'Member not found' })
      return reply.send({ member: updated })
    }
  )

  // ── Remove member ──────────────────────────────────────────────────────────
  app.delete(
    '/workspaces/:slug/members/:userId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { slug, userId } = request.params as { slug: string; userId: string }

      const [callerRow] = await db
        .select({ workspaceId: workspaceMembers.workspaceId, role: workspaceMembers.role })
        .from(workspaceMembers)
        .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
        .where(and(eq(workspaces.slug, slug), eq(workspaceMembers.userId, request.userId)))
        .limit(1)

      if (!callerRow) {
        return reply.status(404).send({ error: 'Workspace not found or access denied' })
      }

      // Users can remove themselves; owners/admins can remove anyone (except the owner)
      const isSelf = userId === request.userId
      if (!isSelf && callerRow.role !== 'owner' && callerRow.role !== 'admin') {
        return reply.status(403).send({ error: 'Insufficient permissions' })
      }

      // Prevent removing the workspace owner
      const [workspace] = await db
        .select({ ownerId: workspaces.ownerId })
        .from(workspaces)
        .where(eq(workspaces.slug, slug))
        .limit(1)

      if (workspace?.ownerId === userId) {
        return reply.status(400).send({ error: 'Cannot remove the workspace owner' })
      }

      await db
        .delete(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, callerRow.workspaceId),
            eq(workspaceMembers.userId, userId)
          )
        )

      return reply.status(204).send()
    }
  )
}
