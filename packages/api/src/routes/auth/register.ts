import type { FastifyInstance } from 'fastify'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '../../db'
import { users, workspaces, workspaceMembers } from '../../db/schema'
import { registerSchema } from '@plotter/shared'
import { signAccessToken, signRefreshToken, hashToken } from '../../services/auth.service'
import { refreshTokens } from '../../db/schema'
import { config } from '../../config'

export async function registerRoute(app: FastifyInstance) {
  app.post('/auth/register', async (request, reply) => {
    const body = registerSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
    }

    const { email, password, displayName } = body.data
    const normalizedEmail = email.toLowerCase()

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1)

    if (existing) {
      return reply.status(409).send({ error: 'Email already in use' })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const [user] = await db
      .insert(users)
      .values({ email: normalizedEmail, passwordHash, displayName })
      .returning()

    // auto-create personal workspace
    const slug = `${displayName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${nanoid(6)}`
    const [workspace] = await db
      .insert(workspaces)
      .values({ name: `${displayName}'s Workspace`, slug, ownerId: user.id })
      .returning()

    await db.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: user.id,
      role: 'owner',
      joinedAt: new Date(),
    })

    const family = nanoid()
    const accessToken = signAccessToken({ userId: user.id, email: user.email })
    const refreshToken = signRefreshToken({ userId: user.id, family })

    await db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      family,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })

    reply
      .setCookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: config.nodeEnv === 'production',
        sameSite: 'lax',
        path: '/auth/refresh',
        maxAge: 7 * 24 * 60 * 60,
      })
      .status(201)
      .send({
        accessToken,
        user: { id: user.id, email: user.email, displayName: user.displayName, avatarUrl: user.avatarUrl },
        workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug },
      })
  })
}
