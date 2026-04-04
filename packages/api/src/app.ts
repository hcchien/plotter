import Fastify from 'fastify'
import fastifyCors from '@fastify/cors'
import fastifyCookie from '@fastify/cookie'
import fastifyMultipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import path from 'path'
import { config } from './config'
import { registerRoutes } from './routes'
import { redisPlugin } from './plugins/redis'
import { authPlugin } from './plugins/auth'

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'production' ? 'warn' : 'info',
      transport:
        config.nodeEnv !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  })

  await app.register(fastifyCors, {
    origin: config.frontendUrl,
    credentials: true,
  })

  await app.register(fastifyCookie, {
    secret: config.jwtRefreshSecret,
  })

  await app.register(fastifyMultipart, {
    limits: { fileSize: 10 * 1024 * 1024 },
  })

  // Serve uploaded files
  await app.register(fastifyStatic, {
    root: path.join(process.cwd(), 'uploads'),
    prefix: '/uploads/',
    decorateReply: false,
  })

  await app.register(redisPlugin)
  await app.register(authPlugin)

  await registerRoutes(app)

  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

  return app
}
