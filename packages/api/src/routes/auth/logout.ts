import type { FastifyInstance } from 'fastify'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { refreshTokens } from '../../db/schema'
import { verifyRefreshToken, hashToken } from '../../services/auth.service'

export async function logoutRoute(app: FastifyInstance) {
  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies?.refresh_token

    if (token) {
      try {
        const payload = verifyRefreshToken(token)
        const tokenHash = hashToken(token)
        await db
          .update(refreshTokens)
          .set({ isRevoked: true })
          .where(eq(refreshTokens.tokenHash, tokenHash))

        // Also revoke the entire family for safety
        await db
          .update(refreshTokens)
          .set({ isRevoked: true })
          .where(eq(refreshTokens.family, payload.family))
      } catch {
        // Invalid token, still clear the cookie
      }
    }

    reply
      .clearCookie('refresh_token', { path: '/auth/refresh' })
      .send({ message: 'Logged out successfully' })
  })
}
