const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

// Fix scrollbar width
html = html.replace('::-webkit-scrollbar { width: 3px; }', '::-webkit-scrollbar { width: 8px; }');

// App body
html = html.replace(/\.app-body\s*\{\s*position:\s*relative;\s*z-index:\s*5;\s*flex:\s*1;\s*display:\s*flex;\s*justify-content:\s*center;\s*overflow:\s*hidden;\s*padding:\s*0 20px;\s*\}/, 
`.app-body {
  position: relative; z-index: 5;
  flex: 1; display: flex; flex-direction: column; overflow: hidden;
  padding: 0;
}`);

// Chat area
html = html.replace(/\.chat-area\s*\{\s*flex:\s*1;\s*display:\s*flex;\s*flex-direction:\s*column;\s*overflow:\s*hidden;\s*width:\s*100%;\s*max-width:\s*900px;\s*\}/, 
`.chat-area {
  flex: 1; display: flex; flex-direction: column; overflow: hidden;
  width: 100%; max-width: none;
}`);

// Messages
html = html.replace(/#messages\s*\{\s*flex:\s*1;\s*overflow-y:\s*auto;\s*padding:\s*32px 48px;\s*display:\s*flex;\s*flex-direction:\s*column;\s*gap:\s*24px;\s*scroll-behavior:\s*smooth;\s*\}/, 
`#messages {
  flex: 1; overflow-y: auto;
  padding: 32px 20px;
  display: flex; flex-direction: column; align-items: center; gap: 24px;
  scroll-behavior: smooth;
}`);

// Msg group
html = html.replace('.msg-group { display: flex; gap: 14px; animation: riseIn .3s ease both; }', 
'.msg-group { display: flex; gap: 14px; animation: riseIn .3s ease both; width: 100%; max-width: 900px; }');

// Input zone duplication fix
let inputZoneRe = /\/\*\s*═══════════════ INPUT ZONE ═══════════════\s*\*\/\s*\.input-zone\s*\{[\s\S]*?#chat-input/m;
let fixedInputZone = `/* ═══════════════ INPUT ZONE ═══════════════ */
    .input-zone {
      padding: 16px 20px 24px;
      background: transparent; border: none;
      width: 100%; max-width: 940px; align-self: center;
    }
    .input-box {
      display: flex; align-items: flex-end; gap: 12px;
      background: rgba(30, 41, 59, 0.7); backdrop-filter: blur(20px);
      border: 1px solid var(--border2);
      border-radius: 20px;
      padding: 14px 18px;
      transition: border-color .25s, box-shadow .25s;
    }
    .input-box:focus-within {
      border-color: var(--accent2);
      box-shadow: 0 0 0 3px rgba(37,99,235,0.1), 0 4px 20px rgba(0,0,0,0.05);
    }
    #chat-input`;
html = html.replace(inputZoneRe, fixedInputZone);

fs.writeFileSync('public/index.html', html);
console.log('Fixed scrollbar layout');
