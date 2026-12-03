/**
 * PlainCode Virtual Localhost, Script Runners (Pyodide + Sandboxed JS), and JSZip Project Export.
 * Runs 100% inside the user's browser with zero backend servers.
 */

import { transpileCode } from './transpiler.js';

let pyodideInstance = null;
let pyodideLoadingPromise = null;
let currentPreviewBlobUrl = null;

/**
 * Bundles workspace HTML/CSS/JS and creates a browser-internal Virtual Localhost Blob URL.
 * @param {string} compiledHtml
 * @param {Array<{path:string, content:string}>} allFiles
 * @param {string} activePath
 * @returns {{ blobUrl: string, html: string }}
 */
export function buildVirtualLocalhost(compiledHtml, allFiles = [], activePath = '') {
  const activeDir = activePath.includes('/') ? activePath.slice(0, activePath.lastIndexOf('/')) : '';

  const cssFiles = allFiles.filter((f) => {
    if (!f.path.endsWith('.css')) return false;
    return !activeDir || f.path.startsWith(activeDir + '/') || !f.path.includes('/');
  });

  const jsFiles = allFiles.filter((f) => {
    if (!f.path.endsWith('.js') || f.path.endsWith('.plain')) return false;
    return !activeDir || f.path.startsWith(activeDir + '/') || !f.path.includes('/');
  });

  let finalHtml = String(compiledHtml || '');

  // Inject bundled workspace CSS before </head>
  if (cssFiles.length > 0) {
    const cssTag = cssFiles
      .map((f) => `  <style data-virtual-file="${f.path}">\n${f.content}\n  </style>`)
      .join('\n');
    if (finalHtml.includes('</head>')) {
      finalHtml = finalHtml.replace('</head>', `${cssTag}\n</head>`);
    } else {
      finalHtml = `${cssTag}\n${finalHtml}`;
    }
  }

  // Inject console bridge + bundled workspace JS before </body>
  const consoleBridge = `  <script>
    (function() {
      var origLog = console.log, origErr = console.error, origWarn = console.warn;
      function emit(level, args) {
        try {
          window.parent.postMessage({
            source: 'plaincode-preview',
            level: level,
            text: Array.from(args).map(function(a) {
              return typeof a === 'object' ? JSON.stringify(a) : String(a);
            }).join(' ')
          }, '*');
        } catch (e) {}
      }
      console.log = function() { emit('log', arguments); origLog.apply(console, arguments); };
      console.warn = function() { emit('warn', arguments); origWarn.apply(console, arguments); };
      console.error = function() { emit('error', arguments); origErr.apply(console, arguments); };
      window.addEventListener('error', function(e) {
        emit('error', [e.message + ' (line ' + e.lineno + ')']);
      });
    })();
  </script>`;

  const jsTags = jsFiles
    .map((f) => `  <script data-virtual-file="${f.path}">\n${f.content}\n  </script>`)
    .join('\n');

  const injectBody = `${consoleBridge}\n${jsTags}`;
  if (finalHtml.includes('</body>')) {
    finalHtml = finalHtml.replace('</body>', `${injectBody}\n</body>`);
  } else {
    finalHtml += `\n${injectBody}`;
  }

  if (currentPreviewBlobUrl) {
    try {
      URL.revokeObjectURL(currentPreviewBlobUrl);
    } catch (_) {}
  }

  const blob = new Blob([finalHtml], { type: 'text/html;charset=utf-8' });
  currentPreviewBlobUrl = URL.createObjectURL(blob);

  return {
    blobUrl: currentPreviewBlobUrl,
    html: finalHtml
  };
}

/**
 * Lazy-loads Pyodide WebAssembly runtime from jsDelivr CDN and runs Python code.
 */
export async function runPythonCode(pythonCode, onStatus) {
  if (typeof window === 'undefined') {
    throw new Error('Pyodide runner requires a browser environment.');
  }

  if (!pyodideInstance) {
    if (!pyodideLoadingPromise) {
      pyodideLoadingPromise = (async () => {
        if (onStatus) onStatus('Loading Pyodide Python runtime (WebAssembly)...');
        if (typeof window.loadPyodide !== 'function') {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
            script.async = true;
            script.onload = resolve;
            script.onerror = () => reject(new Error('Could not load Pyodide CDN. Check internet connection for first-time Python WASM download.'));
            document.head.appendChild(script);
          });
        }
        const py = await window.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
        });
        pyodideInstance = py;
        return py;
      })();
    }
    try {
      await pyodideLoadingPromise;
    } catch (err) {
      pyodideLoadingPromise = null;
      throw err;
    }
  }

  const outputLines = [];
  const start = performance.now();

  pyodideInstance.setStdout({
    batched: (str) => outputLines.push(str)
  });
  pyodideInstance.setStderr({
    batched: (str) => outputLines.push(`[stderr] ${str}`)
  });

  // Override input() cleanly using browser prompt()
  const wrappedCode = `
import builtins
from js import prompt as _pc_prompt
def _pc_input(msg=""):
    res = _pc_prompt(str(msg))
    return "" if res is None else str(res)
builtins.input = _pc_input
${pythonCode}
`;

  try {
    await pyodideInstance.runPythonAsync(wrappedCode);
    const ms = Math.round(performance.now() - start);
    return {
      ok: true,
      output: outputLines.join('\n') || '(Program finished with no output)',
      durationMs: ms
    };
  } catch (err) {
    const ms = Math.round(performance.now() - start);
    return {
      ok: false,
      output: outputLines.join('\n'),
      error: String(err.message || err),
      durationMs: ms
    };
  }
}

/**
 * Executes JavaScript code inside an isolated sandboxed iframe (allow-scripts only).
 */
export function runJavaScriptSandbox(jsCode, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const runId = `pc_run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const logs = [];
    const start = performance.now();

    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts allow-modals');
    iframe.style.display = 'none';

    let settled = false;
    let timer = null;

    function cleanup() {
      window.removeEventListener('message', onMessage);
      if (timer) clearTimeout(timer);
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }

    function finish(ok, error = null) {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        ok,
        output: logs.join('\n') || (ok ? '(Program finished with no output)' : ''),
        error,
        durationMs: Math.round(performance.now() - start)
      });
    }

    function onMessage(event) {
      const data = event.data;
      if (!data || data.runId !== runId) return;
      if (data.type === 'log') logs.push(data.text);
      else if (data.type === 'error') logs.push(`[error] ${data.text}`);
      else if (data.type === 'done') finish(data.ok, data.error || null);
    }

    window.addEventListener('message', onMessage);

    timer = setTimeout(() => {
      finish(false, `Execution timed out after ${timeoutMs}ms (possible infinite loop).`);
    }, timeoutMs);

    const safePayload = JSON.stringify(String(jsCode || ''));
    const runnerHtml = `<!DOCTYPE html><html><body><script>
      (function() {
        var runId = ${JSON.stringify(runId)};
        function send(type, text, extra) {
          parent.postMessage(Object.assign({ runId: runId, type: type, text: text }, extra || {}), '*');
        }
        function fmt(args) {
          return Array.from(args).map(function(v) {
            if (typeof v === 'object' && v !== null) {
              try { return JSON.stringify(v); } catch(e) { return String(v); }
            }
            return String(v);
          }).join(' ');
        }
        console.log = function() { send('log', fmt(arguments)); };
        console.info = function() { send('log', fmt(arguments)); };
        console.warn = function() { send('log', '[warn] ' + fmt(arguments)); };
        console.error = function() { send('error', fmt(arguments)); };

        try {
          var code = ${safePayload};
          var fn = new Function(code);
          var res = fn();
          if (res !== undefined) send('log', '=> ' + fmt([res]));
          send('done', '', { ok: true });
        } catch (err) {
          send('done', '', { ok: false, error: err && err.message ? err.message : String(err) });
        }
      })();
    <\/script></body></html>`;

    iframe.srcdoc = runnerHtml;
    document.body.appendChild(iframe);
  });
}

/**
 * Exports all workspace files + transpiled build files as a downloadable .zip archive using JSZip.
 */
export async function exportWorkspaceZip(storage, activeTargetLang = 'html', projectName = 'plaincode-project') {
  if (typeof window === 'undefined' || typeof window.JSZip === 'undefined') {
    throw new Error('JSZip library not loaded. Please check your connection and reload.');
  }

  const zip = new window.JSZip();
  const files = await storage.listFiles();

  for (const file of files) {
    if (file.path.endsWith('/.keep')) continue;
    zip.file(file.path, file.content);

    // Also include compiled target artifacts in dist/ for .plain files
    if (file.path.endsWith('.plain')) {
      let lang = activeTargetLang;
      if (file.path.includes('website/') || file.path.endsWith('index.plain')) lang = 'html';
      else if (file.path.endsWith('.js.plain')) lang = 'javascript';
      else if (file.path.endsWith('.cpp.plain')) lang = 'cpp';
      else if (file.path.endsWith('.java.plain')) lang = 'java';
      else if (file.path.includes('scripts/')) lang = 'python';

      const res = transpileCode(file.content, lang);
      const outName = file.path.replace(/(\.(js|cpp|java|py))?\.plain$/i, res.ext);
      zip.file(`dist/${outName}`, res.code);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${projectName}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  return { fileCount: files.filter((f) => !f.path.endsWith('/.keep')).length, archiveName: `${projectName}.zip` };
}
