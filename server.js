// ══════════════════════════════════════════════════════════════
//  NEXUS AI — Backend Server  v3.0
//  Node.js + Express + MongoDB Atlas (Mongoose) + Google Gemini API
// ══════════════════════════════════════════════════════════════

require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const crypto   = require('crypto');
const { v4: uuidv4 } = require('uuid');
const mongoose = require('mongoose');

const app  = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MONGODB_URI    = process.env.MONGODB_URI;

// ── Middleware ──────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ══════════════════════════════════════════════════════════════
//  MONGODB ATLAS CONNECTION
// ══════════════════════════════════════════════════════════════

mongoose.connect(MONGODB_URI, { dbName: 'nexus-ai' })
  .then(() => console.log('  MongoDB : ✓ Connected to Atlas'))
  .catch(err => { console.error('  MongoDB : ✗ Connection failed —', err.message); process.exit(1); });

// ── Mongoose Schemas & Models ───────────────────────────────────

const userSchema = new mongoose.Schema({
  id:           { type: String, default: uuidv4, unique: true },
  username:     { type: String, required: true },
  email:        { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  created_at:   { type: String, default: () => new Date().toISOString() }
});

const tokenSchema = new mongoose.Schema({
  token:      { type: String, required: true, unique: true },
  userId:     { type: String, required: true },
  created_at: { type: String, default: () => new Date().toISOString() }
});

const sessionSchema = new mongoose.Schema({
  id:         { type: String, required: true, unique: true },
  title:      { type: String, default: 'New Session' },
  model:      { type: String, default: 'gemini-2.5-flash' },
  userId:     { type: String, required: true },
  created_at: { type: String, default: () => new Date().toISOString() },
  updated_at: { type: String, default: () => new Date().toISOString() }
});

const messageSchema = new mongoose.Schema({
  id:         { type: String, default: () => uuidv4() },
  session_id: { type: String, required: true },
  role:       { type: String, enum: ['user', 'assistant'], required: true },
  content:    { type: String, required: true },
  created_at: { type: String, default: () => new Date().toISOString() }
});

const User    = mongoose.model('User',    userSchema);
const Token   = mongoose.model('Token',   tokenSchema);
const Session = mongoose.model('Session', sessionSchema);
const Message = mongoose.model('Message', messageSchema);

// ── Helpers ─────────────────────────────────────────────────────

const now = () => new Date().toISOString();
const hashPassword = (pwd) => crypto.createHash('sha256').update(pwd).digest('hex');

// ══════════════════════════════════════════════════════════════
//  DB LAYER  (async/await, mirrors old sync db.* API)
// ══════════════════════════════════════════════════════════════

const db = {
  async createUser(username, email, passwordHash) {
    const id   = uuidv4();
    const user = await User.create({ id, username, email, passwordHash });
    return { id: user.id, username: user.username, email: user.email };
  },
  async getUserByEmail(email) {
    return User.findOne({ email: email.toLowerCase() }).lean();
  },
  async createToken(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    await Token.create({ token, userId });
    return token;
  },
  async getUserByToken(token) {
    const t = await Token.findOne({ token }).lean();
    if (!t) return null;
    const user = await User.findOne({ id: t.userId }).lean();
    if (!user) return null;
    return { id: user.id, username: user.username, email: user.email };
  },
  async deleteToken(token) {
    await Token.deleteOne({ token });
  },
  async getSessions(userId) {
    return Session.find({ userId }).sort({ updated_at: -1 }).lean();
  },
  async getSession(id, userId) {
    return Session.findOne({ id, userId }).lean();
  },
  async createSession(id, title, model, ts, userId) {
    return Session.create({ id, title, model, userId, created_at: ts, updated_at: ts });
  },
  async updateSession(id, fields) {
    await Session.updateOne({ id }, { $set: fields });
  },
  async deleteSession(id, userId) {
    await Session.deleteOne({ id, userId });
    await Message.deleteMany({ session_id: id });
  },
  async getMessages(sid) {
    return Message.find({ session_id: sid }).sort({ created_at: 1 }).lean();
  },
  async addMessage(sid, role, content, ts) {
    return Message.create({ id: uuidv4(), session_id: sid, role, content, created_at: ts });
  },
  async totalSessions() { return Session.countDocuments(); },
  async totalMessages()  { return Message.countDocuments(); }
};

// ── Gemini API call ─────────────────────────────────────────────
async function callGemini(model, history) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
  const res  = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: history.map(m => ({
        role:  m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      })),
      generationConfig: { temperature: 0.9, maxOutputTokens: 4096, topK: 40, topP: 0.95 },
      safetySettings: [
        { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
      ]
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');
  return text;
}

// ══════════════════════════════════════════════════════════════
//  ROUTES
// ══════════════════════════════════════════════════════════════

// ── Auth Middleware ──────────────────────────────────────────────
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.split(' ')[1];
  const user  = await db.getUserByToken(token);
  if (!user) return res.status(401).json({ error: 'Invalid or expired token' });
  req.user = user;
  next();
}

// ── Register ─────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: 'All fields required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password min 6 chars' });
    if (await db.getUserByEmail(email)) return res.status(400).json({ error: 'Email already registered' });

    const user  = await db.createUser(username, email, hashPassword(password));
    const token = await db.createToken(user.id);
    res.json({ user, token });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Login ─────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const user = await db.getUserByEmail(email);
    if (!user || user.passwordHash !== hashPassword(password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const safeUser = { id: user.id, username: user.username, email: user.email };
    const token    = await db.createToken(user.id);
    res.json({ user: safeUser, token });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Logout ────────────────────────────────────────────────────────
app.post('/api/auth/logout', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      await db.deleteToken(authHeader.split(' ')[1]);
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Me ────────────────────────────────────────────────────────────
app.get('/api/auth/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const user = await db.getUserByToken(authHeader.split(' ')[1]);
    if (!user) return res.status(401).json({ error: 'Invalid token' });
    res.json({ user });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Status ────────────────────────────────────────────────────────
app.get('/api/status', async (req, res) => {
  const keyConfigured = !!(GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here');
  const dbConnected   = mongoose.connection.readyState === 1;
  res.json({
    status: 'online',
    keyConfigured,
    dbConnected,
    sessionCount: await db.totalSessions(),
    messageCount: await db.totalMessages()
  });
});

// ── Sessions ──────────────────────────────────────────────────────
app.get('/api/sessions', requireAuth, async (req, res) => {
  try {
    const sessions = await db.getSessions(req.user.id);
    const result   = await Promise.all(sessions.map(async s => {
      const msgs = await db.getMessages(s.id);
      return { ...s, messageCount: msgs.length, lastMessage: msgs.length ? msgs[msgs.length-1].content.substring(0,60) : null };
    }));
    res.json({ sessions: result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sessions', requireAuth, async (req, res) => {
  try {
    let { model = 'gemini-2.5-flash' } = req.body;
    if (model === 'gemini-1.5-flash') model = 'gemini-2.5-flash';
    if (model === 'gemini-1.5-pro')   model = 'gemini-2.5-pro';
    const id      = uuidv4(), ts = now();
    const session = await db.createSession(id, 'New Session', model, ts, req.user.id);
    res.json({ session: { ...session.toObject?.() ?? session, messageCount: 0 } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/sessions/:id', requireAuth, async (req, res) => {
  try {
    const session = await db.getSession(req.params.id, req.user.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    res.json({ session, messages: await db.getMessages(req.params.id) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sessions/:id', requireAuth, async (req, res) => {
  try { await db.deleteSession(req.params.id, req.user.id); res.json({ success: true }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Chat ──────────────────────────────────────────────────────────
app.post('/api/chat', requireAuth, async (req, res) => {
  let { session_id, message, model = 'gemini-2.5-flash' } = req.body;

  if (model === 'gemini-1.5-flash') model = 'gemini-2.5-flash';
  if (model === 'gemini-1.5-pro')   model = 'gemini-2.5-pro';

  if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your_gemini_api_key_here')
    return res.status(500).json({ error: 'GEMINI_API_KEY not set in .env — restart after adding it.' });
  if (!session_id)      return res.status(400).json({ error: 'session_id is required' });
  if (!message?.trim()) return res.status(400).json({ error: 'message cannot be empty' });

  const session = await db.getSession(session_id, req.user.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  try {
    const userTs = now();
    await db.addMessage(session_id, 'user', message.trim(), userTs);

    const history = (await db.getMessages(session_id)).map(m => ({ role: m.role, content: m.content }));
    const reply   = await callGemini(model, history);

    const aiTs  = now();
    const aiMsg = await db.addMessage(session_id, 'assistant', reply, aiTs);

    await db.updateSession(session_id, {
      updated_at: now(),
      title: session.title === 'New Session' ? message.trim().substring(0, 50) : session.title
    });

    res.json({ reply, assistantMessage: aiMsg });
  } catch (err) {
    console.error('[Gemini Error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Catch-all → SPA ──────────────────────────────────────────────
app.get('*', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

// ── Start ─────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`\n  ╔══════════════════════════════════════╗`);
  console.log(`  ║   NEXUS AI  —  Server Started  v3.0  ║`);
  console.log(`  ║   http://localhost:${PORT}              ║`);
  console.log(`  ╚══════════════════════════════════════╝\n`);
  const keySet = GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here';
  console.log(`  API Key  : ${keySet ? '✓ Configured' : '✗ NOT SET — edit .env!'}`);
  console.log(`  Database : MongoDB Atlas\n`);
});
