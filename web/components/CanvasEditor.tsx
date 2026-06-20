import React, { useEffect, useRef, useState } from 'react'
import { fabric } from 'fabric'
import io from 'socket.io-client'
import axios from 'axios'

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000'

export default function CanvasEditor() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fabricRef = useRef<fabric.Canvas | null>(null)
  const socketRef = useRef<any>(null)
  const [drawing, setDrawing] = useState(false)
  const [roomId, setRoomId] = useState('')
  const [joined, setJoined] = useState(false)
  const [loadId, setLoadId] = useState('')

  useEffect(() => {
    const canvasEl = document.getElementById('c') as HTMLCanvasElement
    const canvas = new fabric.Canvas('c', {
      isDrawingMode: true,
      backgroundColor: '#fff',
      preserveObjectStacking: true,
    })
    fabricRef.current = canvas

    canvas.setWidth(window.innerWidth * 0.9)
    canvas.setHeight(window.innerHeight * 0.7)

    // Setup socket
    socketRef.current = io(SOCKET_URL)

    socketRef.current.on('connect', () => {
      console.log('connected to socket')
      if (roomId) {
        socketRef.current.emit('join', roomId)
        setJoined(true)
      }
    })

    socketRef.current.on('canvas:draw', (data: any) => {
      if (!data) return
      // import JSON and render
      try {
        const parsed = typeof data === 'string' ? JSON.parse(data) : data
        canvas.loadFromJSON(parsed, () => {
          canvas.renderAll()
        })
      } catch (e) {
        console.error('Failed to load canvas JSON', e)
      }
    })

    // Throttle sending canvas state
    let timeout: any = null
    const sendState = () => {
      if (!socketRef.current) return
      if (!roomId) return
      if (timeout) return
      timeout = setTimeout(() => {
        timeout = null
        const json = canvas.toJSON()
        socketRef.current.emit('canvas:draw', { room: roomId, data: json })
      }, 300)
    }

    canvas.on('path:created', sendState)
    canvas.on('object:added', sendState)
    canvas.on('object:modified', sendState)

    const onResize = () => {
      canvas.setWidth(window.innerWidth * 0.9)
      canvas.setHeight(window.innerHeight * 0.7)
      canvas.renderAll()
    }
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      canvas.dispose()
      socketRef.current.disconnect()
    }
  }, [roomId])

  const toggleDrawing = () => {
    if (!fabricRef.current) return
    const canvas = fabricRef.current
    canvas.isDrawingMode = !canvas.isDrawingMode
    setDrawing(canvas.isDrawingMode)
  }

  const clearCanvas = () => {
    if (!fabricRef.current) return
    fabricRef.current.clear()
    fabricRef.current.backgroundColor = '#fff'
    // broadcast
    if (socketRef.current && roomId) {
      const json = fabricRef.current.toJSON()
      socketRef.current.emit('canvas:draw', { room: roomId, data: json })
    }
  }

  const generateAIImage = async () => {
    try {
      const res = await axios.post(`${SOCKET_URL}/api/generate`, { prompt: 'A colorful abstract background' })
      const { image } = res.data
      // add image to canvas
      fabric.Image.fromURL(image, (img) => {
        img.scaleToWidth(400)
        img.left = 50
        img.top = 50
        fabricRef.current?.add(img)
        const json = fabricRef.current?.toJSON()
        socketRef.current.emit('canvas:draw', { room: roomId, data: json })
      })
    } catch (e) {
      console.error('AI generate failed', e)
      alert('AI generate failed — check server logs')
    }
  }

  const exportPNG = () => {
    if (!fabricRef.current) return
    const dataUrl = fabricRef.current.toDataURL({ format: 'png', multiplier: 2 })
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = 'canvas.png'
    a.click()
  }

  const createRoom = () => {
    const id = (globalThis as any).crypto?.randomUUID?.() || Date.now().toString(36)
    setRoomId(id)
    setJoined(true)
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('join', id)
    }
  }

  const joinRoom = () => {
    if (!roomId) return alert('Enter room id to join')
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('join', roomId)
      setJoined(true)
    }
  }

  const saveCanvas = async () => {
    if (!fabricRef.current) return
    try {
      const canvasJson = fabricRef.current.toJSON()
      const res = await axios.post(`${SOCKET_URL}/api/save`, { canvas: canvasJson })
      const { id } = res.data
      alert(`Saved canvas as id: ${id}`)
    } catch (e) {
      console.error('save failed', e)
      alert('Save failed')
    }
  }

  const loadCanvas = async () => {
    const id = loadId.trim()
    if (!id) return alert('Enter id to load')
    try {
      const res = await axios.get(`${SOCKET_URL}/api/load/${id}`)
      const { canvas } = res.data
      if (fabricRef.current) {
        fabricRef.current.loadFromJSON(canvas, () => {
          fabricRef.current?.renderAll()
        })
        setRoomId(id)
        setJoined(true)
        if (socketRef.current && socketRef.current.connected) {
          socketRef.current.emit('join', id)
          // broadcast loaded state to others in the room
          socketRef.current.emit('canvas:draw', { room: id, data: canvas })
        }
      }
    } catch (e) {
      console.error('load failed', e)
      alert('Load failed — not found?')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ marginBottom: 12 }}>
        <button onClick={toggleDrawing}>{drawing ? 'Disable' : 'Enable'} drawing</button>
        <button onClick={generateAIImage} style={{ marginLeft: 8 }}>Generate image (AI stub)</button>
        <button onClick={clearCanvas} style={{ marginLeft: 8 }}>Clear</button>
        <button onClick={exportPNG} style={{ marginLeft: 8 }}>Export PNG</button>
        <button onClick={saveCanvas} style={{ marginLeft: 8 }}>Save</button>
      </div>

      <div style={{ marginBottom: 12 }}>
        <input placeholder="room id" value={roomId} onChange={(e) => setRoomId(e.target.value)} />
        <button onClick={createRoom} style={{ marginLeft: 8 }}>New room</button>
        <button onClick={joinRoom} style={{ marginLeft: 8 }} disabled={!roomId}>Join room</button>
      </div>

      <div style={{ marginBottom: 12 }}>
        <input placeholder="load id" value={loadId} onChange={(e) => setLoadId(e.target.value)} />
        <button onClick={loadCanvas} style={{ marginLeft: 8 }}>Load by id</button>
      </div>

      <canvas id="c" ref={canvasRef} style={{ border: '1px solid #ccc' }} />

      <div style={{ marginTop: 8 }}>
        {joined ? <span>Joined room: {roomId}</span> : <span style={{ color: '#888' }}>Not joined to a room</span>}
      </div>
    </div>
  )
}
