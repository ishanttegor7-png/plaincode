# PlainCode MCP Server (`plaincode-mcp`)

PlainCode IDE ka **local MCP server**. Isse koi bhi AI agent (Gemini CLI, Antigravity, Claude, Cursor, Copilot, Codex...) tumhare Hinglish PlainCode ko code mein badal sakta hai, chala sakta hai, samjha sakta hai, aur tumhare workspace ki files sambhal sakta hai.

- 100% offline, **koi API key nahi, koi paid service nahi**
- Wahi transpiler use karta hai jo web app mein hai (`../src/transpiler.js`)
- Do mode: **stdio** (default, zyada tar clients ke liye) aur **Streamable HTTP** (jin clients ko URL chahiye)

---

## Tools

| Tool | Kya karta hai |
|---|---|
| `transpile` | PlainCode (Hinglish) → `html` / `python` / `javascript` / `cpp` / `java`. Code + warnings deta hai. |
| `run` | Python (`python3`) ya JavaScript (`node`) chalata hai, timeout ke saath (default 10s, max 60s). stdout/stderr deta hai. `source` (PlainCode) do ya ready `code`. HTML ho to HTML wapas deta hai (chalata nahi). C++/Java abhi run nahi hote. |
| `explain` | Offline Hinglish explanation (web app jaisa, bina API key). |
| `style_guide` | Supported phrases, har language ke rules, samples, common mistakes. |
| `list_files` | Workspace ki files list karta hai (`node_modules`, `.git` skip). |
| `read_file` | Workspace ki text file padhta hai. |
| `write_file` | File banata / overwrite karta hai (folders khud ban jaate hain). |
| `delete_file` | File (ya khaali folder) delete karta hai. |
| `export_zip` | Workspace (ya ek folder) ko `.zip` bana ke workspace mein save karta hai. |

**Workspace root:** file tools sirf ek folder ke andar kaam karte hain — `PLAINCODE_ROOT` env (ya `--root <folder>`), warna jis folder se server start hua. `../`, absolute path (`/etc/...`) aur bahar jaane wale symlink **block** hote hain.

---

## Termux mein install (sirf phone se)

> Note: yeh steps Termux ke liye likhe gaye hain, lekin **Termux mein khud test nahi kiye gaye** — test sirf Linux sandbox mein hua (neeche dekho).

```bash
# 1. Zaroori packages
pkg update
pkg install nodejs git python

# 2. Repo clone
cd $HOME
git clone https://github.com/ishanttegor7-png/plaincode.git

# 3. MCP server ki dependencies
cd plaincode/mcp
npm install

# 4. Check karo (help dikhna chahiye)
node server.js --help

# 5. Apne code ke liye ek workspace folder
mkdir -p $HOME/plaincode-workspace
```

Apna pura path dekhne ke liye: `echo $HOME` → Termux mein yeh hota hai `/data/data/com.termux/files/home`.
Neeche ke config mein yahi **absolute path** daalna hai (JSON files `$HOME` khud nahi samajhti).

So server ka path: `/data/data/com.termux/files/home/plaincode/mcp/server.js`

### (Optional) `plaincode-mcp` command banana

```bash
cd $HOME/plaincode
npm install
npm install -g .
plaincode-mcp --help
```

Iske baad config mein `"command": "plaincode-mcp"` likh sakte ho (path ki jhanjhat nahi). Agar client ko command na mile, to `node` + full path wala tareeka use karo.

### (Optional) Bina clone ke, seedha GitHub se

```bash
npx -y github:ishanttegor7-png/plaincode#main --help
```

Yeh GitHub se download karke `plaincode-mcp` chalata hai (pehli baar thoda time lagta hai, internet chahiye).

---

## Server chalana

```bash
# stdio (default) — client khud start karta hai, tumhe manually chalane ki zarurat nahi
node $HOME/plaincode/mcp/server.js

# HTTP mode — URL: http://127.0.0.1:3333/mcp
PLAINCODE_ROOT=$HOME/plaincode-workspace node $HOME/plaincode/mcp/server.js --http --port 3333
```

HTTP mode default mein sirf `127.0.0.1` (yahi phone) par sunta hai. `--host 0.0.0.0` mat karna jab tak samajh na ho — phir network par koi bhi tumhari files padh/likh sakta hai.
HTTP mode mein server ko ek alag Termux session mein chalte rehna chahiye (Termux mein naya session: left side se swipe → New session).

---

## Client config snippets

Neeche `P` = `/data/data/com.termux/files/home` (Termux). PC par ho to apna path daalo.

### ✅ Kya test hua, kya sirf likha gaya

| Client | Status |
|---|---|
| Official MCP SDK client (stdio + Streamable HTTP) | ✅ **Tested** (sandbox, `npm test`, 24 checks pass) |
| `npm install -g` (local folder + tarball) aur `plaincode-mcp --help` | ✅ Tested (sandbox) |
| `npx -y github:ishanttegor7-png/plaincode#main` | ✅ Tested (sandbox, push ke baad) |
| Gemini CLI, Antigravity, Claude Desktop, Claude Code, Cursor, VS Code/Copilot, Windsurf, Cline, Codex CLI | 📄 Sirf documented — in apps mein test **nahi** hua. Inke docs ke format ke hisaab se likha hai; app ka version alag ho to field names thode alag ho sakte hain. |
| Termux (Android) | 📄 Documented, test nahi hua |

### Gemini CLI — `~/.gemini/settings.json`

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/data/data/com.termux/files/home/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/data/data/com.termux/files/home/plaincode-workspace" }
    }
  }
}
```

HTTP mode ke liye (server pehle se `--http` par chal raha ho):

```json
{ "mcpServers": { "plaincode": { "httpUrl": "http://127.0.0.1:3333/mcp" } } }
```

Gemini CLI mein `/mcp` likh ke check karo ki `plaincode` ke tools dikh rahe hain.

### Google Antigravity — `mcp_config.json`

Antigravity mein: Agent panel → `...` → **MCP Servers** → **Manage MCP Servers** → **View raw config**. Wahan:

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/data/data/com.termux/files/home/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/data/data/com.termux/files/home/plaincode-workspace" }
    }
  }
}
```

HTTP: `{ "mcpServers": { "plaincode": { "serverUrl": "http://127.0.0.1:3333/mcp" } } }`

### Claude Desktop — `claude_desktop_config.json`

(Claude Desktop sirf Mac/Windows par hai, Android par nahi.)

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/ABSOLUTE/PATH/plaincode-workspace" }
    }
  }
}
```

### Claude Code (CLI)

```bash
# stdio
claude mcp add plaincode -e PLAINCODE_ROOT=$HOME/plaincode-workspace -- node $HOME/plaincode/mcp/server.js

# HTTP
claude mcp add --transport http plaincode http://127.0.0.1:3333/mcp
```

(Yahan shell khud `$HOME` badal deta hai, isliye `$HOME` chal jaata hai.)

### Cursor — `~/.cursor/mcp.json` (ya project mein `.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/ABSOLUTE/PATH/plaincode-workspace" }
    }
  }
}
```

HTTP: `{ "mcpServers": { "plaincode": { "url": "http://127.0.0.1:3333/mcp" } } }`

### VS Code / GitHub Copilot — `.vscode/mcp.json`

```json
{
  "servers": {
    "plaincode": {
      "type": "stdio",
      "command": "node",
      "args": ["/ABSOLUTE/PATH/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "${workspaceFolder}" }
    }
  }
}
```

HTTP: `{ "servers": { "plaincode": { "type": "http", "url": "http://127.0.0.1:3333/mcp" } } }`

### Windsurf — `~/.codeium/windsurf/mcp_config.json`

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/ABSOLUTE/PATH/plaincode-workspace" }
    }
  }
}
```

HTTP: `{ "mcpServers": { "plaincode": { "serverUrl": "http://127.0.0.1:3333/mcp" } } }`

### Cline — `cline_mcp_settings.json` (Cline → MCP Servers → Configure)

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/ABSOLUTE/PATH/plaincode-workspace" },
      "disabled": false
    }
  }
}
```

HTTP: `{ "mcpServers": { "plaincode": { "type": "streamableHttp", "url": "http://127.0.0.1:3333/mcp" } } }`

### OpenAI Codex CLI — `~/.codex/config.toml`

```toml
[mcp_servers.plaincode]
command = "node"
args = ["/data/data/com.termux/files/home/plaincode/mcp/server.js"]

[mcp_servers.plaincode.env]
PLAINCODE_ROOT = "/data/data/com.termux/files/home/plaincode-workspace"
```

HTTP (naye Codex versions):

```toml
[mcp_servers.plaincode]
url = "http://127.0.0.1:3333/mcp"
```

### Generic stdio client

```json
{
  "mcpServers": {
    "plaincode": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/plaincode/mcp/server.js"],
      "env": { "PLAINCODE_ROOT": "/ABSOLUTE/PATH/plaincode-workspace" }
    }
  }
}
```

Ya global install ke baad: `"command": "plaincode-mcp"`, `"args": []`.
Ya bina clone: `"command": "npx"`, `"args": ["-y", "github:ishanttegor7-png/plaincode#main"]`.

### Generic HTTP client

1. Server chalao: `PLAINCODE_ROOT=$HOME/plaincode-workspace node $HOME/plaincode/mcp/server.js --http --port 3333`
2. Client mein URL: `http://127.0.0.1:3333/mcp` (transport: Streamable HTTP)

---

## Example: agent se kya bolein

- "plaincode transpile karo: `ek heading banao 'Namaste'` html mein"
- "yeh PlainCode python mein run karo: `x = 5 rakho` / `agar x 3 se bada hai to print karo 'bada hai'`" → output: `bada hai`
- "workspace mein `scripts/demo.plain` file banao"
- "pura workspace zip kar do"

---

## Test (developer ke liye)

```bash
cd plaincode/mcp
npm install
npm test        # SDK client: stdio + HTTP, har tool + path traversal check
cd .. && node --test tests/*.test.mjs   # web app transpiler tests
```

## Limits

- `run` sirf Python aur JavaScript chalata hai. C++/Java ka code milta hai, run nahi hota.
- `run` sandbox nahi hai: code tumhare phone par tumhare user ki permission se chalta hai (temp folder mein, timeout ke saath). Anjaan code mat chalao.
- `read_file` max 2 MB, sirf text (UTF-8). Output 100 KB tak.
- HTTP mode stateless hai (koi login/auth nahi) — isliye sirf `127.0.0.1` par rakho.
- `explain` offline rule-based hai (simple). Deep AI explanation web app ke BYOK feature mein hai.
- Node 20+ chahiye (Termux ka `nodejs` package naya hota hai).
