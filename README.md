# NEXUS AI — Gemini Chatbot

Full-stack AI chatbot powered by Google Gemini with **persistent session history** stored in SQLite.

## 📁 Project Structure
```
nexus-ai/
├── server.js          ← Express backend (Gemini API handled here)
├── .env               ← 🔑 Put your API key here
├── package.json
├── data/
│   └── nexus.db       ← SQLite database (auto-created)
└── public/
    └── index.html     ← Frontend UI
```

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Add your Gemini API key
Edit `.env`:
```
GEMINI_API_KEY=your_actual_key_here
PORT=3000
```
Get your free key at: https://aistudio.google.com/app/apikey

### 3. Run the server
```bash
npm start
# or for auto-reload during development:
npm run dev
```

### 4. Open the app
Navigate to → **http://localhost:3000**

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/status` | Server health + stats |
| GET | `/api/sessions` | List all sessions |
| POST | `/api/sessions` | Create new session |
| GET | `/api/sessions/:id` | Get session + messages |
| DELETE | `/api/sessions/:id` | Delete session |
| POST | `/api/chat` | Send message (auto-saves) |

## ✨ Features
- 🔒 API key is **server-side only** — never exposed to the browser
- 💾 All sessions & messages **saved in SQLite** permanently
- 🔄 Full conversation history sent with every request for context
- 🤖 Supports Gemini 2.0 Flash, 1.5 Flash & 1.5 Pro
- 🎨 Sci-fi themed UI with particle animations
- 📋 Copy AI responses with one click
- ⏱ Relative timestamps on sessions
