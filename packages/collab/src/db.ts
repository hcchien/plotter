import { drizzle } from 'drizzle-orm/node-postgres'
import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  index,
  uniqueIndex,
  customType,
} from 'drizzle-orm/pg-core'
import { Pool } from 'pg'
import { config } from './config'

// bytea custom type for storing Y.js binary document state
const bytea = customType<{ data: Buffer; notNull: false; default: false }>({
  dataType() {
    return 'bytea'
  },
})

// Minimal schema — only what the collab server needs for ACL + persistence

export const pages = pgTable(
  'pages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull(),
    ydocState: bytea('ydoc_state'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ workspaceIdIdx: index('pages_workspace_id_idx').on(t.workspaceId) })
)

// Needed to verify workspace membership in ACL check
export const workspaceMembers = pgTable(
  'workspace_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
  },
  (t) => ({
    uniqueMember: uniqueIndex('workspace_members_unique_idx').on(t.workspaceId, t.userId),
    workspaceIdIdx: index('workspace_members_workspace_id_idx').on(t.workspaceId),
    userIdIdx: index('workspace_members_user_id_idx').on(t.userId),
  })
)

// Needed to verify page-level permissions for shared/invited users
export const pagePermissions = pgTable(
  'page_permissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id').notNull(),
    userId: uuid('user_id').notNull(),
    accessLevel: varchar('access_level', { length: 50 }).notNull(),
  },
  (t) => ({
    uniquePermission: uniqueIndex('page_permissions_unique_idx').on(t.pageId, t.userId),
    pageIdIdx: index('page_permissions_page_id_idx').on(t.pageId),
    userIdIdx: index('page_permissions_user_id_idx').on(t.userId),
  })
)

const pool = new Pool({ connectionString: config.databaseUrl, max: 5 })
export const db = drizzle(pool, { schema: { pages, workspaceMembers, pagePermissions } })
