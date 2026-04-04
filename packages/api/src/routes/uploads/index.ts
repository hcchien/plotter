import type { FastifyInstance } from 'fastify'
import path from 'path'
import fs from 'fs'
import { pipeline } from 'stream/promises'
import { nanoid } from 'nanoid'

// Ensure upload directory exists
const UPLOAD_DIR = path.join(process.cwd(), 'uploads')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'])
const MAX_SIZE = 10 * 1024 * 1024 // 10 MB

export async function uploadRoutes(app: FastifyInstance) {
  app.post(
    '/uploads/images',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const data = await request.file()

      if (!data) {
        return reply.status(400).send({ error: 'No file uploaded' })
      }

      if (!ALLOWED_MIME.has(data.mimetype)) {
        return reply.status(400).send({ error: 'Only image files are allowed' })
      }

      const ext = path.extname(data.filename) || `.${data.mimetype.split('/')[1]}`
      const filename = `${nanoid(12)}${ext}`
      const filepath = path.join(UPLOAD_DIR, filename)

      let size = 0
      const chunks: Buffer[] = []

      for await (const chunk of data.file) {
        size += chunk.length
        if (size > MAX_SIZE) {
          return reply.status(413).send({ error: 'File too large (max 10 MB)' })
        }
        chunks.push(chunk as Buffer)
      }

      await fs.promises.writeFile(filepath, Buffer.concat(chunks))

      const url = `/uploads/${filename}`
      return reply.status(201).send({ url })
    }
  )
}
