import type { FastifyInstance } from 'fastify'
import { registerRoute } from './auth/register'
import { loginRoute } from './auth/login'
import { refreshRoute } from './auth/refresh'
import { logoutRoute } from './auth/logout'
import { meRoute } from './auth/me'
import { workspaceRoutes } from './workspaces/index'
import { pageRoutes } from './pages/index'
import { blockRoutes } from './blocks/index'
import { shareRoutes } from './shares/index'
import { permissionRoutes } from './permissions/index'
import { historyRoutes } from './history/index'
import { databaseRoutes } from './databases/index'
import { uploadRoutes } from './uploads/index'
import { searchRoutes } from './search/index'
import { commentRoutes } from './comments/index'

export async function registerRoutes(app: FastifyInstance) {
  await registerRoute(app)
  await loginRoute(app)
  await refreshRoute(app)
  await logoutRoute(app)
  await meRoute(app)
  await workspaceRoutes(app)
  await pageRoutes(app)
  await blockRoutes(app)
  await shareRoutes(app)
  await permissionRoutes(app)
  await historyRoutes(app)
  await databaseRoutes(app)
  await uploadRoutes(app)
  await searchRoutes(app)
  await commentRoutes(app)
}
