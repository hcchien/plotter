import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  boolean,
  integer,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  customType,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// bytea custom type for storing Y.js binary document state
const bytea = customType<{ data: Buffer; notNull: false; default: false }>({
  dataType() {
    return 'bytea'
  },
})

// ──────────────────────────────────────────────
// Enums
// ──────────────────────────────────────────────
export const workspaceMemberRoleEnum = pgEnum('workspace_member_role', [
  'owner',
  'admin',
  'editor',
  'viewer',
])

export const pageParentTypeEnum = pgEnum('page_parent_type', ['workspace', 'page'])

export const blockTypeEnum = pgEnum('block_type', [
  'paragraph',
  'heading_1',
  'heading_2',
  'heading_3',
  'bulleted_list_item',
  'numbered_list_item',
  'to_do',
  'toggle',
  'code',
  'quote',
  'callout',
  'divider',
  'image',
  'child_page',
  'child_database',
  'column_list',
  'column',
])

export const databaseViewTypeEnum = pgEnum('database_view_type', [
  'table',
  'board',
  'gallery',
  'calendar',
  'list',
  'timeline',
])

// ──────────────────────────────────────────────
// users
// ──────────────────────────────────────────────
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    displayName: varchar('display_name', { length: 100 }).notNull(),
    avatarUrl: text('avatar_url'),
    emailVerified: boolean('email_verified').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
  })
)

// ──────────────────────────────────────────────
// refresh_tokens
// ──────────────────────────────────────────────
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    family: varchar('family', { length: 100 }).notNull(),
    isRevoked: boolean('is_revoked').default(false).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    tokenHashIdx: uniqueIndex('refresh_tokens_hash_idx').on(t.tokenHash),
    userIdIdx: index('refresh_tokens_user_id_idx').on(t.userId),
  })
)

// ──────────────────────────────────────────────
// workspaces
// ──────────────────────────────────────────────
export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 100 }).notNull(),
    slug: varchar('slug', { length: 100 }).notNull(),
    description: text('description'),
    logoUrl: text('logo_url'),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    slugIdx: uniqueIndex('workspaces_slug_idx').on(t.slug),
    ownerIdIdx: index('workspaces_owner_id_idx').on(t.ownerId),
  })
)

// ──────────────────────────────────────────────
// workspace_members
// ──────────────────────────────────────────────
export const workspaceMembers = pgTable(
  'workspace_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: workspaceMemberRoleEnum('role').default('editor').notNull(),
    invitedAt: timestamp('invited_at', { withTimezone: true }).defaultNow().notNull(),
    joinedAt: timestamp('joined_at', { withTimezone: true }),
  },
  (t) => ({
    uniqueMember: uniqueIndex('workspace_members_unique_idx').on(t.workspaceId, t.userId),
    workspaceIdIdx: index('workspace_members_workspace_id_idx').on(t.workspaceId),
    userIdIdx: index('workspace_members_user_id_idx').on(t.userId),
  })
)

// ──────────────────────────────────────────────
// pages  (replaces documents — core unit in Notion)
// ──────────────────────────────────────────────
export const pages = pgTable(
  'pages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),          // self-reference; null = root page in workspace
    parentType: pageParentTypeEnum('parent_type').default('workspace').notNull(),
    title: varchar('title', { length: 500 }).default('').notNull(),
    icon: jsonb('icon'),                  // { type: 'emoji'|'url', value: string }
    coverUrl: text('cover_url'),
    isDatabase: boolean('is_database').default(false).notNull(),
    ydocState: bytea('ydoc_state'),         // Y.js binary state for real-time collaboration
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    lastEditedById: uuid('last_edited_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    isDeleted: boolean('is_deleted').default(false).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    workspaceIdIdx: index('pages_workspace_id_idx').on(t.workspaceId),
    parentIdIdx: index('pages_parent_id_idx').on(t.parentId),
    createdByIdIdx: index('pages_created_by_id_idx').on(t.createdById),
    isDeletedIdx: index('pages_is_deleted_idx').on(t.isDeleted),
  })
)

// ──────────────────────────────────────────────
// blocks  (content units within a page)
// ──────────────────────────────────────────────
export const blocks = pgTable(
  'blocks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),          // self-ref: for nested blocks (toggle children, columns)
    type: blockTypeEnum('type').notNull(),
    content: jsonb('content').default([]).notNull(), // RichText[]
    properties: jsonb('properties').default({}).notNull(), // block-specific props
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pageIdIdx: index('blocks_page_id_idx').on(t.pageId),
    parentIdIdx: index('blocks_parent_id_idx').on(t.parentId),
    pageTypIdx: index('blocks_page_type_idx').on(t.pageId, t.type),
  })
)

// ──────────────────────────────────────────────
// databases  (Notion-style database, tied to a page)
// ──────────────────────────────────────────────
export const databases = pgTable(
  'databases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 500 }).default('').notNull(),
    icon: jsonb('icon'),
    schema: jsonb('schema').default({}).notNull(), // DatabaseSchema (property definitions)
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pageIdIdx: uniqueIndex('databases_page_id_idx').on(t.pageId),
    workspaceIdIdx: index('databases_workspace_id_idx').on(t.workspaceId),
  })
)

// ──────────────────────────────────────────────
// database_views  (table / board / gallery / calendar…)
// ──────────────────────────────────────────────
export const databaseViews = pgTable(
  'database_views',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    databaseId: uuid('database_id')
      .notNull()
      .references(() => databases.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).default('Default view').notNull(),
    type: databaseViewTypeEnum('type').default('table').notNull(),
    filters: jsonb('filters').default([]).notNull(),
    sorts: jsonb('sorts').default([]).notNull(),
    groupBy: varchar('group_by', { length: 255 }),
    propertiesVisibility: jsonb('properties_visibility').default({}).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    databaseIdIdx: index('database_views_database_id_idx').on(t.databaseId),
  })
)

// ──────────────────────────────────────────────
// database_rows  (each row is also a page)
// ──────────────────────────────────────────────
export const databaseRows = pgTable(
  'database_rows',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    databaseId: uuid('database_id')
      .notNull()
      .references(() => databases.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    properties: jsonb('properties').default({}).notNull(), // RowProperties
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    databaseIdIdx: index('database_rows_database_id_idx').on(t.databaseId),
    pageIdIdx: uniqueIndex('database_rows_page_id_idx').on(t.pageId),
  })
)

// ──────────────────────────────────────────────
// page_shares  (public share links)
// ──────────────────────────────────────────────
export const shareAccessLevelEnum = pgEnum('share_access_level', ['view', 'comment', 'edit'])

export const pageShares = pgTable(
  'page_shares',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    token: varchar('token', { length: 64 }).notNull(),
    accessLevel: shareAccessLevelEnum('access_level').default('view').notNull(),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    tokenIdx: uniqueIndex('page_shares_token_idx').on(t.token),
    pageIdIdx: index('page_shares_page_id_idx').on(t.pageId),
  })
)

// ──────────────────────────────────────────────
// page_permissions  (per-user access on a page)
// ──────────────────────────────────────────────
export const pagePermissions = pgTable(
  'page_permissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessLevel: shareAccessLevelEnum('access_level').default('view').notNull(),
    grantedById: uuid('granted_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniquePermission: uniqueIndex('page_permissions_unique_idx').on(t.pageId, t.userId),
    pageIdIdx: index('page_permissions_page_id_idx').on(t.pageId),
    userIdIdx: index('page_permissions_user_id_idx').on(t.userId),
  })
)

// ──────────────────────────────────────────────
// page_snapshots  (version history)
// ──────────────────────────────────────────────
export const pageSnapshots = pgTable(
  'page_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 500 }).default('').notNull(),
    ydocState: bytea('ydoc_state'),           // snapshot of Y.js state
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pageIdIdx: index('page_snapshots_page_id_idx').on(t.pageId),
  })
)

// ──────────────────────────────────────────────
// comments  (threaded page comments)
// ──────────────────────────────────────────────
export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    parentId: uuid('parent_id'),  // null = top-level thread, non-null = reply
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pageIdIdx: index('comments_page_id_idx').on(t.pageId),
    userIdIdx: index('comments_user_id_idx').on(t.userId),
    parentIdIdx: index('comments_parent_id_idx').on(t.parentId),
  })
)

// ──────────────────────────────────────────────
// Relations
// ──────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  workspaceMembers: many(workspaceMembers),
  ownedWorkspaces: many(workspaces),
  createdPages: many(pages, { relationName: 'createdBy' }),
  refreshTokens: many(refreshTokens),
}))

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(users, { fields: [workspaces.ownerId], references: [users.id] }),
  members: many(workspaceMembers),
  pages: many(pages),
  databases: many(databases),
}))

export const workspaceMembersRelations = relations(workspaceMembers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceMembers.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, { fields: [workspaceMembers.userId], references: [users.id] }),
}))

export const pagesRelations = relations(pages, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [pages.workspaceId], references: [workspaces.id] }),
  createdBy: one(users, {
    fields: [pages.createdById],
    references: [users.id],
    relationName: 'createdBy',
  }),
  lastEditedBy: one(users, {
    fields: [pages.lastEditedById],
    references: [users.id],
    relationName: 'lastEditedBy',
  }),
  blocks: many(blocks),
  database: one(databases, { fields: [pages.id], references: [databases.pageId] }),
  databaseRow: one(databaseRows, { fields: [pages.id], references: [databaseRows.pageId] }),
}))

export const blocksRelations = relations(blocks, ({ one }) => ({
  page: one(pages, { fields: [blocks.pageId], references: [pages.id] }),
}))

export const databasesRelations = relations(databases, ({ one, many }) => ({
  page: one(pages, { fields: [databases.pageId], references: [pages.id] }),
  workspace: one(workspaces, {
    fields: [databases.workspaceId],
    references: [workspaces.id],
  }),
  views: many(databaseViews),
  rows: many(databaseRows),
}))

export const databaseViewsRelations = relations(databaseViews, ({ one }) => ({
  database: one(databases, { fields: [databaseViews.databaseId], references: [databases.id] }),
}))

export const databaseRowsRelations = relations(databaseRows, ({ one }) => ({
  database: one(databases, { fields: [databaseRows.databaseId], references: [databases.id] }),
  page: one(pages, { fields: [databaseRows.pageId], references: [pages.id] }),
}))

export const pageSharesRelations = relations(pageShares, ({ one }) => ({
  page: one(pages, { fields: [pageShares.pageId], references: [pages.id] }),
  createdBy: one(users, { fields: [pageShares.createdById], references: [users.id] }),
}))

export const pagePermissionsRelations = relations(pagePermissions, ({ one }) => ({
  page: one(pages, { fields: [pagePermissions.pageId], references: [pages.id] }),
  user: one(users, { fields: [pagePermissions.userId], references: [users.id] }),
  grantedBy: one(users, {
    fields: [pagePermissions.grantedById],
    references: [users.id],
    relationName: 'grantedBy',
  }),
}))

export const pageSnapshotsRelations = relations(pageSnapshots, ({ one }) => ({
  page: one(pages, { fields: [pageSnapshots.pageId], references: [pages.id] }),
  createdBy: one(users, { fields: [pageSnapshots.createdById], references: [users.id] }),
}))

export const commentsRelations = relations(comments, ({ one, many }) => ({
  page: one(pages, { fields: [comments.pageId], references: [pages.id] }),
  author: one(users, { fields: [comments.userId], references: [users.id] }),
  replies: many(comments, { relationName: 'replies' }),
  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
    relationName: 'replies',
  }),
}))
