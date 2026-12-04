/**
 * End-to-end test: real MCP SDK client -> plaincode-mcp over stdio AND Streamable HTTP.
 * Run: cd mcp && npm test
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SERVER = process.env.PLAINCODE_MCP_SERVER || path.join(here, '..', 'server.js');
const EXPECTED = ['transpile', 'run', 'explain', 'style_guide', 'list_files', 'read_file', 'write_file', 'delete_file', 'export_zip'];

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`  ok - ${name}`);
}
const text = (r) => r.content.map((c) => c.text).join('\n');
const json = (r) => JSON.parse(text(r));

async function suite(label, client, root) {
  console.log(`\n# ${label}`);
  await check('lists all tools', async () => {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    for (const n of EXPECTED) assert.ok(names.includes(n), `missing tool ${n}`);
  });

  await check("transpile html: ek heading banao 'Namaste'", async () => {
    const r = json(await client.callTool({ name: 'transpile', arguments: { source: "ek heading banao 'Namaste'", language: 'html' } }));
    assert.match(r.code, /<h1 class="pc-heading">Namaste<\/h1>/);
    assert.deepEqual(r.warnings, []);
  });

  const pySrc = "x = 5 rakho\nagar x 3 se bada hai to print karo 'bada hai'";
  await check('transpile python (natural Hinglish)', async () => {
    const r = json(await client.callTool({ name: 'transpile', arguments: { source: pySrc, language: 'python' } }));
    assert.match(r.code, /x = 5/);
    assert.match(r.code, /if x > 3:/);
    assert.deepEqual(r.warnings, []);
  });

  await check('run python from PlainCode -> stdout "bada hai"', async () => {
    const r = json(await client.callTool({ name: 'run', arguments: { source: pySrc, language: 'python' } }));
    assert.equal(r.ran, true, JSON.stringify(r));
    assert.equal(r.exitCode, 0, r.stderr);
    assert.equal(r.stdout.trim(), 'bada hai');
  });

  await check('run javascript from PlainCode', async () => {
    const r = json(await client.callTool({ name: 'run', arguments: { source: pySrc, language: 'javascript' } }));
    assert.equal(r.exitCode, 0, r.stderr);
    assert.equal(r.stdout.trim(), 'bada hai');
  });

  await check('run timeout kills infinite loop', async () => {
    const r = json(await client.callTool({ name: 'run', arguments: { code: 'while True:\n    pass\n', language: 'python', timeoutSeconds: 1 } }));
    assert.equal(r.timedOut, true);
  });

  await check('run html returns html', async () => {
    const r = json(await client.callTool({ name: 'run', arguments: { source: "ek heading banao 'Namaste'", language: 'html' } }));
    assert.equal(r.ran, false);
    assert.match(r.html, /Namaste/);
  });

  await check('explain (offline Hinglish)', async () => {
    const r = json(await client.callTool({ name: 'explain', arguments: { source: 'banau x = 5\ndikhao x', language: 'python' } }));
    assert.match(r.explanation, /Offline Hinglish Summary/);
    assert.match(r.explanation, /variable/);
  });

  await check('style_guide (all + python)', async () => {
    const all = json(await client.callTool({ name: 'style_guide', arguments: {} }));
    assert.ok(all.keywords.length > 5);
    assert.ok(all.guides.python);
    const py = json(await client.callTool({ name: 'style_guide', arguments: { language: 'python' } }));
    assert.equal(py.guide.ext, '.py');
  });

  await check('write_file / read_file / list_files / delete_file', async () => {
    let r = await client.callTool({ name: 'write_file', arguments: { path: 'scripts/demo.plain', content: 'dikhao "Hello MCP!"' } });
    assert.ok(!r.isError, text(r));
    r = json(await client.callTool({ name: 'read_file', arguments: { path: 'scripts/demo.plain' } }));
    assert.equal(r.content, 'dikhao "Hello MCP!"');
    r = json(await client.callTool({ name: 'list_files', arguments: {} }));
    assert.ok(r.files.some((f) => f.path === 'scripts/demo.plain'));
    r = await client.callTool({ name: 'delete_file', arguments: { path: 'scripts/demo.plain' } });
    assert.ok(!r.isError, text(r));
    assert.ok(!existsSync(path.join(root, 'scripts/demo.plain')));
  });

  await check('export_zip', async () => {
    await client.callTool({ name: 'write_file', arguments: { path: 'app/main.plain', content: 'dikhao "zip"' } });
    const r = json(await client.callTool({ name: 'export_zip', arguments: { output: 'out/app.zip' } }));
    assert.ok(r.files >= 1 && r.bytes > 22);
    assert.ok(existsSync(path.join(root, 'out/app.zip')));
  });

  await check('path traversal rejected (../, absolute, symlink)', async () => {
    for (const [tool, args] of [
      ['read_file', { path: '../secret.txt' }],
      ['read_file', { path: '/etc/passwd' }],
      ['write_file', { path: '../../evil.txt', content: 'x' }],
      ['write_file', { path: 'a/../../evil.txt', content: 'x' }],
      ['delete_file', { path: '../outside.txt' }],
      ['list_files', { dir: '..' }],
      ['read_file', { path: 'escape/passwd' }],
      ['write_file', { path: 'escape/new.txt', content: 'x' }]
    ]) {
      const r = await client.callTool({ name: tool, arguments: args });
      assert.equal(r.isError, true, `${tool} ${JSON.stringify(args)} should fail: ${text(r)}`);
      assert.match(text(r), /traversal|outside/i);
    }
    assert.ok(!existsSync(path.join(root, '..', 'evil.txt')));
  });
}

function makeRoot() {
  const base = mkdtempSync(path.join(tmpdir(), 'pc-mcp-'));
  const root = path.join(base, 'ws');
  mkdirSync(root);
  writeFileSync(path.join(base, 'secret.txt'), 'top secret');
  symlinkSync('/etc', path.join(root, 'escape'));
  return root;
}

// ---- stdio ----
{
  const root = makeRoot();
  const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...process.env, PLAINCODE_ROOT: root }, stderr: 'pipe' });
  const client = new Client({ name: 'plaincode-test', version: '1.0.0' });
  await client.connect(transport);
  await suite('stdio transport', client, root);
  await client.close();
}

// ---- Streamable HTTP ----
{
  const root = makeRoot();
  const port = 39000 + Math.floor(Math.random() * 500);
  const proc = spawn(process.execPath, [SERVER, '--http', '--port', String(port), '--root', root], { stdio: ['ignore', 'ignore', 'pipe'] });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('HTTP server did not start')), 8000);
    proc.stderr.on('data', (d) => { if (String(d).includes('HTTP ready')) { clearTimeout(t); resolve(); } });
    proc.on('exit', (c) => reject(new Error('server exited ' + c)));
  });
  try {
    const client = new Client({ name: 'plaincode-test-http', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)));
    await suite('Streamable HTTP transport', client, root);
    await client.close();
  } finally {
    proc.kill();
  }
}

console.log(`\nAll ${passed} checks passed.`);
