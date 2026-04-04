import type { FastifyInstance } from 'fastify'
import { eq, and } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '../../db'
import { refreshTokens } from '../../db/schema'
import {
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  hashToken,
} from '../../services/auth.service'
import { config } from '../../config'

export async function refreshRoute(app: FastifyInstance) {
  app.post('/auth/refresh', async (request, reply) => {
    const token = request.cookies?.refresh_token
    if (!token) {
      return reply.status(401).send({ error: 'No refresh token' })
    }

    let payload: { userId: string; family: string }
    try {
      payload = verifyRefreshToken(token)
    } catch {
      return reply.status(401).send({ error: 'Invalid or expired refresh token' })
    }

    const tokenHash = hashToken(token)
    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.tokenHash, tokenHash), eq(refreshTokens.userId, payload.userId)))
      .limit(1)

    if (!stored) {
      return reply.status(401).send({ error: 'Refresh token not found' })
    }

    if (stored.isRevoked) {
      // Token reuse detected — revoke entire family
      await db
        .update(refreshTokens)
        .set({ isRevoked: true })
        .where(eq(refreshTokens.family, payload.family))
      return reply.status(401).send({ error: 'Token reuse detected' })
    }

    // Rotate: revoke old token, issue new pair
    await db
      .update(refreshTokens)
      .set({ isRevoked: true })
      .where(eq(refreshTokens.id, stored.id))

    const newFamily = nanoid()
    const accessToken = signAccessToken({ userId: payload.userId, email: '' })
    const newRefreshToken = signRefreshToken({ userId: payload.userId, family: newFamily })

    await db.insert(refreshTokens).values({
      userId: payload.userId,
      tokenHash: hashToken(newRefreshToken),
      family: newFamily,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })

    reply
      .setCookie('refresh_token', newRefreshToken, {
        httpOnly: true,
        secure: config.nodeEnv === 'production',
        sameSite: 'lax',
        path: '/auth/refresh',
        maxAge: 7 * 24 * 60 * 60,
      })
      .send({ accessToken })
  })
}
