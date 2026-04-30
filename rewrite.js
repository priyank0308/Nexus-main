const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

// 1. Update :root
html = html.replace(/:root\s*\{[\s\S]*?\}/, `:root {
  --bg:        #020617;
  --surface:   rgba(255, 255, 255, 0.03);
  --panel:     #0f172a;
  --panel2:    #1e293b;
  --border:    rgba(255, 255, 255, 0.1);
  --border2:   rgba(255, 255, 255, 0.15);
  --accent:    #2563eb;
  --accent2:   #60a5fa;
  --accent3:   #3b82f6;
  --glow:      rgba(37, 99, 235, 0.2);
  --glow-str:  rgba(37, 99, 235, 0.4);
  --text:      #f8fafc;
  --text2:     #cbd5e1;
  --text3:     #94a3b8;
  --danger:    #ef4444;
  --warn:      #f59e0b;
}`);

// 2. Update Layout CSS
html = html.replace(/\.app-body\s*\{[\s\S]*?\}/, `.app-body {
  position: relative; z-index: 5;
  flex: 1; display: flex; justify-content: center; overflow: hidden;
  padding: 0 20px;
}`);

// Remove .sidebar and its contents from CSS
html = html.replace(/\/\*\s*═══════════════ SIDEBAR ═══════════════\s*\*\/[\s\S]*?\/\*\s*═══════════════ CHAT AREA ═══════════════\s*\*\//, 
`.history-modal {
  position: fixed; inset: 0; z-index: 600;
  display: flex; align-items: center; justify-content: center;
  background: rgba(2, 6, 23, 0.85); backdrop-filter: blur(12px);
  transition: opacity .3s; opacity: 0; pointer-events: none;
}
.history-modal.show { opacity: 1; pointer-events: auto; }
.history-content {
  width: 90%; max-width: 500px; max-height: 80vh;
  background: var(--panel); border: 1px solid var(--border); border-radius: 16px;
  display: flex; flex-direction: column; overflow: hidden;
}
.history-header {
  padding: 16px 20px; border-bottom: 1px solid var(--border);
  display: flex; justify-content: space-between; align-items: center;
  font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700;
}
.close-history { background: transparent; border: none; color: var(--text3); font-size: 20px; cursor: pointer; }
.session-list { flex: 1; overflow-y: auto; padding: 12px; }
.session-item {
  padding: 12px; border-radius: 10px; cursor: pointer; border: 1px solid transparent; margin-bottom: 6px;
  transition: all .2s; position: relative; background: var(--surface);
}
.session-item:hover { border-color: var(--border2); }
.session-item.active { background: rgba(37,99,235,.1); border-color: var(--accent); }
.session-title { font-size: 14px; font-weight: 500; margin-bottom: 4px; }
.session-meta { display: flex; gap: 8px; font-size: 11px; color: var(--text3); }
.session-delete { position: absolute; right: 12px; top: 12px; color: var(--danger); background: transparent; border: none; cursor: pointer; opacity: 0; }
.session-item:hover .session-delete { opacity: 1; }

/* ═══════════════ CHAT AREA ═══════════════ */`);

html = html.replace(/\.chat-area\s*\{[\s\S]*?\}/, `.chat-area {
  flex: 1; display: flex; flex-direction: column; overflow: hidden;
  width: 100%; max-width: 900px;
}`);

html = html.replace(/\.input-zone\s*\{[\s\S]*?\}/, `.input-zone {
  padding: 16px 0 24px;
  background: transparent; border: none;
}
.input-box {
  display: flex; align-items: flex-end; gap: 12px;
  background: rgba(30, 41, 59, 0.7); backdrop-filter: blur(20px);
  border: 1px solid var(--border2);
  border-radius: 20px;
  padding: 14px 18px;
  transition: border-color .25s, box-shadow .25s;
}`);

// 3. Update DOM structure
// Replace Header
let headerStart = html.indexOf('<header class="fade-in-up"');
let headerEnd = html.indexOf('</header>') + 9;
let newHeader = `<header class="fade-in-up" style="animation-delay: 0.1s; border-bottom: 1px solid var(--border); background: rgba(2, 6, 23, 0.85);">
  <div class="brand">
    <div class="brand-ring"><div class="brand-core"></div></div>
    <div class="brand-text">
      <div class="brand-name">NEXUS</div>
    </div>
  </div>
  <div class="header-right">
    <button class="new-btn" onclick="toggleHistory()" style="background: transparent; border: 1px solid var(--border); box-shadow: none; color: var(--text); padding: 8px 12px; font-size: 11px;">
      📜 HISTORY
    </button>
    <button class="new-btn" onclick="createSession()" style="padding: 8px 16px; font-size: 11px;">
      + NEW CHAT
    </button>
    <div class="user-pill" id="user-pill" style="display:none">
      <div class="user-avatar">⬡</div>
      <span class="user-name" id="user-name-display">—</span>
    </div>
    <button class="logout-btn" id="logout-btn" style="display:none" onclick="handleLogout()">
      ⏻
    </button>
  </div>
</header>`;
html = html.substring(0, headerStart) + newHeader + html.substring(headerEnd);

// Replace Sidebar in DOM
html = html.replace(/<aside class="sidebar fade-in-up"[\s\S]*?<\/aside>/, `
  <!-- HISTORY MODAL -->
  <div class="history-modal" id="history-modal">
    <div class="history-content">
      <div class="history-header">
        <span>Chat History</span>
        <button class="close-history" onclick="toggleHistory()">×</button>
      </div>
      <div class="session-list" id="session-list">
        <div class="no-sessions">NO SESSIONS YET</div>
      </div>
    </div>
  </div>
`);

fs.writeFileSync('public/index.html', html);
console.log('HTML rewritten successfully.');
