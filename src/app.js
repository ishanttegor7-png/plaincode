/**
 * PlainCode IDE — Application Controller & Modular MCP Core (window.PlainCodeCore)
 */

import { LocalStorageManager, inferLanguageFromPath } from './storage.js';
import { transpileCode, SUPPORTED_LANGUAGES } from './transpiler.js';
import { buildVirtualLocalhost, runPythonCode, runJavaScriptSandbox, exportWorkspaceZip } from './runners.js';
import { loadByokConfig, saveByokConfig, clearByokConfig, BYOK_PROVIDERS, explainCodeWithBYOK, translateLinesWithBYOK } from './byok.js';
import { renderStyleGuideHtml, downloadStyleGuidePDF, LANGUAGE_GUIDES } from './guide.js';

const storage = new LocalStorageManager();

const state = {
  activeFile: 'website/index.plain',
  targetLang: 'html',
  currentCode: '',
  lastTranspiled: { code: '', targetLang: 'html', ext: '.html', warnings: [] },
  lastBlobUrl: '',
  monacoEditor: null,
  usingMonaco: false,
  autoRefreshTimer: null,
  deferredInstallPrompt: null,
  guideTab: 'html',
  collapsedFolders: new Set()
};

const $ = (id) => document.getElementById(id);

function appendTerminal(text, reset = false) {
  const out = $('terminal-output');
  if (!out) return;
  if (reset) {
    out.textContent = text;
  } else {
    out.textContent = out.textContent ? `${out.textContent}\n${text}` : text;
  }
  out.scrollTop = out.scrollHeight;
}

function setRunStatus(text) {
  const pill = $('run-status-pill');
  if (pill) pill.textContent = text;
}

/* ==================== Editor Abstraction (Monaco + Fallback) ==================== */

function getEditorValue() {
  if (state.usingMonaco && state.monacoEditor) {
    return state.monacoEditor.getValue();
  }
  return $('fallback-editor').value;
}

function setEditorValue(val) {
  state.currentCode = String(val ?? '');
  if (state.usingMonaco && state.monacoEditor) {
    if (state.monacoEditor.getValue() !== state.currentCode) {
      state.monacoEditor.setValue(state.currentCode);
    }
  } else {
    $('fallback-editor').value = state.currentCode;
  }
}

function insertAtCursor(snippet) {
  if (state.usingMonaco && state.monacoEditor) {
    const editor = state.monacoEditor;
    const selection = editor.getSelection();
    editor.executeEdits('quick-keyword', [{
      range: selection,
      text: snippet,
      forceMoveMarkers: true
    }]);
    editor.focus();
    return;
  }

  const ta = $('fallback-editor');
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
  ta.selectionStart = ta.selectionEnd = start + snippet.length;
  ta.focus();
  onSourceChanged(ta.value);
}

function initMonacoEditor() {
  return new Promise((resolve) => {
    if (typeof window.require !== 'function') {
      resolve(false);
      return;
    }

    const timeout = setTimeout(() => resolve(false), 6000);

    try {
      window.require.config({
        paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' }
      });

      window.require(['vs/editor/editor.main'], () => {
        clearTimeout(timeout);
        if (!window.monaco) {
          resolve(false);
          return;
        }

        // Register custom PlainCode language (Hinglish + Plain English + Website DSL)
        window.monaco.languages.register({ id: 'plaincode' });
        window.monaco.languages.setMonarchTokensProvider('plaincode', {
          tokenizer: {
            root: [
              [/\/\/.*$|#.*$|^(?:note|comment):.*$/i, 'comment'],
              [/\b(agar|nahi to agar|warna agar|warna|nahi to|jabtak|jab tak|har|mein|dikhao|likho|batao|kaam|wapas|list|banau|rakho|roko|aage badho|puchho|baar|duhrao|jodo)\b/i, 'keyword'],
              [/\b(if|else if|elif|else|while|for|each|in|show|print|display|function|define|def|return|create|set|let|var|break|continue|repeat|times|ask|input|add|to)\b/i, 'keyword'],
              [/\b(aur|ya|nahi|barabar|bada|chhota|sach|jhooth|khali|and|or|not|true|false|null|equals)\b/i, 'operator'],
              [/^(?:page title|title|theme|accent|nav|hero|heading|subheading|text|paragraph|para|badge|card|input|button|divider|footer|style|css|script|js)\b(?=\s*:|\s*\{|$)/i, 'type'],
              [/"([^"\\]|\\.)*"|'([^'\\]|\\.)*'/, 'string'],
              [/\b\d+(\.\d+)?\b/, 'number']
            ]
          }
        });

        window.monaco.languages.registerCompletionItemProvider('plaincode', {
          provideCompletionItems: () => {
            const kws = [
              ['agar', 'agar ${1:condition} {\n  $0\n}', 'Hinglish if condition'],
              ['warna', 'warna {\n  $0\n}', 'Hinglish else block'],
              ['jabtak', 'jabtak ${1:condition} {\n  $0\n}', 'Hinglish while loop'],
              ['har', 'har ${1:item} mein ${2:list} {\n  $0\n}', 'Hinglish for-each loop'],
              ['dikhao', 'dikhao ${1:"message"}', 'Print / console output'],
              ['kaam', 'kaam ${1:name}(${2:arg}) {\n  $0\n}', 'Function definition'],
              ['banau', 'banau ${1:name} = ${2:value}', 'Create variable'],
              ['list', 'list ${1:items} = [${2:"a", "b"}]', 'Create list/array'],
              ['wapas', 'wapas ${1:value}', 'Return value'],
              ['hero:', 'hero: ${1:Title} | ${2:Subtitle} | ${3:CTA}', 'Website Hero section'],
              ['card:', 'card: ${1:Title} | ${2:Description} | ${3:Tag}', 'Website Card item'],
              ['button:', 'button: ${1:Label} -> dikhao "${2:Clicked!}"', 'Website interactive button']
            ];
            return {
              suggestions: kws.map(([label, insertText, detail]) => ({
                label,
                kind: window.monaco.languages.CompletionItemKind.Keyword,
                insertText,
                insertTextRules: window.monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                detail
              }))
            };
          }
        });

        const editor = window.monaco.editor.create($('monaco-container'), {
          value: state.currentCode,
          language: 'plaincode',
          theme: 'vs-dark',
          automaticLayout: true,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 13.5,
          minimap: { enabled: window.innerWidth >= 1024 },
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          tabSize: 2,
          padding: { top: 10, bottom: 10 }
        });

        editor.onDidChangeModelContent(() => {
          onSourceChanged(editor.getValue());
        });

        editor.onDidChangeCursorPosition((e) => {
          $('status-cursor').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
        });

        editor.addCommand(window.monaco.KeyMod.CtrlCmd | window.monaco.KeyCode.Enter, () => {
          runActiveCode();
        });

        state.monacoEditor = editor;
        state.usingMonaco = true;
        $('editor-engine-badge').textContent = 'Monaco';
        resolve(true);
      }, () => {
        clearTimeout(timeout);
        resolve(false);
      });
    } catch (_) {
      clearTimeout(timeout);
      resolve(false);
    }
  });
}

function activateFallbackEditor() {
  state.usingMonaco = false;
  $('monaco-container').classList.add('hidden');
  const ta = $('fallback-editor');
  ta.classList.remove('hidden');
  ta.value = state.currentCode;
  $('editor-engine-badge').textContent = 'Offline Editor';

  ta.addEventListener('input', () => onSourceChanged(ta.value));
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runActiveCode();
    }
  });
}

/* ==================== File Explorer & Persistence ==================== */

function getExtLabel(path) {
  if (path.endsWith('.plain')) return 'PLN';
  if (path.endsWith('.css')) return 'CSS';
  if (path.endsWith('.js')) return 'JS';
  if (path.endsWith('.py')) return 'PY';
  if (path.endsWith('.html')) return 'HTM';
  if (path.endsWith('.cpp')) return 'CPP';
  if (path.endsWith('.java')) return 'JAV';
  return 'TXT';
}

async function renderFileTree() {
  const files = await storage.listFiles();
  const treeEl = $('file-tree');
  treeEl.innerHTML = '';

  let totalBytes = 0;
  const folders = new Map();
  const rootFiles = [];

  for (const f of files) {
    totalBytes += (f.content || '').length;
    if (f.path.includes('/')) {
      const folder = f.path.slice(0, f.path.indexOf('/'));
      if (!folders.has(folder)) folders.set(folder, []);
      if (!f.path.endsWith('/.keep')) {
        folders.get(folder).push(f);
      }
    } else if (!f.path.endsWith('.keep')) {
      rootFiles.push(f);
    }
  }

  const kb = (totalBytes / 1024).toFixed(1);
  $('storage-status').textContent = `${storage.diskDirHandle ? 'Disk Linked' : 'IndexedDB Local'} • ${files.filter((x) => !x.path.endsWith('/.keep')).length} files (${kb} KB)`;

  for (const [folderName, items] of folders.entries()) {
    const collapsed = state.collapsedFolders.has(folderName);
    const folderRow = document.createElement('div');
    folderRow.className = 'tree-folder';
    folderRow.innerHTML = `<span>${collapsed ? '▸' : '▾'} ${folderName}/</span>`;

    const delBtn = document.createElement('button');
    delBtn.className = 'tree-del-btn';
    delBtn.type = 'button';
    delBtn.title = `Delete folder ${folderName}`;
    delBtn.textContent = '×';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!(await openConfirmModal({ title: 'Delete Folder', message: `Delete folder "${folderName}" and all files inside it?`, okLabel: 'Delete' }))) return;
      await storage.deleteFile(folderName);
      const remaining = (await storage.listFiles()).filter((x) => !x.path.endsWith('/.keep'));
      if (state.activeFile.startsWith(folderName + '/') && remaining[0]) {
        await openFile(remaining[0].path);
      } else {
        await renderFileTree();
      }
    });
    folderRow.appendChild(delBtn);

    folderRow.addEventListener('click', () => {
      if (state.collapsedFolders.has(folderName)) state.collapsedFolders.delete(folderName);
      else state.collapsedFolders.add(folderName);
      renderFileTree();
    });
    treeEl.appendChild(folderRow);

    if (!collapsed) {
      for (const f of items) {
        treeEl.appendChild(buildFileRow(f));
      }
    }
  }

  for (const f of rootFiles) {
    treeEl.appendChild(buildFileRow(f));
  }
}

function buildFileRow(file) {
  const row = document.createElement('div');
  row.className = `tree-file ${file.path === state.activeFile ? 'active' : ''}`;
  row.setAttribute('role', 'treeitem');

  const shortName = file.path.includes('/') ? file.path.slice(file.path.indexOf('/') + 1) : file.path;

  const left = document.createElement('div');
  left.className = 'tree-file-left';
  left.innerHTML = `<span class="ext-badge">${getExtLabel(file.path)}</span><span class="tree-file-name">${shortName}</span>`;

  const delBtn = document.createElement('button');
  delBtn.className = 'tree-del-btn';
  delBtn.type = 'button';
  delBtn.title = `Delete ${file.path}`;
  delBtn.textContent = '×';
  delBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!(await openConfirmModal({ title: 'Delete File', message: `Delete "${file.path}"?`, okLabel: 'Delete' }))) return;
    await storage.deleteFile(file.path);
    const remaining = (await storage.listFiles()).filter((x) => !x.path.endsWith('/.keep'));
    if (file.path === state.activeFile && remaining[0]) {
      await openFile(remaining[0].path);
    } else {
      await renderFileTree();
    }
  });

  row.appendChild(left);
  row.appendChild(delBtn);
  row.addEventListener('click', async () => {
    await openFile(file.path);
    switchMobilePane('editor');
  });

  return row;
}

async function openFile(path) {
  const content = await storage.readFile(path);
  if (content === null) return;

  state.activeFile = path;
  await storage.setMeta('activeFile', path);
  $('active-file-name').textContent = path;

  const inferred = inferLanguageFromPath(path);
  if (inferred && SUPPORTED_LANGUAGES[inferred]) {
    state.targetLang = inferred;
    $('target-lang-select').value = inferred;
    await storage.setMeta('targetLang', inferred);
  }

  setEditorValue(content);
  updateMonacoModeForFile(path);
  updateTranspiledView(content);
  updateUIForTargetLang();
  await renderFileTree();

  if ($('chk-auto-refresh').checked && state.targetLang === 'html') {
    await refreshWebsitePreview();
  }
}

function updateMonacoModeForFile(path) {
  if (!state.usingMonaco || !state.monacoEditor || !window.monaco) return;
  const model = state.monacoEditor.getModel();
  if (!model) return;
  let lang = 'plaincode';
  if (path.endsWith('.css')) lang = 'css';
  else if (path.endsWith('.js') && !path.endsWith('.plain')) lang = 'javascript';
  else if (path.endsWith('.html')) lang = 'html';
  window.monaco.editor.setModelLanguage(model, lang);
}

/* ==================== Transpilation & Execution ==================== */

function updateTranspiledView(sourceText) {
  const active = state.activeFile || '';
  let compiled;

  // If editing raw .css or .js file inside website folder, still preview index.plain for website
  if (active.endsWith('.css') || (active.endsWith('.js') && !active.endsWith('.plain'))) {
    compiled = {
      code: sourceText,
      targetLang: active.endsWith('.css') ? 'css' : 'javascript',
      ext: active.endsWith('.css') ? '.css' : '.js',
      warnings: []
    };
  } else {
    compiled = transpileCode(sourceText, state.targetLang);
  }

  state.lastTranspiled = compiled;
  $('target-code-view').textContent = compiled.code;
  const outName = active
    ? active.replace(/(\.(js|cpp|java|py))?\.plain$/i, compiled.ext)
    : `output${compiled.ext}`;
  $('target-filename-label').textContent = outName;
  return compiled;
}

function updateUIForTargetLang() {
  const meta = SUPPORTED_LANGUAGES[state.targetLang] || SUPPORTED_LANGUAGES.python;
  $('status-mode').textContent = `Target: ${meta.label}`;

  const isWebsite = meta.mode === 'website';
  $('website-toolbar').classList.toggle('hidden', !isWebsite);
  $('preview-stage').classList.toggle('hidden', !isWebsite);
  $('terminal-wrap').classList.toggle('expanded', !isWebsite);
}

async function refreshWebsitePreview() {
  const allFiles = await storage.listFiles();
  let htmlSource = getEditorValue();

  // If user is editing styles.css or app.js, find index.plain or index.html in the same folder to preview
  if (state.activeFile.endsWith('.css') || (state.activeFile.endsWith('.js') && !state.activeFile.endsWith('.plain'))) {
    const dir = state.activeFile.includes('/') ? state.activeFile.slice(0, state.activeFile.lastIndexOf('/')) : '';
    const entryFile = allFiles.find((f) =>
      f.path === (dir ? `${dir}/index.plain` : 'index.plain') ||
      f.path === (dir ? `${dir}/index.html` : 'index.html')
    );
    if (entryFile) htmlSource = entryFile.content;
  }

  const compiled = transpileCode(htmlSource, 'html');
  const { blobUrl } = buildVirtualLocalhost(compiled.code, allFiles, state.activeFile);
  state.lastBlobUrl = blobUrl;

  $('localhost-url').textContent = blobUrl;
  $('preview-iframe').src = blobUrl;
  const fsIframe = $('fs-iframe');
  if (fsIframe && !$('modal-fullscreen').classList.contains('hidden')) {
    fsIframe.src = blobUrl;
  }
  setRunStatus('Live Preview Ready');
}

/**
 * Prints transpiler warnings (lines that were not understood) to the terminal and
 * shows the optional "AI se translate karo" button when the user has a saved BYOK key.
 */
function reportWarnings(compiled) {
  const warnings = (compiled && compiled.warnings) || [];
  state.lastUnknownLines = (compiled && compiled.unknownLines) || [];
  const aiBtn = $('btn-ai-translate');
  const hasKey = Boolean(loadByokConfig().apiKey);
  if (aiBtn) aiBtn.classList.toggle('hidden', !(warnings.length && hasKey && state.lastUnknownLines.length));
  if (!warnings.length) return 0;
  appendTerminal(`[PlainCode] ${warnings.length} line(s) samajh nahi aayi:`);
  for (const w of warnings) appendTerminal(`  ⚠ ${w}`);
  if (!hasKey) {
    appendTerminal('  Tip: Style Guide mein supported phrases dekhein. "API Keys (BYOK)" mein key save karke "AI se translate karo" bhi use kar sakte hain.');
  }
  return warnings.length;
}

async function runActiveCode() {
  const source = getEditorValue();
  await storage.writeFile(state.activeFile, source);
  const compiled = updateTranspiledView(source);

  switchRightTab('preview');
  switchMobilePane('output');

  const lang = state.targetLang;
  if (lang === 'html') {
    appendTerminal('[Virtual Localhost] Bundling HTML/CSS/JS to Blob URL...', true);
    await refreshWebsitePreview();
    const isWebsiteSource = !(state.activeFile.endsWith('.css') || (state.activeFile.endsWith('.js') && !state.activeFile.endsWith('.plain')));
    const warnCount = isWebsiteSource ? reportWarnings(compiled) : reportWarnings(null);
    if (warnCount) {
      appendTerminal(`[Virtual Localhost] Live preview mounted with ${warnCount} warning(s) — upar wali lines theek karein.`);
      setRunStatus(`Preview (${warnCount} warning${warnCount > 1 ? 's' : ''})`);
    } else {
      appendTerminal('[Virtual Localhost] Live preview mounted successfully.');
    }
    return { ok: true, mode: 'website', blobUrl: state.lastBlobUrl, warnings: compiled.warnings || [] };
  }

  const scriptWarnCount = (compiled.warnings || []).length;
  const warnSuffix = scriptWarnCount ? `, ${scriptWarnCount} warning${scriptWarnCount > 1 ? 's' : ''}` : '';

  if (lang === 'python') {
    setRunStatus('Running Python...');
    appendTerminal('[Python / Pyodide] Preparing execution...', true);
    reportWarnings(compiled);
    try {
      const res = await runPythonCode(compiled.code, (msg) => {
        appendTerminal(`[Pyodide] ${msg}`);
      });
      if (res.ok) {
        appendTerminal(res.output);
        appendTerminal(`\n[Finished in ${res.durationMs}ms]`);
        setRunStatus(`Python OK (${res.durationMs}ms${warnSuffix})`);
        if (scriptWarnCount) appendTerminal(`[PlainCode] Program chala, lekin ${scriptWarnCount} line(s) skip hui (upar dekhein).`);
      } else {
        if (res.output) appendTerminal(res.output);
        appendTerminal(`\n[Python Error]\n${res.error}`);
        setRunStatus('Python Error');
      }
      return res;
    } catch (err) {
      appendTerminal(`[Pyodide Load Error] ${err.message}`);
      setRunStatus('Error');
      return { ok: false, error: err.message };
    }
  }

  if (lang === 'javascript') {
    setRunStatus('Running JS...');
    appendTerminal('[JavaScript Sandbox] Executing...', true);
    reportWarnings(compiled);
    const res = await runJavaScriptSandbox(compiled.code);
    if (res.ok) {
      appendTerminal(res.output);
      appendTerminal(`\n[Finished in ${res.durationMs}ms]`);
      setRunStatus(`JS OK (${res.durationMs}ms${warnSuffix})`);
      if (scriptWarnCount) appendTerminal(`[PlainCode] Program chala, lekin ${scriptWarnCount} line(s) skip hui (upar dekhein).`);
    } else {
      if (res.output) appendTerminal(res.output);
      appendTerminal(`\n[Runtime Error] ${res.error}`);
      setRunStatus('JS Error');
    }
    return res;
  }

  // C++ / Java: Honest native-compiler guidance + show translated code
  const cmdHint =
    lang === 'cpp'
      ? 'g++ main.cpp -std=c++17 -O2 -o app && ./app'
      : 'javac Main.java && java Main';
  setRunStatus(`${lang.toUpperCase()} Transpiled`);
  appendTerminal(
    `[${SUPPORTED_LANGUAGES[lang].label} Ready]\n` +
      `Browser mein native ${lang.toUpperCase()} compiler nahi hota, lekin aapka target code ready hai!\n` +
      `-> "Translated Code" tab mein clean ${lang.toUpperCase()} code dekhein ya "Save to Disk" / "Export Project ZIP" karein.\n` +
      `-> Local Terminal Compile Command:\n   ${cmdHint}`,
    true
  );
  reportWarnings(compiled);
  return { ok: true, mode: 'compiled', code: compiled.code };
}

function onSourceChanged(newVal) {
  state.currentCode = newVal;
  $('dirty-dot').classList.remove('hidden');
  updateTranspiledView(newVal);

  clearTimeout(state.autoRefreshTimer);
  state.autoRefreshTimer = setTimeout(async () => {
    await storage.writeFile(state.activeFile, newVal);
    $('dirty-dot').classList.add('hidden');
    await renderFileTree();

    if ($('chk-auto-refresh').checked && state.targetLang === 'html') {
      await refreshWebsitePreview();
    }
  }, 350);
}

/* ==================== UI Navigation & Split Resizers ==================== */

function switchRightTab(tabName) {
  document.querySelectorAll('.right-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.rightTab === tabName);
  });
  document.querySelectorAll('.right-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `panel-${tabName}`);
  });
}

function switchMobilePane(paneName) {
  document.querySelectorAll('.mobile-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mobilePane === paneName);
  });
  const map = {
    files: 'pane-files',
    editor: 'pane-editor',
    output: 'pane-right'
  };
  Object.values(map).forEach((id) => $(id).classList.remove('active-mobile'));
  if (map[paneName]) $(map[paneName]).classList.add('active-mobile');

  if (paneName === 'editor' && state.usingMonaco && state.monacoEditor) {
    setTimeout(() => state.monacoEditor.layout(), 50);
  }
}

function setupResizers() {
  const leftResizer = $('resizer-left');
  const rightResizer = $('resizer-right');
  const filesPane = $('pane-files');
  const rightPane = $('pane-right');

  function attach(resizer, onMove) {
    resizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      resizer.classList.add('dragging');
      const move = (ev) => onMove(ev);
      const up = () => {
        resizer.classList.remove('dragging');
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
        if (state.usingMonaco && state.monacoEditor) state.monacoEditor.layout();
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    });
  }

  attach(leftResizer, (ev) => {
    const w = Math.max(180, Math.min(380, ev.clientX));
    filesPane.style.width = `${w}px`;
  });

  attach(rightResizer, (ev) => {
    const total = $('workspace').clientWidth;
    const w = Math.max(260, Math.min(total - 420, total - ev.clientX));
    rightPane.style.flex = 'none';
    rightPane.style.width = `${w}px`;
  });
}

/* ==================== Style Guide & Modals ==================== */

function mountStyleGuide(tabKey = state.guideTab) {
  state.guideTab = tabKey;
  const mount = $('style-guide-mount');
  mount.innerHTML = renderStyleGuideHtml(tabKey);

  mount.querySelectorAll('[data-guide-tab]').forEach((btn) => {
    btn.addEventListener('click', () => mountStyleGuide(btn.dataset.guideTab));
  });

  const closeBtn = $('btn-close-guide');
  if (closeBtn) closeBtn.addEventListener('click', () => switchRightTab('preview'));

  const pdfBtn = $('btn-download-guide-pdf');
  if (pdfBtn) {
    pdfBtn.addEventListener('click', () => {
      const res = downloadStyleGuidePDF();
      appendTerminal(`[Style Guide] ${res.method === 'jspdf' ? 'Downloaded PlainCode-Language-Style-Guide.pdf' : 'Opened browser print-to-PDF dialog'}`);
    });
  }

  const loadSampleBtn = $('btn-load-guide-sample');
  if (loadSampleBtn) {
    loadSampleBtn.addEventListener('click', async () => {
      const lang = loadSampleBtn.dataset.sampleLang;
      const g = LANGUAGE_GUIDES[lang];
      if (!g) return;
      state.targetLang = lang;
      $('target-lang-select').value = lang;
      await storage.setMeta('targetLang', lang);
      const samplePath = `samples/example_${lang}.plain`;
      await storage.writeFile(samplePath, g.sample);
      await openFile(samplePath);
      updateUIForTargetLang();
      switchMobilePane('editor');
      switchRightTab('preview');
    });
  }
}

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
}

function openConfirmModal({ title = 'Confirm', message, okLabel = 'OK' }) {
  return new Promise((resolve) => {
    $('modal-confirm-title').textContent = title;
    $('modal-confirm-message').textContent = message;
    $('btn-confirm-ok').textContent = okLabel;
    openModal('modal-confirm');
    setTimeout(() => $('btn-confirm-ok').focus(), 30);
    const finish = (val) => {
      $('btn-confirm-ok').removeEventListener('click', onOk);
      $('btn-confirm-cancel').removeEventListener('click', onCancel);
      $('btn-confirm-x').removeEventListener('click', onCancel);
      state.pendingConfirm = null;
      closeModal('modal-confirm');
      resolve(val);
    };
    const onOk = () => finish(true);
    const onCancel = () => finish(false);
    state.pendingConfirm = onCancel;
    $('btn-confirm-ok').addEventListener('click', onOk);
    $('btn-confirm-cancel').addEventListener('click', onCancel);
    $('btn-confirm-x').addEventListener('click', onCancel);
  });
}

function openPromptModal({ title, label, placeholder, defaultValue = '' }) {
  return new Promise((resolve) => {
    $('modal-prompt-title').textContent = title;
    $('modal-prompt-label').textContent = label;
    const input = $('modal-prompt-input');
    input.placeholder = placeholder;
    input.value = defaultValue;
    openModal('modal-prompt');
    setTimeout(() => input.focus(), 30);

    function cleanup() {
      $('btn-prompt-confirm').removeEventListener('click', onOk);
      input.removeEventListener('keydown', onKey);
    }
    function onOk() {
      const val = input.value.trim();
      cleanup();
      closeModal('modal-prompt');
      resolve(val || null);
    }
    function onKey(e) {
      if (e.key === 'Enter') onOk();
    }

    $('btn-prompt-confirm').addEventListener('click', onOk);
    input.addEventListener('keydown', onKey);
  });
}

/* ==================== Future MCP-Ready Modular Core ==================== */

function registerPlainCodeCore() {
  const core = {
    version: '1.1.0',
    mcpReady: true,
    capabilities: [
      'local-indexeddb-storage',
      'file-system-access-api',
      'offline-hinglish-transpiler',
      'virtual-localhost-blob-preview',
      'pyodide-python-wasm',
      'sandboxed-js-runner',
      'byok-ai-explain',
      'jszip-project-export',
      'style-guide-pdf'
    ],
    listFiles: (folderPath = '') => storage.listFiles(folderPath),
    readFile: (path) => storage.readFile(path),
    writeFile: async (path, content) => {
      const rec = await storage.writeFile(path, content);
      if (path === state.activeFile) {
        setEditorValue(content);
        updateTranspiledView(content);
      }
      await renderFileTree();
      return rec;
    },
    deleteFile: async (path) => {
      await storage.deleteFile(path);
      await renderFileTree();
    },
    createFolder: async (folderPath) => {
      const rec = await storage.createFolder(folderPath);
      await renderFileTree();
      return rec;
    },
    transpileCode: (source, targetLang = state.targetLang) => transpileCode(source, targetLang),
    runPreview: () => runActiveCode(),
    exportZip: (projectName = 'plaincode-project') => exportWorkspaceZip(storage, state.targetLang, projectName),
    getLanguage: () => state.targetLang,
    setLanguage: async (lang) => {
      if (!SUPPORTED_LANGUAGES[lang]) throw new Error(`Unsupported language: ${lang}`);
      state.targetLang = lang;
      $('target-lang-select').value = lang;
      await storage.setMeta('targetLang', lang);
      updateTranspiledView(getEditorValue());
      updateUIForTargetLang();
      return lang;
    },
    getVersion: () => core.version
  };

  window.PlainCodeCore = Object.freeze(core);

  $('mcp-schema-preview').textContent = JSON.stringify(
    {
      namespace: 'window.PlainCodeCore',
      version: core.version,
      mcpReady: true,
      methods: [
        'listFiles(folderPath?)',
        'readFile(path)',
        'writeFile(path, content)',
        'deleteFile(path)',
        'createFolder(folderPath)',
        'transpileCode(source, targetLang)',
        'runPreview()',
        'exportZip(projectName?)',
        'getLanguage()',
        'setLanguage(lang)',
        'getVersion()'
      ],
      capabilities: core.capabilities
    },
    null,
    2
  );
}

/* ==================== Event Wiring & Boot ==================== */

function bindEvents() {
  // Target language selector (Language-First)
  $('target-lang-select').addEventListener('change', async (e) => {
    const lang = e.target.value;
    state.targetLang = lang;
    await storage.setMeta('targetLang', lang);
    updateTranspiledView(getEditorValue());
    updateUIForTargetLang();
    mountStyleGuide(lang);

    const fileLang = inferLanguageFromPath(state.activeFile);
    if (fileLang && fileLang !== lang) {
      appendTerminal(
        `[Target] ${SUPPORTED_LANGUAGES[lang].label} select hua, lekin "${state.activeFile}" ek ${SUPPORTED_LANGUAGES[fileLang].shortLabel} file hai. ` +
          'Style Guide mein "Load Example in Editor" dabayein ya +File se naya .plain file banayein.'
      );
    }

    if (lang === 'html' && $('chk-auto-refresh').checked) {
      await refreshWebsitePreview();
    }
  });

  // Run / Live Preview
  $('btn-run-preview').addEventListener('click', () => runActiveCode());

  // Explain Code (BYOK or Offline)
  $('btn-explain-code').addEventListener('click', async () => {
    switchRightTab('preview');
    switchMobilePane('output');
    const source = getEditorValue();
    const compiled = updateTranspiledView(source);
    setRunStatus('Explaining...');
    appendTerminal('[Explain Code] Hinglish explanation generate ho rahi hai...', true);
    try {
      const res = await explainCodeWithBYOK(source, compiled.code, state.targetLang);
      const badge = res.mode === 'offline' ? 'Offline Mode' : `${res.mode.toUpperCase()} (${res.model})`;
      appendTerminal(`[Explain Code — ${badge}]\n\n${res.text}`, true);
      setRunStatus('Explained');
    } catch (err) {
      appendTerminal(`[BYOK Error] ${err.message}\n\nCheck your API key in "API Keys".`);
      setRunStatus('API Error');
    }
  });

  // Open Guide tab
  $('btn-open-guide').addEventListener('click', () => {
    mountStyleGuide(state.targetLang);
    switchRightTab('guide');
    switchMobilePane('output');
  });

  // Export Project ZIP
  $('btn-export-zip').addEventListener('click', async () => {
    try {
      const res = await exportWorkspaceZip(storage, state.targetLang);
      appendTerminal(`[Export ZIP] Downloaded ${res.archiveName} (${res.fileCount} files + dist/ compiled outputs).`);
    } catch (err) {
      appendTerminal(`[Export Error] ${err.message}`);
    }
  });

  // BYOK Modal
  $('btn-api-settings').addEventListener('click', () => {
    const cfg = loadByokConfig();
    $('byok-provider').value = cfg.provider;
    $('byok-model').value = cfg.model;
    $('byok-key').value = cfg.apiKey;
    $('byok-key').placeholder = BYOK_PROVIDERS[cfg.provider].placeholder;
    openModal('modal-api');
  });

  $('byok-provider').addEventListener('change', (e) => {
    const p = BYOK_PROVIDERS[e.target.value];
    if (p) {
      $('byok-model').value = p.defaultModel;
      $('byok-key').placeholder = p.placeholder;
    }
  });

  $('btn-save-byok').addEventListener('click', () => {
    saveByokConfig({
      provider: $('byok-provider').value,
      model: $('byok-model').value,
      apiKey: $('byok-key').value
    });
    closeModal('modal-api');
    appendTerminal('[BYOK] API key saved locally in browser localStorage.');
  });

  $('btn-clear-byok').addEventListener('click', () => {
    clearByokConfig();
    $('byok-key').value = '';
    appendTerminal('[BYOK] API key cleared from localStorage.');
  });

  // MCP Inspector Modal
  $('btn-mcp-badge').addEventListener('click', () => openModal('modal-mcp'));

  // Close modal buttons
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  // Esc closes the top-most open modal, or the Style Guide panel
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
    if (open.length) {
      const top = open[open.length - 1];
      if (top.id === 'modal-confirm' && state.pendingConfirm) state.pendingConfirm();
      else closeModal(top.id);
      e.preventDefault();
      return;
    }
    const guide = $('panel-guide');
    if (guide && guide.classList.contains('active')) {
      switchRightTab('preview');
      e.preventDefault();
    }
  });

  // Optional AI fallback for lines the offline transpiler did not understand (BYOK only)
  const aiBtn = $('btn-ai-translate');
  if (aiBtn) {
    aiBtn.addEventListener('click', async () => {
      const lines = state.lastUnknownLines || [];
      if (!lines.length) return;
      setRunStatus('AI translating...');
      appendTerminal('[AI se translate] Samajh na aayi lines ko PlainCode mein badal rahe hain...');
      try {
        const res = await translateLinesWithBYOK(lines, state.targetLang);
        appendTerminal(`[AI se translate — ${res.mode.toUpperCase()} (${res.model})] Yeh lines editor mein paste karke dobara Run karein:\n\n${res.text}`);
        setRunStatus('AI Suggestion Ready');
      } catch (err) {
        appendTerminal(`[BYOK Error] ${err.message}`);
        setRunStatus('API Error');
      }
    });
  }

  // Right tabs & Mobile tabs
  document.querySelectorAll('.right-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchRightTab(btn.dataset.rightTab));
  });
  document.querySelectorAll('.mobile-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchMobilePane(btn.dataset.mobilePane));
  });

  // Quick Keyword Bar
  document.querySelectorAll('.kw-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const snippet = chip.dataset.insert.replace(/\\n/g, '\n');
      insertAtCursor(snippet);
    });
  });

  // Viewport toggles (Desktop / Mobile / New Tab / Fullscreen)
  $('btn-view-desktop').addEventListener('click', () => {
    $('btn-view-desktop').classList.add('active');
    $('btn-view-mobile').classList.remove('active');
    $('preview-frame-shell').classList.remove('mobile');
    $('preview-frame-shell').classList.add('desktop');
  });

  $('btn-view-mobile').addEventListener('click', () => {
    $('btn-view-mobile').classList.add('active');
    $('btn-view-desktop').classList.remove('active');
    $('preview-frame-shell').classList.remove('desktop');
    $('preview-frame-shell').classList.add('mobile');
  });

  $('btn-open-blob-tab').addEventListener('click', async () => {
    if (!state.lastBlobUrl) await refreshWebsitePreview();
    if (state.lastBlobUrl) window.open(state.lastBlobUrl, '_blank', 'noopener');
  });

  $('btn-fullscreen-preview').addEventListener('click', async () => {
    if (!state.lastBlobUrl) await refreshWebsitePreview();
    $('fs-iframe').src = state.lastBlobUrl;
    openModal('modal-fullscreen');
  });

  $('btn-fs-desktop').addEventListener('click', () => {
    $('btn-fs-desktop').classList.add('active');
    $('btn-fs-mobile').classList.remove('active');
    $('fs-iframe').classList.remove('mobile');
  });
  $('btn-fs-mobile').addEventListener('click', () => {
    $('btn-fs-mobile').classList.add('active');
    $('btn-fs-desktop').classList.remove('active');
    $('fs-iframe').classList.add('mobile');
  });

  // Target Code Copy & Save
  $('btn-copy-target').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.lastTranspiled.code || '');
      appendTerminal('[Target Code] Copied to clipboard.');
    } catch (_) {
      appendTerminal('[Target Code] Select text directly to copy.');
    }
  });
  $('btn-save-target').addEventListener('click', async () => {
    const filename = $('target-filename-label').textContent || 'output.txt';
    await storage.saveFileToDisk(filename, state.lastTranspiled.code || '');
  });

  $('btn-clear-terminal').addEventListener('click', () => appendTerminal('', true));

  // File Explorer Buttons
  $('btn-new-file').addEventListener('click', async () => {
    const name = await openPromptModal({
      title: 'New File',
      label: 'File path (e.g. scripts/app.plain or website/about.html)',
      placeholder: 'scripts/my_script.plain'
    });
    if (!name) return;
    await storage.writeFile(name, '// New PlainCode file\ndikhao "Hello from PlainCode!"\n');
    await openFile(storage.normalizePath(name));
    switchMobilePane('editor');
  });

  $('btn-new-folder').addEventListener('click', async () => {
    const dir = await openPromptModal({
      title: 'New Folder',
      label: 'Folder name',
      placeholder: 'my-project'
    });
    if (!dir) return;
    await storage.createFolder(dir);
    await renderFileTree();
  });

  $('btn-reset-workspace').addEventListener('click', async () => {
    if (!(await openConfirmModal({ title: 'Reset Workspace', message: 'Reset workspace back to default starter files?', okLabel: 'Reset' }))) return;
    await storage.resetWorkspace();
    await openFile('website/index.plain');
    appendTerminal('[Workspace] Reset to starter demo files.', true);
  });

  $('btn-open-folder').addEventListener('click', async () => {
    try {
      const res = await storage.openLocalFolder();
      if (!res.supported) {
        $('input-folder-fallback').click();
        return;
      }
      await renderFileTree();
      if (res.files && res.files[0]) await openFile(res.files[0]);
      appendTerminal(`[Local Folder] Opened "${res.folderName}" (${res.count} files linked to disk).`, true);
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        appendTerminal(`[Local Folder Error] ${err.message}`);
      }
    }
  });

  $('input-folder-fallback').addEventListener('change', async (e) => {
    const res = await storage.importFileList(e.target.files);
    await renderFileTree();
    if (res.files && res.files[0]) await openFile(res.files[0]);
    appendTerminal(`[Local Import] Imported ${res.count} files into IndexedDB.`, true);
    e.target.value = '';
  });

  $('btn-save-disk').addEventListener('click', async () => {
    const content = getEditorValue();
    await storage.writeFile(state.activeFile, content);
    const res = await storage.saveFileToDisk(state.activeFile, content);
    if (res.method !== 'cancelled') {
      $('dirty-dot').classList.add('hidden');
      appendTerminal(`[Save to Disk] Saved "${res.filename}" (${res.method}).`);
    }
  });

  // Listen for console messages from Virtual Localhost preview iframe
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (data && data.source === 'plaincode-preview') {
      appendTerminal(`[Preview ${data.level}] ${data.text}`);
    }
  });

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    $('btn-install-pwa').classList.remove('hidden');
  });

  $('btn-install-pwa').addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    $('btn-install-pwa').classList.add('hidden');
  });
}

async function boot() {
  await storage.init();

  const savedFile = (await storage.getMeta('activeFile')) || 'website/index.plain';
  const savedLang = (await storage.getMeta('targetLang')) || 'html';
  state.targetLang = SUPPORTED_LANGUAGES[savedLang] ? savedLang : 'html';
  $('target-lang-select').value = state.targetLang;

  const content = (await storage.readFile(savedFile)) ?? (await storage.readFile('website/index.plain')) ?? '';
  state.activeFile = (await storage.readFile(savedFile)) !== null ? savedFile : 'website/index.plain';
  state.currentCode = content;
  $('active-file-name').textContent = state.activeFile;

  const monacoLoaded = await initMonacoEditor();
  if (!monacoLoaded) {
    activateFallbackEditor();
  } else {
    setEditorValue(content);
    updateMonacoModeForFile(state.activeFile);
  }

  bindEvents();
  setupResizers();
  mountStyleGuide(state.targetLang);
  updateTranspiledView(content);
  updateUIForTargetLang();
  await renderFileTree();
  registerPlainCodeCore();

  if (state.targetLang === 'html') {
    await refreshWebsitePreview();
  }

  // Register Service Worker for Offline PWA support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker registration skipped:', err);
    });
  }
}

boot();
