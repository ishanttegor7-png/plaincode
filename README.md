# PlainCode IDE

**100% Open-Source (MIT), Client-Side, Adaptive PWA IDE** where developers and learners write code in **Plain English or Hinglish** (`agar`, `warna`, `jabtak`, `dikhao`, `kaam`, `list`) and get instant target code + live execution directly inside their browser—with **zero server storage or backend database**.

---

## Core Features

1. **Adaptive Laptop + Mobile PWA (`manifest.json` + `sw.js`)**
   - **Desktop / Laptop:** VS Code Dark+ 3-pane split layout (`Local Explorer` | `Monaco Editor` | `Translated Code + Live Preview / Output Terminal`) with draggable splitters.
   - **Mobile (`< 768px`):** Touch-friendly 3-tab layout (`Files` | `Editor` | `Run & Guide`) + sticky **1-Tap Quick Keyword Bar** (`agar`, `warna`, `dikhao`, `jabtak`, `kaam`, `list`, `{ }`, `( )`, `" "`) + PWA **Add to Home Screen** offline support.
   - **100% Local Device Storage:** Uses **IndexedDB** + Browser **File System Access API** (`Open Local Folder`, `Save to Disk`) with automatic fallback for mobile browsers.

2. **Language-First Selector & Offline Hybrid Transpiler**
   - Supports 5 target outputs from one editor:
     - `HTML/CSS/JS Website` (`.html`)
     - `Python` (`.py`)
     - `JavaScript` (`.js`)
     - `C++` (`.cpp`)
     - `Java` (`.java`)
   - **100% Offline Transpiler Engine:** Translates Hinglish and Plain English logic deterministically without any API key.
   - **Natural Hinglish phrases (v1.1):** Besides the keywords, everyday lines are understood offline:
     - Website: `ek heading banao 'Namaste'`, `ek button banao 'Click karo'`, `ek paragraph likho '...'`, `ek link banao 'Google' 'https://google.com'`, `ek list banao 'Chai, Samosa'`, `background neela karo`, `text ka rang safed karo`, `dark theme karo` (colours: neela, laal, hara, peela, kala, safed, narangi, gulabi, baingani, bhura, or English / `#hex`).
     - Python / JS / C++ / Java: `x = 5 rakho`, `x ko 5 rakho`, `print karo 'hi'`, `'hi' dikhao`, `agar x 3 se bada hai to print karo 'bada hai'`, `warna dikhao 'chhota'`, `1 se 10 tak { dikhao i }`, `1 se 5 tak loop chalao aur print karo`, `x badhao`.
     - One-line brace blocks (`agar x bada 3 { dikhao "bada hai" } warna { ... }`, `kaam add(a, b) { wapas a + b }`) become proper blocks — real indentation in Python.
   - **Clear warnings:** Any line the transpiler still does not understand is reported in the terminal as `Line N samajh nahi aayi: ... — Try: ...` (and skipped in Python/JS so the rest of the program still runs) instead of failing silently.
   - **Optional BYOK AI (`Explain Code`):** Bring your own free **Gemini**, **Groq**, or **OpenRouter** API key (stored strictly in your browser `localStorage`) to get Hinglish explanations of complex code. When a key is saved and some lines were not understood, an **AI se translate karo** button suggests PlainCode replacements (never required).

3. **In-App Virtual Localhost + Pyodide & JS Sandbox**
   - **Website Mode:** Compiles PlainCode Website DSL or raw HTML/CSS/JS and bundles workspace `.css`/`.js` files into a browser-internal **Blob URL Virtual Localhost** with **Desktop / Mobile (375px)** viewport toggle, **Auto-Refresh**, and **Fullscreen Modal**.
   - **Python Mode:** Runs live Python inside WebAssembly via **Pyodide**.
   - **JavaScript Mode:** Runs JS safely inside an isolated sandboxed iframe.
   - **1-Click ZIP Export:** Bundles your entire workspace + compiled `dist/` outputs via **JSZip**.

4. **Interactive Language Style Guide + Downloadable PDF**
   - Dedicated **Language Style Guide** tab with rules for all 5 languages, Hinglish keyword dictionary, live runnable examples, and **5 Common Mistakes** (Wrong vs Right).
   - **Style Guide PDF** button powered by **jsPDF** (with browser Print-to-PDF fallback offline).

5. **Future MCP-Ready Modular Core (`window.PlainCodeCore`)**
   - Exposes `listFiles`, `readFile`, `writeFile`, `deleteFile`, `createFolder`, `transpileCode`, `runPreview`, `exportZip`, `getLanguage`, `setLanguage`, and `getVersion` on `window.PlainCodeCore` with a live **MCP Ready** inspector badge in the top bar.

---

## Project Structure

```text
plaincode/
├── index.html                  # Adaptive IDE shell + modals
├── styles.css                  # VS Code Dark+ theme + responsive mobile layout
├── manifest.json               # PWA manifest
├── sw.js                       # Offline Service Worker
├── icons/                      # SVG & PNG PWA icons (192x192, 512x512)
├── src/
│   ├── app.js                  # IDE controller, Monaco setup & window.PlainCodeCore
│   ├── transpiler.js           # Offline Hinglish/Plain English -> 5-language transpiler
│   ├── storage.js              # IndexedDB + File System Access API local storage
│   ├── runners.js              # Virtual Localhost Blob URL, Pyodide, JS Sandbox & JSZip
│   ├── byok.js                 # Browser-only Gemini / Groq / OpenRouter BYOK client
│   └── guide.js                # Interactive Language Style Guide + jsPDF generator
├── tests/
│   ├── transpiler.test.mjs     # Node.js unit test suite
│   └── natural-hinglish.test.mjs # Natural Hinglish + brace-block tests (runs python3 on Python output)
├── mcp/
│   ├── server.js               # plaincode-mcp: local MCP server (stdio + Streamable HTTP)
│   ├── lib/core.js             # Node-side tools (reuses src/transpiler.js, byok.js offline explain, guide.js)
│   ├── test/client.test.mjs    # SDK client end-to-end test (stdio + HTTP)
│   └── README.md               # Termux steps + config for every MCP client
├── package.json                # ESM marker + `plaincode-mcp` bin (for npx / npm install -g)
├── LICENSE                     # MIT License
└── _headers                    # Security & cache headers for static deployment
```

---

## Local Setup & Development

Because PlainCode IDE is 100% client-side, you do not need any backend server or database. Just serve the folder over HTTP/HTTPS (required for ES modules and Service Worker):

```bash
git clone https://github.com/ishanttegor7-png/plaincode.git
cd plaincode

# Option 1: Python
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Open `http://localhost:8080` in Chrome, Edge, or your mobile browser.

### Running Tests

```bash
node --test tests/*.test.mjs
```

---

## `window.PlainCodeCore` (MCP-Ready API)

```js
// Read or modify workspace files programmatically
await window.PlainCodeCore.listFiles();
await window.PlainCodeCore.writeFile('scripts/demo.plain', 'dikhao "Hello MCP!"');

// Transpile & run
const out = window.PlainCodeCore.transpileCode('banau x = 5\ndikhao x * 2', 'python');
await window.PlainCodeCore.runPreview();

// Export complete workspace ZIP
await window.PlainCodeCore.exportZip('my-plaincode-app');
```

---

## 🤖 MCP Server (`plaincode-mcp`) — kisi bhi AI agent ke liye

PlainCode ab ek **real local MCP server** ke saath aata hai (`mcp/` folder). Gemini CLI, Google Antigravity, Claude Code, Cursor, VS Code Copilot, Windsurf, Cline, Codex CLI jaise agents isse PlainCode ko transpile, run (Python/JS), explain aur workspace files manage kar sakte hain. 100% offline, koi API key nahi.

Termux (phone) mein:

```bash
pkg install nodejs git python
git clone https://github.com/ishanttegor7-png/plaincode.git
cd plaincode/mcp && npm install
node server.js --help
```

- stdio (default): `node $HOME/plaincode/mcp/server.js`
- HTTP: `node $HOME/plaincode/mcp/server.js --http --port 3333` → `http://127.0.0.1:3333/mcp`

Tools: `transpile`, `run`, `explain`, `style_guide`, `list_files`, `read_file`, `write_file`, `delete_file`, `export_zip`.
Har client ka ready config (aur kya test hua) 👉 [mcp/README.md](mcp/README.md)

---

## License

MIT License — Designed & developed by **Tech Ishant**.
