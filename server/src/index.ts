import express from 'express'
import http from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import fs from 'fs'
import path from 'path'

const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))

const DATA_DIR = path.join(__dirname, '..', '..', 'data')
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

// Simple AI image-generation stub: returns a data URL SVG
app.post('/api/generate', (req, res) => {
  const prompt = req.body?.prompt || 'generated image'
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><rect width='100%' height='100%' fill='lightblue'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-size='48' fill='navy'>AI: ${escapeHtml(
    prompt
  )}</text></svg>`
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  res.json({ image: dataUrl })
})

app.post('/api/save', async (req, res) => {
  try {
    const canvasJson = req.body?.canvas
    if (!canvasJson) return res.status(400).json({ error: 'canvas is required' })
    const id = (globalThis as any).crypto?.randomUUID?.() || Date.now().toString(36)
    const filePath = path.join(DATA_DIR, `${id}.json`)
    await fs.promises.writeFile(filePath, JSON.stringify(canvasJson), 'utf-8')
    res.json({ id })
  } catch (e) {
    console.error('save failed', e)
    res.status(500).json({ error: 'save failed' })
  }
})

app.get('/api/load/:id', async (req, res) => {
  try {
    const id = req.params.id
    const filePath = path.join(DATA_DIR, `${id}.json`)
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'not found' })
    const content = await fs.promises.readFile(filePath, 'utf-8')
    const parsed = JSON.parse(content)
    res.json({ canvas: parsed })
  } catch (e) {
    console.error('load failed', e)
    res.status(500).json({ error: 'load failed' })
  }
})

function escapeHtml(s: string) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
})

io.on('connection', (socket) => {
  console.log('socket connected', socket.id)

  socket.on('join', (room: string) => {
    try {
      socket.join(room)
      console.log(`socket ${socket.id} joined room ${room}`)
    } catch (e) {
      console.error('join failed', e)
    }
  })

  // Expect payload: { room: string, data: string }
  socket.on('canvas:draw', (payload: any) => {
    try {
      const { room, data } = payload || {}
      if (room) {
        socket.to(room).emit('canvas:draw', data)
      } else {
        // fallback: broadcast to everyone else
        socket.broadcast.emit('canvas:draw', data)
      }
    } catch (e) {
      console.error('canvas:draw failed', e)
    }
  })

  socket.on('disconnect', () => {
    console.log('socket disconnected', socket.id)
  })
})

const PORT = process.env.PORT || 4000
server.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`)
})
