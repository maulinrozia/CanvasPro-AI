# CanvasPro-AI — MVP scaffold

This repository contains an initial MVP scaffold for CanvasPro-AI: a Canva-like web application featuring a collaborative canvas editor, a simple AI image-generation stub, and real-time sync via Socket.IO.

What's included
- web/: Next.js (TypeScript) frontend using Fabric.js for canvas editing and socket.io-client for real-time collaboration.
- server/: Express + Socket.IO backend with a /api/generate endpoint that returns a placeholder AI-generated image (data URL) and broadcasts canvas events for collaboration.
- docker-compose.yml to run both services together.

Quick start (local)
1. Start the server:
   cd server
   npm install
   npm run dev

2. Start the web frontend:
   cd web
   npm install
   npm run dev

Open http://localhost:3000 and open the page in two browsers to see real-time collaboration.

What I changed in this update
- Added room-based collaboration: clients can create or join a room so updates are scoped to a specific canvas session.
- Added server-side save (/api/save) and load (/api/load/:id) endpoints that persist canvas JSON to server/data.
- Updated the frontend to create/join rooms, save/load canvases by id, and include the room id when broadcasting canvas updates.

Next steps you might want
- Add authentication + access control for rooms.
- Persist canvases to a database instead of the filesystem.
- Replace the AI stub with a real image-generation model/service.
- Add richer editing tools (text, layers, assets panel), history/undo, and permissions.
