#!/usr/bin/env node
/**
 * PlainCode MCP Server
 *   stdio (default):  plaincode-mcp
 *   Streamable HTTP:  plaincode-mcp --http [--port 3333] [--host 127.0.0.1]
 * Workspace root for file tools: env PLAINCODE_ROOT or --root <dir>, else current folder.
 */
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import * as core from './lib/core.js';

const HELP = `plaincode-mcp ${core.VERSION} — PlainCode (Hinglish) MCP server, offline, no API keys

Usage:
  plaincode-mcp                      stdio mode (default, for most MCP clients)
  plaincode-mcp --http               Streamable HTTP on http://127.0.0.1:3333/mcp
  plaincode-mcp --http --port 4000 --host 127.0.0.1

Options:
  --root <dir>   workspace folder for file tools (or env PLAINCODE_ROOT; default: current folder)
  --port <n>     HTTP port (default 3333, or env PORT)
  --host <h>     HTTP host (default 127.0.0.1 = only this phone/computer)
  --help         show this help
`;

function parseArgs(argv) {
  const opts = { http: false, port: Number(process.env.PORT) || 3333, host: '127.0.0.1', root: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--http') opts.http = true;
    else if (a === '--stdio') opts.http = false;
    else if (a === '--port') opts.port = Number(argv[++i]);
    else if (a === '--host') opts.host = String(argv[++i]);
    else if (a === '--root') opts.root = String(argv[++i]);
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

const LangEnum = z.enum(['html', 'python', 'javascript', 'cpp', 'java']);

function ok(data) {
  return { content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] };
}
function fail(err) {
  return { isError: true, content: [{ type: 'text', text: `Error: ${err && err.message ? err.message : String(err)}` }] };
}
function wrap(fn) {
  return async (args) => {
    try {
      return ok(await fn(args || {}));
    } catch (err) {
      return fail(err);
    }
  };
}

export function createServer() {
  const server = new McpServer({ name: 'plaincode', version: core.VERSION });

  server.registerTool('transpile', {
    title: 'Transpile PlainCode',
    description: 'Convert Hinglish / plain-English PlainCode into html, python, javascript, cpp or java. Returns generated code plus warnings for lines that were not understood.',
    inputSchema: {
      source: z.string().describe("PlainCode source, e.g. \"ek heading banao 'Namaste'\" or \"x = 5 rakho\""),
      language: LangEnum.default('python').describe('Target language')
    }
  }, wrap(({ source, language }) => core.transpile(source, language)));

  server.registerTool('run', {
    title: 'Run code',
    description: 'Run python (python3) or javascript (node) with a timeout and return stdout/stderr. Give PlainCode in "source" (it is transpiled first) or ready code in "code". For html the generated HTML is returned (not executed). cpp/java are not run.',
    inputSchema: {
      source: z.string().optional().describe('PlainCode source to transpile and run'),
      code: z.string().optional().describe('Already-transpiled code to run (used if source is empty)'),
      language: LangEnum.default('python'),
      timeoutSeconds: z.number().min(1).max(60).default(10).describe('Kill after this many seconds (1-60)'),
      stdin: z.string().optional().describe('Text given to the program as input')
    }
  }, wrap((args) => core.run(args)));

  server.registerTool('explain', {
    title: 'Explain PlainCode (offline)',
    description: 'Offline rule-based Hinglish explanation of PlainCode (same as the web app without an API key). Also returns the transpiled code.',
    inputSchema: {
      source: z.string(),
      language: LangEnum.default('python')
    }
  }, wrap(({ source, language }) => core.explain(source, language)));

  server.registerTool('style_guide', {
    title: 'PlainCode style guide',
    description: 'Supported PlainCode / Hinglish phrases, per-language rules, samples and common mistakes.',
    inputSchema: {
      language: LangEnum.optional().describe('Only this language guide (optional)')
    }
  }, wrap(({ language }) => core.styleGuide(language)));

  server.registerTool('list_files', {
    title: 'List workspace files',
    description: 'List files in the workspace root (PLAINCODE_ROOT). Skips node_modules and .git.',
    inputSchema: {
      dir: z.string().default('.').describe('Folder relative to the workspace root'),
      recursive: z.boolean().default(true)
    }
  }, wrap(({ dir, recursive }) => core.listFiles(dir, recursive)));

  server.registerTool('read_file', {
    title: 'Read workspace file',
    description: 'Read a UTF-8 text file inside the workspace root.',
    inputSchema: { path: z.string().describe('Path relative to the workspace root') }
  }, wrap(({ path }) => core.readFile(path)));

  server.registerTool('write_file', {
    title: 'Write workspace file',
    description: 'Create or overwrite a text file inside the workspace root (folders are created).',
    inputSchema: {
      path: z.string().describe('Path relative to the workspace root, e.g. scripts/demo.plain'),
      content: z.string()
    }
  }, wrap(({ path, content }) => core.writeFileSafe(path, content)));

  server.registerTool('delete_file', {
    title: 'Delete workspace file',
    description: 'Delete a file (or an empty folder) inside the workspace root.',
    inputSchema: { path: z.string() }
  }, wrap(({ path }) => core.deleteFile(path)));

  server.registerTool('export_zip', {
    title: 'Export workspace as ZIP',
    description: 'Zip the workspace (or a sub-folder) into a .zip file saved inside the workspace root.',
    inputSchema: {
      output: z.string().default('plaincode-export.zip').describe('Zip file path relative to the root'),
      dir: z.string().default('.').describe('Folder to zip, relative to the root')
    }
  }, wrap(({ output, dir }) => core.exportZip(output, dir)));

  return server;
}

async function startStdio() {
  const server = createServer();
  await server.connect(new StdioServerTransport());
  console.error(`[plaincode-mcp] stdio ready. Workspace root: ${core.getRoot()}`);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => {
      body += c;
      if (body.length > 5_000_000) { reject(new Error('Body too large')); req.destroy(); }
    });
    req.on('end', () => {
      if (!body) return resolve(undefined);
      try { resolve(JSON.parse(body)); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

async function startHttp({ port, host }) {
  const httpServer = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(`plaincode-mcp ${core.VERSION} running. MCP endpoint: /mcp\n`);
      return;
    }
    if (url.pathname !== '/mcp') {
      res.writeHead(404).end('Not found');
      return;
    }
    if (req.method !== 'POST') {
      // Stateless server: no SSE stream / sessions to resume.
      res.writeHead(405, { 'content-type': 'application/json', allow: 'POST' });
      res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null }));
      return;
    }
    let body;
    try {
      body = await readJson(req);
    } catch (_) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null }));
      return;
    }
    // Stateless mode: a fresh server + transport for every request.
    const server = createServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (err) {
      console.error('[plaincode-mcp] request error:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null }));
      }
    }
  });
  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, resolve);
  });
  console.error(`[plaincode-mcp] HTTP ready at http://${host}:${port}/mcp  Workspace root: ${core.getRoot()}`);
  if (host !== '127.0.0.1' && host !== 'localhost') {
    console.error('[plaincode-mcp] WARNING: not bound to localhost; anyone on your network can read/write the workspace.');
  }
  return httpServer;
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  process.stdout.write(HELP);
  process.exit(0);
}
if (opts.root) process.env.PLAINCODE_ROOT = opts.root;

if (opts.http) {
  startHttp(opts).catch((err) => {
    console.error('[plaincode-mcp] failed to start HTTP:', err.message);
    process.exit(1);
  });
} else {
  startStdio().catch((err) => {
    console.error('[plaincode-mcp] failed to start:', err);
    process.exit(1);
  });
}
