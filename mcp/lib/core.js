/**
 * PlainCode MCP core — pure Node logic (no browser APIs).
 * Reuses the web app's own transpiler, offline explainer and style guide from ../../src.
 */
import { spawn } from 'node:child_process';
import { promises as fs, realpathSync, existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';

import { transpileCode, SUPPORTED_LANGUAGES } from '../../src/transpiler.js';
import { offlineExplainHinglish } from '../../src/byok.js';
import { KEYWORD_REFERENCE, LANGUAGE_GUIDES, COMMON_MISTAKES } from '../../src/guide.js';

export const LANGUAGES = Object.keys(SUPPORTED_LANGUAGES);
export const VERSION = '1.0.0';

/* ----------------------------- transpile ----------------------------- */
export function transpile(source, language = 'python') {
  if (!LANGUAGES.includes(language)) {
    throw new Error(`Unknown language "${language}". Use one of: ${LANGUAGES.join(', ')}`);
  }
  const res = transpileCode(String(source ?? ''), language);
  return {
    language: res.targetLang,
    ext: res.ext,
    code: res.code,
    warnings: res.warnings,
    unknownLines: res.unknownLines
  };
}

/* -------------------------------- run -------------------------------- */
const MAX_OUTPUT = 100_000;

function which(cmd) {
  const dirs = String(process.env.PATH || '').split(path.delimiter);
  return dirs.some((d) => d && existsSync(path.join(d, cmd)));
}

function pythonCommand() {
  if (process.env.PLAINCODE_PYTHON) return process.env.PLAINCODE_PYTHON;
  if (which('python3')) return 'python3';
  if (which('python')) return 'python';
  return null;
}

function execWithTimeout(cmd, args, { cwd, timeoutMs, stdin }) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let child;
    try {
      child = spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ exitCode: null, stdout: '', stderr: String(err.message || err), timedOut: false });
      return;
    }
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.stdout.on('data', (d) => { if (stdout.length < MAX_OUTPUT) stdout += d; });
    child.stderr.on('data', (d) => { if (stderr.length < MAX_OUTPUT) stderr += d; });
    child.on('error', (err) => { stderr += String(err.message || err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: code,
        stdout: stdout.slice(0, MAX_OUTPUT),
        stderr: stderr.slice(0, MAX_OUTPUT),
        timedOut
      });
    });
    if (stdin) child.stdin.write(String(stdin));
    child.stdin.end();
  });
}

/**
 * Run code. Pass either `source` (PlainCode, transpiled first) or ready `code`.
 */
export async function run({ source, code, language = 'python', timeoutSeconds = 10, stdin = '' }) {
  if (!LANGUAGES.includes(language)) {
    throw new Error(`Unknown language "${language}". Use one of: ${LANGUAGES.join(', ')}`);
  }
  let warnings = [];
  let finalCode = code;
  if (source !== undefined && source !== null && String(source).trim() !== '') {
    const t = transpile(source, language);
    finalCode = t.code;
    warnings = t.warnings;
  }
  if (!finalCode || !String(finalCode).trim()) {
    throw new Error('Nothing to run: give "source" (PlainCode) or "code".');
  }
  const timeoutMs = Math.min(Math.max(Number(timeoutSeconds) || 10, 1), 60) * 1000;

  if (language === 'html') {
    return { language, ran: false, html: finalCode, warnings, note: 'HTML is not executed; open/save this html in a browser to preview.' };
  }
  if (language === 'cpp' || language === 'java') {
    return { language, ran: false, code: finalCode, warnings, note: `${language} run is not supported by this MCP server yet (only python and javascript). Compile it yourself, e.g. clang++ / javac.` };
  }

  const dir = await mkdtemp(path.join(tmpdir(), 'plaincode-run-'));
  try {
    let cmd;
    let file;
    if (language === 'python') {
      cmd = pythonCommand();
      if (!cmd) {
        return { language, ran: false, code: finalCode, warnings, note: 'python3 not found. Termux: pkg install python' };
      }
      file = path.join(dir, 'main.py');
    } else {
      cmd = process.execPath; // same node that runs this server
      file = path.join(dir, 'main.js');
    }
    await writeFile(file, finalCode, 'utf8');
    const result = await execWithTimeout(cmd, [file], { cwd: dir, timeoutMs, stdin });
    return { language, ran: true, code: finalCode, warnings, ...result };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/* ------------------------------ explain ------------------------------ */
export function explain(source, language = 'python') {
  const t = transpile(source, language);
  return {
    explanation: offlineExplainHinglish(source, t.code, t.language),
    language: t.language,
    code: t.code,
    warnings: t.warnings
  };
}

/* ---------------------------- style guide ---------------------------- */
export function styleGuide(language) {
  if (language) {
    const guide = LANGUAGE_GUIDES[language];
    if (!guide) throw new Error(`No guide for "${language}". Use one of: ${Object.keys(LANGUAGE_GUIDES).join(', ')}`);
    return { language, guide, keywords: KEYWORD_REFERENCE, commonMistakes: COMMON_MISTAKES };
  }
  return { languages: LANGUAGES, keywords: KEYWORD_REFERENCE, guides: LANGUAGE_GUIDES, commonMistakes: COMMON_MISTAKES };
}

/* --------------------------- workspace files -------------------------- */
const SKIP_DIRS = new Set(['node_modules', '.git']);

export function getRoot() {
  const root = path.resolve(process.env.PLAINCODE_ROOT || process.cwd());
  try {
    return realpathSync(root);
  } catch (_) {
    return root;
  }
}

function isInside(root, p) {
  const rel = path.relative(root, p);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/** Resolve a user path inside the workspace root; throws on traversal (incl. via symlinks). */
export function safePath(relPath, { allowRoot = false } = {}) {
  const root = getRoot();
  const raw = String(relPath ?? '').trim();
  if (raw.includes('\0')) throw new Error('Invalid path.');
  if (path.isAbsolute(raw)) throw new Error('Path traversal blocked: use a path relative to the workspace root.');
  const target = path.resolve(root, raw || '.');
  if (!isInside(root, target)) throw new Error('Path traversal blocked: path is outside the workspace root.');
  if (!allowRoot && target === root) throw new Error('This action needs a file path, not the workspace root.');
  // Check the deepest existing ancestor through realpath so symlinks cannot escape.
  let probe = target;
  while (!existsSync(probe) && probe !== root) probe = path.dirname(probe);
  let real;
  try { real = realpathSync(probe); } catch (_) { real = probe; }
  if (!isInside(root, real)) throw new Error('Path traversal blocked: symlink points outside the workspace root.');
  return { root, target };
}

export async function listFiles(dir = '.', recursive = true) {
  const { root, target } = safePath(dir, { allowRoot: true });
  const out = [];
  async function walk(abs) {
    const entries = await fs.readdir(abs, { withFileTypes: true });
    for (const e of entries) {
      if (SKIP_DIRS.has(e.name)) continue;
      const full = path.join(abs, e.name);
      const rel = path.relative(root, full).split(path.sep).join('/');
      if (e.isDirectory()) {
        out.push({ path: rel + '/', type: 'dir' });
        if (recursive) await walk(full);
      } else if (e.isFile()) {
        const st = await fs.stat(full);
        out.push({ path: rel, type: 'file', size: st.size });
      }
    }
  }
  await walk(target);
  return { root, files: out };
}

export async function readFile(p) {
  const { root, target } = safePath(p);
  const st = await fs.stat(target);
  if (!st.isFile()) throw new Error('Not a file.');
  if (st.size > 2_000_000) throw new Error('File too large to read (> 2 MB).');
  return { root, path: p, content: await fs.readFile(target, 'utf8') };
}

export async function writeFileSafe(p, content) {
  const { root, target } = safePath(p);
  await fs.mkdir(path.dirname(target), { recursive: true });
  safePath(p); // re-check after creating parents
  await fs.writeFile(target, String(content ?? ''), 'utf8');
  return { root, path: p, bytes: Buffer.byteLength(String(content ?? '')) };
}

export async function deleteFile(p) {
  const { root, target } = safePath(p);
  const st = await fs.lstat(target);
  if (st.isDirectory()) {
    await fs.rmdir(target); // only empty folders
  } else {
    await fs.unlink(target);
  }
  return { root, path: p, deleted: true };
}

/* ------------------------------ export zip ----------------------------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // utf-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

export async function exportZip(output = 'plaincode-export.zip', dir = '.') {
  const outName = String(output || 'plaincode-export.zip').endsWith('.zip') ? output : `${output}.zip`;
  const { target: outAbs } = safePath(outName);
  const { root } = safePath(dir, { allowRoot: true });
  const listing = await listFiles(dir, true);
  const files = [];
  for (const f of listing.files) {
    if (f.type !== 'file') continue;
    const abs = path.join(root, f.path);
    if (abs === outAbs || f.path.endsWith('.zip')) continue;
    files.push({ name: f.path, data: await fs.readFile(abs) });
  }
  const zip = buildZip(files);
  await fs.mkdir(path.dirname(outAbs), { recursive: true });
  await fs.writeFile(outAbs, zip);
  return { root, path: outName, files: files.length, bytes: zip.length };
}
