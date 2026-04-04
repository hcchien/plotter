import fp from 'fastify-plugin'
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { verifyAccessToken } from '../services/auth.service'

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
  interface FastifyRequest {
    userId: string
    userEmail: string
  }
}

export const authPlugin = fp(async (app: FastifyInstance) => {
  app.decorate(
    'authenticate',
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const authHeader = request.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        reply.status(401).send({ error: 'Missing or invalid authorization header' })
        return
      }

      const token = authHeader.slice(7)
      try {
        const payload = verifyAccessToken(token)
        request.userId = payload.userId
        request.userEmail = payload.email
      } catch {
        reply.status(401).send({ error: 'Invalid or expired token' })
      }
    }
  )
})
