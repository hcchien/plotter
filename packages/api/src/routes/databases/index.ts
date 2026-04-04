import type { FastifyInstance } from 'fastify'
import { eq, and } from 'drizzle-orm'
import { db } from '../../db'
import {
  databases,
  databaseViews,
  databaseRows,
  pages,
  workspaceMembers,
} from '../../db/schema'
import { z } from 'zod'
import { nanoid } from 'nanoid'

// ── Helpers ──────────────────────────────────────────────────────────────────

async function assertPageAccess(pageId: string, userId: string) {
  // Check user is a member of the workspace that owns the page
  const [row] = await db
    .select({ workspaceId: pages.workspaceId, isDatabase: pages.isDatabase })
    .from(pages)
    .innerJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.workspaceId, pages.workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )
    .where(and(eq(pages.id, pageId), eq(pages.isDeleted, false)))
    .limit(1)
  return row ?? null
}

// ── Schema / validation ───────────────────────────────────────────────────────

const propertySchema = z.object({
  name: z.string().min(1).max(255),
  type: z.enum([
    'title', 'text', 'number', 'select', 'multi_select',
    'date', 'checkbox', 'url', 'email', 'phone',
  ]),
  options: z
    .array(z.object({ id: z.string(), name: z.string(), color: z.string() }))
    .optional(),
  format: z.enum(['number', 'percent', 'dollar', 'euro']).optional(),
})

const addPropertySchema = propertySchema
const updatePropertySchema = propertySchema.partial()

const updateDatabaseSchema = z.object({
  title: z.string().max(500).optional(),
})

const updateRowSchema = z.object({
  properties: z.record(z.unknown()),
})

// ── Routes ────────────────────────────────────────────────────────────────────

export async function databaseRoutes(app: FastifyInstance) {
  // ── GET /pages/:pageId/database ───────────────────────────────────────────
  // Returns the database for a page, creating a default one if it doesn't exist yet.
  app.get(
    '/pages/:pageId/database',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { pageId } = request.params as { pageId: string }

      const pageAccess = await assertPageAccess(pageId, request.userId)
      if (!pageAccess) {
        return reply.status(404).send({ error: 'Page not found or access denied' })
      }
      if (!pageAccess.isDatabase) {
        return reply.status(400).send({ error: 'Page is not a database' })
      }

      // Check if a database record already exists
      let [db_record] = await db
        .select()
        .from(databases)
        .where(eq(databases.pageId, pageId))
        .limit(1)

      if (!db_record) {
        // Auto-create a default database with a title property
        const titlePropId = nanoid(8)
        const defaultSchema = {
          [titlePropId]: { id: titlePropId, name: 'Name', type: 'title' },
        };

        [db_record] = await db
          .insert(databases)
          .values({
            pageId,
            workspaceId: pageAccess.workspaceId,
            title: 'Untitled Database',
            schema: defaultSchema,
          })
          .returning()

        // Create a default table view
        await db.insert(databaseViews).values({
          databaseId: db_record.id,
          name: 'Default view',
          type: 'table',
        })
      }

      // Load views
      const views = await db
        .select()
        .from(databaseViews)
        .where(eq(databaseViews.databaseId, db_record.id))
        .orderBy(databaseViews.sortOrder)

      return reply.send({ database: { ...db_record, views } })
    }
  )

  // ── PATCH /databases/:dbId ────────────────────────────────────────────────
  app.patch(
    '/databases/:dbId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { dbId } = request.params as { dbId: string }

      const body = updateDatabaseSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [record] = await db.select({ pageId: databases.pageId }).from(databases).where(eq(databases.id, dbId)).limit(1)
      if (!record) return reply.status(404).send({ error: 'Database not found' })

      const access = await assertPageAccess(record.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      const [updated] = await db
        .update(databases)
        .set({ ...body.data, updatedAt: new Date() })
        .where(eq(databases.id, dbId))
        .returning()

      return reply.send({ database: updated })
    }
  )

  // ── POST /databases/:dbId/properties ─────────────────────────────────────
  // Add a new property (column) to the database schema.
  app.post(
    '/databases/:dbId/properties',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { dbId } = request.params as { dbId: string }

      const body = addPropertySchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [record] = await db.select().from(databases).where(eq(databases.id, dbId)).limit(1)
      if (!record) return reply.status(404).send({ error: 'Database not found' })

      const access = await assertPageAccess(record.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      const propId = nanoid(8)
      const newSchema = {
        ...(record.schema as Record<string, unknown>),
        [propId]: { id: propId, ...body.data },
      }

      const [updated] = await db
        .update(databases)
        .set({ schema: newSchema, updatedAt: new Date() })
        .where(eq(databases.id, dbId))
        .returning()

      return reply.status(201).send({ property: { id: propId, ...body.data }, database: updated })
    }
  )

  // ── PATCH /databases/:dbId/properties/:propId ─────────────────────────────
  app.patch(
    '/databases/:dbId/properties/:propId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { dbId, propId } = request.params as { dbId: string; propId: string }

      const body = updatePropertySchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [record] = await db.select().from(databases).where(eq(databases.id, dbId)).limit(1)
      if (!record) return reply.status(404).send({ error: 'Database not found' })

      const access = await assertPageAccess(record.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      const schema = record.schema as Record<string, Record<string, unknown>>
      if (!schema[propId]) return reply.status(404).send({ error: 'Property not found' })

      const updatedSchema = {
        ...schema,
        [propId]: { ...schema[propId], ...body.data },
      }

      const [updated] = await db
        .update(databases)
        .set({ schema: updatedSchema, updatedAt: new Date() })
        .where(eq(databases.id, dbId))
        .returning()

      return reply.send({ database: updated })
    }
  )

  // ── DELETE /databases/:dbId/properties/:propId ────────────────────────────
  app.delete(
    '/databases/:dbId/properties/:propId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { dbId, propId } = request.params as { dbId: string; propId: string }

      const [record] = await db.select().from(databases).where(eq(databases.id, dbId)).limit(1)
      if (!record) return reply.status(404).send({ error: 'Database not found' })

      const access = await assertPageAccess(record.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      const schema = record.schema as Record<string, unknown>
      const { [propId]: _removed, ...newSchema } = schema

      await db
        .update(databases)
        .set({ schema: newSchema, updatedAt: new Date() })
        .where(eq(databases.id, dbId))

      return reply.status(204).send()
    }
  )

  // ── GET /databases/:dbId/rows ─────────────────────────────────────────────
  app.get(
    '/databases/:dbId/rows',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { dbId } = request.params as { dbId: string }

      const [record] = await db.select({ pageId: databases.pageId }).from(databases).where(eq(databases.id, dbId)).limit(1)
      if (!record) return reply.status(404).send({ error: 'Database not found' })

      const access = await assertPageAccess(record.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      const rows = await db
        .select({
          id: databaseRows.id,
          databaseId: databaseRows.databaseId,
          pageId: databaseRows.pageId,
          properties: databaseRows.properties,
          sortOrder: databaseRows.sortOrder,
          createdAt: databaseRows.createdAt,
          updatedAt: databaseRows.updatedAt,
          pageTitle: pages.title,
          pageIcon: pages.icon,
        })
        .from(databaseRows)
        .innerJoin(pages, eq(databaseRows.pageId, pages.id))
        .where(and(eq(databaseRows.databaseId, dbId), eq(pages.isDeleted, false)))
        .orderBy(databaseRows.sortOrder, databaseRows.createdAt)

      return reply.send({ rows })
    }
  )

  // ── POST /databases/:dbId/rows ────────────────────────────────────────────
  // Creates a new row (which is also a new child page).
  app.post(
    '/databases/:dbId/rows',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { dbId } = request.params as { dbId: string }

      const [dbRecord] = await db
        .select()
        .from(databases)
        .where(eq(databases.id, dbId))
        .limit(1)
      if (!dbRecord) return reply.status(404).send({ error: 'Database not found' })

      const access = await assertPageAccess(dbRecord.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      // Get how many rows exist to set sortOrder
      const existingRows = await db
        .select({ id: databaseRows.id })
        .from(databaseRows)
        .where(eq(databaseRows.databaseId, dbId))

      // Create a child page for this row
      const [rowPage] = await db
        .insert(pages)
        .values({
          workspaceId: dbRecord.workspaceId,
          parentId: dbRecord.pageId,
          parentType: 'page',
          title: '',
          isDatabase: false,
          createdById: request.userId,
          lastEditedById: request.userId,
        })
        .returning()

      // Create the database row record
      const [row] = await db
        .insert(databaseRows)
        .values({
          databaseId: dbId,
          pageId: rowPage.id,
          properties: {},
          sortOrder: existingRows.length,
        })
        .returning()

      return reply.status(201).send({ row: { ...row, pageTitle: '', pageIcon: null } })
    }
  )

  // ── PATCH /database-rows/:rowId ───────────────────────────────────────────
  app.patch(
    '/database-rows/:rowId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { rowId } = request.params as { rowId: string }

      const body = updateRowSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send({ error: 'Invalid input', issues: body.error.issues })
      }

      const [row] = await db
        .select({ databaseId: databaseRows.databaseId, properties: databaseRows.properties })
        .from(databaseRows)
        .where(eq(databaseRows.id, rowId))
        .limit(1)
      if (!row) return reply.status(404).send({ error: 'Row not found' })

      const [dbRecord] = await db
        .select({ pageId: databases.pageId })
        .from(databases)
        .where(eq(databases.id, row.databaseId))
        .limit(1)

      const access = await assertPageAccess(dbRecord!.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      // Merge existing properties with updates
      const mergedProps = { ...(row.properties as object), ...body.data.properties }

      const [updated] = await db
        .update(databaseRows)
        .set({ properties: mergedProps, updatedAt: new Date() })
        .where(eq(databaseRows.id, rowId))
        .returning()

      return reply.send({ row: updated })
    }
  )

  // ── DELETE /database-rows/:rowId ──────────────────────────────────────────
  app.delete(
    '/database-rows/:rowId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { rowId } = request.params as { rowId: string }

      const [row] = await db
        .select({ pageId: databaseRows.pageId, databaseId: databaseRows.databaseId })
        .from(databaseRows)
        .where(eq(databaseRows.id, rowId))
        .limit(1)
      if (!row) return reply.status(404).send({ error: 'Row not found' })

      const [dbRecord] = await db
        .select({ pageId: databases.pageId })
        .from(databases)
        .where(eq(databases.id, row.databaseId))
        .limit(1)

      const access = await assertPageAccess(dbRecord!.pageId, request.userId)
      if (!access) return reply.status(403).send({ error: 'Access denied' })

      // Soft-delete the page; the row record will reflect this in the rows query
      await db
        .update(pages)
        .set({ isDeleted: true, updatedAt: new Date() })
        .where(eq(pages.id, row.pageId))

      return reply.status(204).send()
    }
  )
}
