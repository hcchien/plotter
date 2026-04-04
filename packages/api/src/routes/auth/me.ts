import type { FastifyInstance } from 'fastify'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { users } from '../../db/schema'

export async function meRoute(app: FastifyInstance) {
  app.get('/auth/me', { preHandler: app.authenticate }, async (request, reply) => {
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.id, request.userId))
      .limit(1)

    if (!user) {
      return reply.status(404).send({ error: 'User not found' })
    }

    return reply.send({ user })
  })
}
