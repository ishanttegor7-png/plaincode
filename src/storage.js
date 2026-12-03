/**
 * PlainCode 100% Local Device Storage Engine
 * Uses IndexedDB for persistent browser workspace + File System Access API for local disk folders/files.
 * Zero server storage or remote database.
 */

const DB_NAME = 'PlainCodeIDE_DB';
const DB_VERSION = 1;
const STORE_FILES = 'files';
const STORE_META = 'meta';

export const STARTER_FILES = {
  'website/index.plain': `page title: Tech Ishant — Local Studio
theme: light
accent: #0f766e

nav: PlainCode Studio | Services, Projects, Contact
badge: 100% Client-Side Built Website
hero: Apne Business Ko Online Laayein | Hinglish ya Plain English mein code likhein aur turant Virtual Localhost par live preview dekhein. | Book Free Demo

card: Fast Website | Mobile-first responsive pages jo 2 second se kam mein load hon. | Core
card: WhatsApp Flow | Seedha WhatsApp par customer enquiry bhejne wale smart forms. | Growth
card: Local Storage | Zero server cost — sab kuch user ke apne device par chalta hai. | Privacy

heading: Quick Enquiry
input: Aapka Naam | client_name | e.g. Rahul Sharma
button: Send Enquiry -> dikhao "Dhanyavaad! Demo request note kar li gayi hai."

script {
  banau visitor = "Dost"
  dikhao "Welcome " + visitor + "! Site ready hai."
}

footer: Built with PlainCode IDE • 100% Open Source (MIT)`,

  'website/styles.css': `/* Optional extra styling bundled automatically into Virtual Localhost preview */
.pc-card {
  transition: transform 0.18s ease, border-color 0.18s ease;
}
.pc-card:hover {
  transform: translateY(-2px);
  border-color: var(--accent);
}`,

  'website/app.js': `// Optional extra JavaScript bundled automatically into Virtual Localhost preview
console.log("PlainCode Virtual Localhost active for website/app.js");`,

  'scripts/hello.plain': `// Hinglish + Plain English Python Demo
banau naam = "Ishant"
banau score = 88

dikhao "Namaste", naam
agar score bada 80 {
  dikhao "Shabaash! Grade A mila hai."
} warna {
  dikhao "Keep practicing!"
}

list skills = ["Python", "JavaScript", "HTML/CSS"]
har skill mein skills {
  dikhao "Skill:", skill
}

kaam jodo(a, b) {
  wapas a + b
}

dikhao "Total = ", jodo(15, 25)`,

  'scripts/logic.js.plain': `// PlainCode -> JavaScript Demo
banau count = 1
jabtak count chhota 4 {
  dikhao "Step:", count
  count = count + 1
}

kaam greet(user) {
  wapas "Namaste " + user
}

dikhao greet("Developer")`,

  'cpp/calculator.cpp.plain': `// PlainCode -> C++ Demo
banau price = 499
banau qty = 3
banau total = price * qty

agar total bada 1000 {
  dikhao "Discount unlocked! Total:", total
} warna {
  dikhao "Regular Total:", total
}`,

  'java/Main.java.plain': `// PlainCode -> Java Demo
banau user = "Tech Ishant"
list topics = ["Loops", "Functions", "Arrays"]

dikhao "Welcome", user
har t mein topics {
  dikhao "Topic:", t
}`
};

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'path' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class LocalStorageManager {
  constructor() {
    this.db = null;
    this.memoryFallback = new Map();
    this.diskDirHandle = null;
    this.diskFileHandles = new Map();
    this.useMemoryOnly = typeof indexedDB === 'undefined';
  }

  async init() {
    if (!this.useMemoryOnly) {
      try {
        this.db = await openDB();
      } catch (err) {
        console.warn('IndexedDB unavailable, using in-memory workspace:', err);
        this.useMemoryOnly = true;
      }
    }

    const existing = await this.listFiles();
    if (existing.length === 0) {
      for (const [path, content] of Object.entries(STARTER_FILES)) {
        await this.writeFile(path, content);
      }
      await this.setMeta('activeFile', 'website/index.plain');
      await this.setMeta('targetLang', 'html');
    }
  }

  async getMeta(key) {
    if (this.useMemoryOnly) return this.memoryFallback.get(`__meta:${key}`) ?? null;
    return new Promise((resolve) => {
      const tx = this.db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => resolve(null);
    });
  }

  async setMeta(key, value) {
    if (this.useMemoryOnly) {
      this.memoryFallback.set(`__meta:${key}`, value);
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  normalizePath(path) {
    return String(path || '')
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '')
      .replace(/\/{2,}/g, '/');
  }

  async listFiles(folderPrefix = '') {
    const prefix = this.normalizePath(folderPrefix);
    let entries = [];

    if (this.useMemoryOnly) {
      entries = Array.from(this.memoryFallback.entries())
        .filter(([k]) => !k.startsWith('__meta:'))
        .map(([, v]) => v);
    } else {
      entries = await new Promise((resolve, reject) => {
        const tx = this.db.transaction(STORE_FILES, 'readonly');
        const req = tx.objectStore(STORE_FILES).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    }

    return entries
      .filter((f) => !prefix || f.path.startsWith(prefix + '/') || f.path === prefix)
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  async readFile(path) {
    const clean = this.normalizePath(path);
    if (!clean) return null;
    if (this.useMemoryOnly) {
      const item = this.memoryFallback.get(clean);
      return item ? item.content : null;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).get(clean);
      req.onsuccess = () => resolve(req.result ? req.result.content : null);
      req.onerror = () => reject(req.error);
    });
  }

  async writeFile(path, content) {
    const clean = this.normalizePath(path);
    if (!clean) throw new Error('Invalid file path');
    const record = {
      path: clean,
      content: String(content ?? ''),
      updatedAt: Date.now(),
      isFolderMarker: clean.endsWith('/.keep')
    };

    if (this.useMemoryOnly) {
      this.memoryFallback.set(clean, record);
    } else {
      await new Promise((resolve, reject) => {
        const tx = this.db.transaction(STORE_FILES, 'readwrite');
        tx.objectStore(STORE_FILES).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    // Also sync back to linked File System Access API handle if user opened a local folder
    if (this.diskFileHandles.has(clean)) {
      try {
        const handle = this.diskFileHandles.get(clean);
        const writable = await handle.createWritable();
        await writable.write(record.content);
        await writable.close();
      } catch (err) {
        console.warn('Could not auto-write to local disk handle:', err);
      }
    }

    return record;
  }

  async createFolder(folderPath) {
    const clean = this.normalizePath(folderPath);
    if (!clean) throw new Error('Invalid folder path');
    return this.writeFile(`${clean}/.keep`, '');
  }

  async deleteFile(path) {
    const clean = this.normalizePath(path);
    if (!clean) return;
    if (this.useMemoryOnly) {
      this.memoryFallback.delete(clean);
      for (const k of Array.from(this.memoryFallback.keys())) {
        if (k.startsWith(clean + '/')) this.memoryFallback.delete(k);
      }
      return;
    }

    const all = await this.listFiles();
    const toDelete = all.filter((f) => f.path === clean || f.path.startsWith(clean + '/'));
    await new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_FILES, 'readwrite');
      const store = tx.objectStore(STORE_FILES);
      for (const f of toDelete) {
        store.delete(f.path);
        this.diskFileHandles.delete(f.path);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async resetWorkspace() {
    if (this.useMemoryOnly) {
      this.memoryFallback.clear();
    } else {
      await new Promise((resolve, reject) => {
        const tx = this.db.transaction(STORE_FILES, 'readwrite');
        tx.objectStore(STORE_FILES).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    this.diskDirHandle = null;
    this.diskFileHandles.clear();
    for (const [path, content] of Object.entries(STARTER_FILES)) {
      await this.writeFile(path, content);
    }
  }

  /**
   * Opens a local folder using the Browser File System Access API (Chrome/Edge Desktop)
   * or falls back cleanly when unsupported (Android/iOS/Firefox).
   */
  async openLocalFolder() {
    if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') {
      return { supported: false, count: 0 };
    }

    const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.diskDirHandle = dirHandle;
    this.diskFileHandles.clear();

    const imported = [];
    const allowedExt = /\.(plain|html|htm|css|js|py|cpp|cc|h|hpp|java|txt|md|json)$/i;

    async function walk(handle, prefix) {
      for await (const [name, entry] of handle.entries()) {
        if (name === 'node_modules' || name === '.git') continue;
        const relPath = prefix ? `${prefix}/${name}` : name;
        if (entry.kind === 'directory') {
          await walk(entry, relPath);
        } else if (entry.kind === 'file' && allowedExt.test(name)) {
          const file = await entry.getFile();
          if (file.size <= 512 * 1024) {
            const text = await file.text();
            imported.push({ path: relPath, content: text, handle: entry });
          }
        }
      }
    }

    await walk(dirHandle, '');
    for (const item of imported) {
      await this.writeFile(item.path, item.content);
      this.diskFileHandles.set(item.path, item.handle);
    }

    return { supported: true, count: imported.length, folderName: dirHandle.name, files: imported.map((i) => i.path) };
  }

  /**
   * Import files from <input type="file" webkitdirectory> fallback
   */
  async importFileList(fileList) {
    let count = 0;
    const paths = [];
    for (const file of Array.from(fileList || [])) {
      if (file.size > 512 * 1024) continue;
      const rel = this.normalizePath(file.webkitRelativePath || file.name);
      if (!rel) continue;
      const content = await file.text();
      await this.writeFile(rel, content);
      paths.push(rel);
      count++;
    }
    return { count, files: paths };
  }

  /**
   * Saves a single file directly to user's local disk via showSaveFilePicker or download fallback.
   */
  async saveFileToDisk(filename, content) {
    const cleanName = String(filename || 'plaincode.txt').split('/').pop();

    // If linked to an open File System Access directory handle, write directly
    if (this.diskFileHandles.has(filename)) {
      const handle = this.diskFileHandles.get(filename);
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return { method: 'fs-handle', filename: cleanName };
    }

    if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: cleanName
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        return { method: 'save-picker', filename: handle.name || cleanName };
      } catch (err) {
        if (err && err.name === 'AbortError') return { method: 'cancelled' };
      }
    }

    // Universal browser download fallback (Android / Safari / Firefox)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { method: 'download', filename: cleanName };
  }
}

export function inferLanguageFromPath(path) {
  const lower = String(path || '').toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.includes('website/') || lower.endsWith('index.plain')) return 'html';
  if (lower.endsWith('.py') || lower.endsWith('hello.plain')) return 'python';
  if (lower.endsWith('.js.plain') || lower.endsWith('.js')) return 'javascript';
  if (lower.endsWith('.cpp.plain') || lower.endsWith('.cpp') || lower.endsWith('.cc')) return 'cpp';
  if (lower.endsWith('.java.plain') || lower.endsWith('.java')) return 'java';
  return null;
}
