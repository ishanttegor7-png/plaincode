/**
 * PlainCode Offline Hybrid Transpiler Engine
 * Translates Plain English & Hinglish logic into HTML/CSS/JS, Python, JavaScript, C++, or Java.
 * Zero external dependencies — runs 100% client-side in browser or Node.js.
 */

export const SUPPORTED_LANGUAGES = {
  html: {
    id: 'html',
    label: 'HTML/CSS/JS Website',
    shortLabel: 'Website',
    ext: '.html',
    monacoLang: 'html',
    runnable: true,
    mode: 'website'
  },
  python: {
    id: 'python',
    label: 'Python (.py)',
    shortLabel: 'Python',
    ext: '.py',
    monacoLang: 'python',
    runnable: true,
    mode: 'script'
  },
  javascript: {
    id: 'javascript',
    label: 'JavaScript (.js)',
    shortLabel: 'JavaScript',
    ext: '.js',
    monacoLang: 'javascript',
    runnable: true,
    mode: 'script'
  },
  cpp: {
    id: 'cpp',
    label: 'C++ (.cpp)',
    shortLabel: 'C++',
    ext: '.cpp',
    monacoLang: 'cpp',
    runnable: false,
    mode: 'compiled'
  },
  java: {
    id: 'java',
    label: 'Java (.java)',
    shortLabel: 'Java',
    ext: '.java',
    monacoLang: 'java',
    runnable: false,
    mode: 'compiled'
  }
};

/**
 * Splits a string outside quotes/brackets by a delimiter (e.g. comma).
 */
function splitTopLevel(str, delimiter = ',') {
  const parts = [];
  let current = '';
  let quote = null;
  let depth = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const prev = i > 0 ? str[i - 1] : '';

    if (quote) {
      current += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      current += ch;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1);
      current += ch;
      continue;
    }
    if (ch === delimiter && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim() !== '' || parts.length > 0) {
    parts.push(current.trim());
  }
  return parts.filter(Boolean);
}

/**
 * Replaces Hinglish / Plain English keywords in an expression ONLY outside string literals.
 */
function transformOutsideStrings(expr, replacer) {
  let out = '';
  let token = '';
  let quote = null;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';

    if (quote) {
      out += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      if (token) {
        out += replacer(token);
        token = '';
      }
      quote = ch;
      out += ch;
      continue;
    }
    token += ch;
  }
  if (token) out += replacer(token);
  return out;
}

function normalizeExpression(rawExpr, targetLang) {
  let expr = String(rawExpr || '').trim();
  if (!expr) return '';

  return transformOutsideStrings(expr, (chunk) => {
    let s = chunk;

    // Multi-word natural operators first
    s = s.replace(/\bnahi\s+barabar\b/gi, '!=');
    s = s.replace(/\bnot\s+equal\s+to\b/gi, '!=');
    s = s.replace(/\bbarabar\s+hai\b/gi, '==');
    s = s.replace(/\bequal\s+to\b/gi, '==');
    s = s.replace(/\bgreater\s+than\s+or\s+equal\s+to\b/gi, '>=');
    s = s.replace(/\bless\s+than\s+or\s+equal\s+to\b/gi, '<=');
    s = s.replace(/\bgreater\s+than\b/gi, '>');
    s = s.replace(/\bless\s+than\b/gi, '<');
    s = s.replace(/\bse\s+bada\b/gi, '>');
    s = s.replace(/\bse\s+chhota\b/gi, '<');
    s = s.replace(/\bbarabar\b/gi, '==');
    s = s.replace(/\bequals\b/gi, '==');
    s = s.replace(/\bbada\b/gi, '>');
    s = s.replace(/\bchhota\b/gi, '<');

    // Logical & literal keywords
    if (targetLang === 'python') {
      s = s.replace(/\baur\b/gi, 'and');
      s = s.replace(/\bya\b/gi, 'or');
      s = s.replace(/\bnahi\b/gi, 'not');
      s = s.replace(/\bsach\b/gi, 'True');
      s = s.replace(/\bjhooth\b/gi, 'False');
      s = s.replace(/\bkhali\b/gi, 'None');
      s = s.replace(/\btrue\b/g, 'True');
      s = s.replace(/\bfalse\b/g, 'False');
      s = s.replace(/\bnull\b/g, 'None');
      s = s.replace(/\blength\(([^)]+)\)/gi, 'len($1)');
      s = s.replace(/([a-zA-Z_]\w*)\.length\b/g, 'len($1)');
    } else {
      s = s.replace(/\baur\b/gi, '&&');
      s = s.replace(/\band\b/gi, '&&');
      s = s.replace(/\bya\b/gi, '||');
      s = s.replace(/\bor\b/gi, '||');
      s = s.replace(/\bnahi\b/gi, '!');
      s = s.replace(/\bnot\b/gi, '!');
      s = s.replace(/\bsach\b/gi, 'true');
      s = s.replace(/\bjhooth\b/gi, 'false');
      if (targetLang === 'cpp') {
        s = s.replace(/\bkhali\b/gi, 'nullptr');
        s = s.replace(/\blength\(([^)]+)\)/gi, '$1.size()');
      } else if (targetLang === 'java') {
        s = s.replace(/\bkhali\b/gi, 'null');
        s = s.replace(/\blength\(([^)]+)\)/gi, '$1.length()');
      } else {
        s = s.replace(/\bkhali\b/gi, 'null');
        s = s.replace(/\blength\(([^)]+)\)/gi, '$1.length');
      }
    }

    // Input helper expression: puchho "msg" / ask "msg" / input "msg"
    s = s.replace(/\b(?:puchho|ask|input)\s*\(([^)]*)\)/gi, (_, inner) => {
      const promptArg = inner.trim() || '""';
      if (targetLang === 'python') return `input(${promptArg})`;
      if (targetLang === 'javascript') return `prompt(${promptArg})`;
      return `/* input(${promptArg}) */ ""`;
    });
    s = s.replace(/^(?:puchho|ask)\s+(.+)$/i, (_, inner) => {
      const promptArg = inner.trim();
      if (targetLang === 'python') return `input(${promptArg})`;
      if (targetLang === 'javascript') return `prompt(${promptArg})`;
      return `/* input(${promptArg}) */ ""`;
    });

    return s;
  });
}

function inferLiteralType(valExpr, targetLang) {
  const v = valExpr.trim();
  if (/^["'`]/.test(v)) return targetLang === 'java' ? 'String' : 'string';
  if (/^(true|false|sach|jhooth)$/i.test(v)) return targetLang === 'java' ? 'boolean' : 'bool';
  if (/^-?\d+$/.test(v)) return 'int';
  if (/^-?\d+\.\d+$/.test(v)) return 'double';
  if (v.startsWith('[')) {
    const inner = v.slice(1, -1).trim();
    const first = splitTopLevel(inner)[0] || '';
    if (/^["'`]/.test(first)) return targetLang === 'java' ? 'ArrayList<String>' : 'vector<string>';
    if (/^-?\d+\.\d+$/.test(first)) return targetLang === 'java' ? 'ArrayList<Double>' : 'vector<double>';
    return targetLang === 'java' ? 'ArrayList<Integer>' : 'vector<int>';
  }
  return targetLang === 'java' ? 'var' : 'auto';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Parses PlainCode script lines into a structured AST of statements and blocks.
 * Supports both `{ ... }` braces and indentation/colon blocks.
 */
function parseScriptAST(source) {
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  const root = { type: 'program', body: [] };
  const stack = [{ node: root, indent: -1, brace: false }];

  function currentBlock() {
    return stack[stack.length - 1].node.body;
  }

  function closeIndentBlocks(currentIndent) {
    while (stack.length > 1) {
      const top = stack[stack.length - 1];
      if (top.brace) break;
      if (currentIndent <= top.indent) {
        stack.pop();
      } else {
        break;
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    const indent = rawLine.search(/\S|$/);

    if (!trimmed) continue;

    // Handle closing brace
    if (trimmed === '}' || trimmed === 'khatam' || trimmed === 'end') {
      if (stack.length > 1) stack.pop();
      continue;
    }

    // Handle `} warna {` or `} else {` on same line
    let working = trimmed;
    if (/^\}\s*/.test(working)) {
      if (stack.length > 1) stack.pop();
      working = working.replace(/^\}\s*/, '').trim();
      if (!working) continue;
    } else {
      closeIndentBlocks(indent);
    }

    // Comments
    if (working.startsWith('//') || working.startsWith('#') || /^note\s*:/i.test(working) || /^comment\s*:/i.test(working)) {
      const text = working.replace(/^(\/\/|#|(?:note|comment)\s*:)\s*/i, '');
      currentBlock().push({ type: 'comment', text, line: i + 1 });
      continue;
    }

    // Check if opens a block
    const opensBrace = working.endsWith('{');
    const opensColon = !opensBrace && working.endsWith(':');
    const cleanHeader = working.replace(/[{:]\s*$/, '').trim();

    // 1. Function declaration: kaam name(args) / function name(args) / define name(args)
    let m = cleanHeader.match(/^(?:kaam|function|define|def)\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)$/i);
    if (m) {
      const fnNode = {
        type: 'function',
        name: m[1],
        params: splitTopLevel(m[2]).map((p) => p.trim()).filter(Boolean),
        body: [],
        line: i + 1
      };
      currentBlock().push(fnNode);
      if (opensBrace || opensColon || true) {
        stack.push({ node: fnNode, indent, brace: opensBrace });
      }
      continue;
    }

    // 2. Else If: warna agar / nahi to agar / else if / elif
    m = cleanHeader.match(/^(?:warna\s+agar|nahi\s+to\s+agar|else\s+if|elif)\s+(.+)$/i);
    if (m) {
      const node = { type: 'elif', condition: m[1].replace(/^\((.*)\)$/, '$1').trim(), body: [], line: i + 1 };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 3. Else: warna / nahi to / else
    if (/^(?:warna|nahi\s+to|else)$/i.test(cleanHeader)) {
      const node = { type: 'else', body: [], line: i + 1 };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 4. If: agar / if
    m = cleanHeader.match(/^(?:agar|if)\s+(.+)$/i);
    if (m) {
      const node = { type: 'if', condition: m[1].replace(/^\((.*)\)$/, '$1').trim(), body: [], line: i + 1 };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 5. While: jabtak / while
    m = cleanHeader.match(/^(?:jabtak|jab\s+tak|while)\s+(.+)$/i);
    if (m) {
      const node = { type: 'while', condition: m[1].replace(/^\((.*)\)$/, '$1').trim(), body: [], line: i + 1 };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 6. Repeat N times: repeat 5 times / 5 baar / duhrao 5 baar
    m = cleanHeader.match(/^(?:repeat\s+(\d+)\s+times|(?:duhrao\s+)?(\d+)\s+baar)$/i);
    if (m) {
      const count = m[1] || m[2];
      const node = { type: 'repeat', count, body: [], line: i + 1 };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 7. For-each: har x mein list / for each x in list / for x in list
    m = cleanHeader.match(/^(?:har|for\s+each|for)\s+([a-zA-Z_]\w*)\s+(?:mein|in)\s+(.+)$/i);
    if (m) {
      const node = { type: 'foreach', item: m[1], iterable: m[2].trim(), body: [], line: i + 1 };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 8. Return: wapas / return
    m = working.match(/^(?:wapas|return)(?:\s+(.*))?$/i);
    if (m) {
      currentBlock().push({ type: 'return', value: (m[1] || '').replace(/;$/, '').trim(), line: i + 1 });
      continue;
    }

    // 9. Break / Continue
    if (/^(?:roko|break);?$/i.test(working)) {
      currentBlock().push({ type: 'break', line: i + 1 });
      continue;
    }
    if (/^(?:aage\s+badho|continue);?$/i.test(working)) {
      currentBlock().push({ type: 'continue', line: i + 1 });
      continue;
    }

    // 10. Output: dikhao / likho / batao / show / print / display
    m = working.match(/^(?:dikhao|likho|batao|show|print|display)\s*\(?(.+?)\)?;?$/i);
    if (m && !working.includes('=')) {
      // Handle `dikhao("hi")` vs `dikhao "hi", x`
      let argStr = m[1].trim();
      if (/^(?:dikhao|likho|batao|show|print|display)\s*\(/i.test(working)) {
        argStr = working.replace(/^(?:dikhao|likho|batao|show|print|display)\s*\(/i, '').replace(/\);?$/, '').trim();
      }
      currentBlock().push({ type: 'print', args: splitTopLevel(argStr), line: i + 1 });
      continue;
    }

    // 11. List append: items mein jodo val / add val to items
    m = working.match(/^([a-zA-Z_]\w*)\s+mein\s+jodo\s+(.+?);?$/i);
    if (m) {
      currentBlock().push({ type: 'append', listName: m[1], value: m[2].trim(), line: i + 1 });
      continue;
    }
    m = working.match(/^add\s+(.+?)\s+to\s+([a-zA-Z_]\w*);?$/i);
    if (m) {
      currentBlock().push({ type: 'append', listName: m[2], value: m[1].trim(), line: i + 1 });
      continue;
    }

    // 12. List declaration: list items = [1, 2, 3]
    m = working.match(/^list\s+([a-zA-Z_]\w*)\s*=\s*(.+?);?$/i);
    if (m) {
      currentBlock().push({ type: 'listDecl', name: m[1], value: m[2].trim(), line: i + 1 });
      continue;
    }

    // 13. Variable declaration: banau / rakho / create / set / let / var
    m = working.match(/^(?:banau|rakho|create|set|let|var)\s+([a-zA-Z_]\w*)\s*=\s*(.+?);?$/i);
    if (m) {
      currentBlock().push({ type: 'varDecl', name: m[1], value: m[2].trim(), line: i + 1 });
      continue;
    }

    // 14. Reassignment or compound assignment: x = x + 1, x += 1
    m = working.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=|=)\s*(.+?);?$/);
    if (m) {
      currentBlock().push({ type: 'assign', name: m[1], op: m[2], value: m[3].trim(), line: i + 1 });
      continue;
    }

    // 15. Function call: call foo(a, b) or foo(a, b)
    m = working.match(/^(?:call\s+)?([a-zA-Z_]\w*\s*\(.*\));?$/i);
    if (m) {
      currentBlock().push({ type: 'expr', raw: m[1], line: i + 1 });
      continue;
    }

    // Fallback raw statement
    currentBlock().push({ type: 'raw', raw: working, line: i + 1 });
  }

  return root;
}

function emitPython(ast) {
  const lines = [];
  const declared = new Set();

  function emitNodes(nodes, depth) {
    const pad = '    '.repeat(depth);
    if (nodes.length === 0 && depth > 0) {
      lines.push(`${pad}pass`);
      return;
    }
    for (const n of nodes) {
      switch (n.type) {
        case 'comment':
          lines.push(`${pad}# ${n.text}`);
          break;
        case 'varDecl':
        case 'listDecl':
          declared.add(n.name);
          lines.push(`${pad}${n.name} = ${normalizeExpression(n.value, 'python')}`);
          break;
        case 'assign':
          lines.push(`${pad}${n.name} ${n.op} ${normalizeExpression(n.value, 'python')}`);
          break;
        case 'append':
          lines.push(`${pad}${n.listName}.append(${normalizeExpression(n.value, 'python')})`);
          break;
        case 'print': {
          const args = n.args.map((a) => normalizeExpression(a, 'python')).join(', ');
          lines.push(`${pad}print(${args})`);
          break;
        }
        case 'if':
          lines.push(`${pad}if ${normalizeExpression(n.condition, 'python')}:`);
          emitNodes(n.body, depth + 1);
          break;
        case 'elif':
          lines.push(`${pad}elif ${normalizeExpression(n.condition, 'python')}:`);
          emitNodes(n.body, depth + 1);
          break;
        case 'else':
          lines.push(`${pad}else:`);
          emitNodes(n.body, depth + 1);
          break;
        case 'while':
          lines.push(`${pad}while ${normalizeExpression(n.condition, 'python')}:`);
          emitNodes(n.body, depth + 1);
          break;
        case 'repeat':
          lines.push(`${pad}for _i in range(${n.count}):`);
          emitNodes(n.body, depth + 1);
          break;
        case 'foreach':
          lines.push(`${pad}for ${n.item} in ${normalizeExpression(n.iterable, 'python')}:`);
          emitNodes(n.body, depth + 1);
          break;
        case 'function':
          lines.push(`${pad}def ${n.name}(${n.params.join(', ')}):`);
          emitNodes(n.body, depth + 1);
          break;
        case 'return':
          lines.push(`${pad}return${n.value ? ' ' + normalizeExpression(n.value, 'python') : ''}`);
          break;
        case 'break':
          lines.push(`${pad}break`);
          break;
        case 'continue':
          lines.push(`${pad}continue`);
          break;
        case 'expr':
        case 'raw':
          lines.push(`${pad}${normalizeExpression(n.raw, 'python')}`);
          break;
      }
    }
  }

  emitNodes(ast.body, 0);
  return lines.join('\n');
}

function emitJavaScript(ast) {
  const lines = [];
  const declared = new Set();

  function emitNodes(nodes, depth) {
    const pad = '  '.repeat(depth);
    for (const n of nodes) {
      switch (n.type) {
        case 'comment':
          lines.push(`${pad}// ${n.text}`);
          break;
        case 'varDecl':
        case 'listDecl': {
          const kw = declared.has(n.name) ? '' : 'let ';
          declared.add(n.name);
          lines.push(`${pad}${kw}${n.name} = ${normalizeExpression(n.value, 'javascript')};`);
          break;
        }
        case 'assign':
          lines.push(`${pad}${n.name} ${n.op} ${normalizeExpression(n.value, 'javascript')};`);
          break;
        case 'append':
          lines.push(`${pad}${n.listName}.push(${normalizeExpression(n.value, 'javascript')});`);
          break;
        case 'print': {
          const args = n.args.map((a) => normalizeExpression(a, 'javascript')).join(', ');
          lines.push(`${pad}console.log(${args});`);
          break;
        }
        case 'if':
          lines.push(`${pad}if (${normalizeExpression(n.condition, 'javascript')}) {`);
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'elif':
          // Attach cleanly to previous closing brace if present
          if (lines.length && lines[lines.length - 1].trim() === '}') {
            lines[lines.length - 1] = `${pad}} else if (${normalizeExpression(n.condition, 'javascript')}) {`;
          } else {
            lines.push(`${pad}else if (${normalizeExpression(n.condition, 'javascript')}) {`);
          }
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'else':
          if (lines.length && lines[lines.length - 1].trim() === '}') {
            lines[lines.length - 1] = `${pad}} else {`;
          } else {
            lines.push(`${pad}else {`);
          }
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'while':
          lines.push(`${pad}while (${normalizeExpression(n.condition, 'javascript')}) {`);
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'repeat':
          lines.push(`${pad}for (let _i = 0; _i < ${n.count}; _i++) {`);
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'foreach':
          lines.push(`${pad}for (const ${n.item} of ${normalizeExpression(n.iterable, 'javascript')}) {`);
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'function':
          lines.push(`${pad}function ${n.name}(${n.params.join(', ')}) {`);
          emitNodes(n.body, depth + 1);
          lines.push(`${pad}}`);
          break;
        case 'return':
          lines.push(`${pad}return${n.value ? ' ' + normalizeExpression(n.value, 'javascript') : ''};`);
          break;
        case 'break':
          lines.push(`${pad}break;`);
          break;
        case 'continue':
          lines.push(`${pad}continue;`);
          break;
        case 'expr':
        case 'raw': {
          const stmt = normalizeExpression(n.raw, 'javascript');
          lines.push(`${pad}${stmt.endsWith(';') ? stmt : stmt + ';'}`);
          break;
        }
      }
    }
  }

  emitNodes(ast.body, 0);
  return lines.join('\n');
}

function emitCpp(ast) {
  const fnNodes = ast.body.filter((n) => n.type === 'function');
  const mainNodes = ast.body.filter((n) => n.type !== 'function');
  let usesVector = false;
  let usesString = false;

  function scanUsage(nodes) {
    for (const n of nodes) {
      if (n.type === 'listDecl' || n.type === 'append') usesVector = true;
      if (n.type === 'varDecl' && /^["']/.test(n.value)) usesString = true;
      if (n.body) scanUsage(n.body);
    }
  }
  scanUsage(ast.body);

  function emitBlock(nodes, depth, declared) {
    const out = [];
    const pad = '    '.repeat(depth);
    for (const n of nodes) {
      switch (n.type) {
        case 'comment':
          out.push(`${pad}// ${n.text}`);
          break;
        case 'varDecl': {
          const expr = normalizeExpression(n.value, 'cpp');
          if (declared.has(n.name)) {
            out.push(`${pad}${n.name} = ${expr};`);
          } else {
            declared.add(n.name);
            const t = inferLiteralType(n.value, 'cpp');
            out.push(`${pad}${t} ${n.name} = ${expr};`);
          }
          break;
        }
        case 'listDecl': {
          declared.add(n.name);
          const t = inferLiteralType(n.value, 'cpp');
          const braced = n.value.trim().replace(/^\[/, '{').replace(/\]$/, '}');
          out.push(`${pad}${t} ${n.name} = ${braced};`);
          break;
        }
        case 'assign':
          out.push(`${pad}${n.name} ${n.op} ${normalizeExpression(n.value, 'cpp')};`);
          break;
        case 'append':
          out.push(`${pad}${n.listName}.push_back(${normalizeExpression(n.value, 'cpp')});`);
          break;
        case 'print': {
          const chain = n.args
            .map((a) => normalizeExpression(a, 'cpp'))
            .join(' << " " << ');
          out.push(`${pad}cout << ${chain} << endl;`);
          break;
        }
        case 'if':
          out.push(`${pad}if (${normalizeExpression(n.condition, 'cpp')}) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'elif':
          if (out.length && out[out.length - 1].trim() === '}') {
            out[out.length - 1] = `${pad}} else if (${normalizeExpression(n.condition, 'cpp')}) {`;
          } else {
            out.push(`${pad}else if (${normalizeExpression(n.condition, 'cpp')}) {`);
          }
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'else':
          if (out.length && out[out.length - 1].trim() === '}') {
            out[out.length - 1] = `${pad}} else {`;
          } else {
            out.push(`${pad}else {`);
          }
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'while':
          out.push(`${pad}while (${normalizeExpression(n.condition, 'cpp')}) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'repeat':
          out.push(`${pad}for (int _i = 0; _i < ${n.count}; _i++) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'foreach':
          out.push(`${pad}for (const auto& ${n.item} : ${normalizeExpression(n.iterable, 'cpp')}) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'return':
          out.push(`${pad}return${n.value ? ' ' + normalizeExpression(n.value, 'cpp') : ''};`);
          break;
        case 'break':
          out.push(`${pad}break;`);
          break;
        case 'continue':
          out.push(`${pad}continue;`);
          break;
        case 'expr':
        case 'raw': {
          const stmt = normalizeExpression(n.raw, 'cpp');
          out.push(`${pad}${stmt.endsWith(';') ? stmt : stmt + ';'}`);
          break;
        }
      }
    }
    return out;
  }

  const headers = ['#include <iostream>'];
  if (usesString) headers.push('#include <string>');
  if (usesVector) headers.push('#include <vector>');
  headers.push('using namespace std;', '');

  const fnLines = [];
  for (const fn of fnNodes) {
    const hasReturn = JSON.stringify(fn.body).includes('"type":"return"');
    const retType = hasReturn ? 'auto' : 'void';
    const params = fn.params.map((p) => `auto ${p}`).join(', ');
    fnLines.push(`${retType} ${fn.name}(${params}) {`);
    fnLines.push(...emitBlock(fn.body, 1, new Set(fn.params)));
    fnLines.push('}', '');
  }

  const mainLines = ['int main() {'];
  mainLines.push(...emitBlock(mainNodes, 1, new Set()));
  mainLines.push('    return 0;', '}');

  return [...headers, ...fnLines, ...mainLines].join('\n');
}

function emitJava(ast) {
  const fnNodes = ast.body.filter((n) => n.type === 'function');
  const mainNodes = ast.body.filter((n) => n.type !== 'function');
  let usesList = false;

  function scan(nodes) {
    for (const n of nodes) {
      if (n.type === 'listDecl' || n.type === 'append') usesList = true;
      if (n.body) scan(n.body);
    }
  }
  scan(ast.body);

  function emitBlock(nodes, depth, declared) {
    const out = [];
    const pad = '    '.repeat(depth);
    for (const n of nodes) {
      switch (n.type) {
        case 'comment':
          out.push(`${pad}// ${n.text}`);
          break;
        case 'varDecl': {
          const expr = normalizeExpression(n.value, 'java');
          if (declared.has(n.name)) {
            out.push(`${pad}${n.name} = ${expr};`);
          } else {
            declared.add(n.name);
            const t = inferLiteralType(n.value, 'java');
            out.push(`${pad}${t} ${n.name} = ${expr};`);
          }
          break;
        }
        case 'listDecl': {
          declared.add(n.name);
          const t = inferLiteralType(n.value, 'java');
          const inner = n.value.trim().replace(/^\[/, '').replace(/\]$/, '').trim();
          out.push(`${pad}${t} ${n.name} = new ArrayList<>(Arrays.asList(${inner}));`);
          break;
        }
        case 'assign':
          out.push(`${pad}${n.name} ${n.op} ${normalizeExpression(n.value, 'java')};`);
          break;
        case 'append':
          out.push(`${pad}${n.listName}.add(${normalizeExpression(n.value, 'java')});`);
          break;
        case 'print': {
          const joined = n.args
            .map((a) => normalizeExpression(a, 'java'))
            .join(' + " " + ');
          out.push(`${pad}System.out.println(${joined});`);
          break;
        }
        case 'if':
          out.push(`${pad}if (${normalizeExpression(n.condition, 'java')}) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'elif':
          if (out.length && out[out.length - 1].trim() === '}') {
            out[out.length - 1] = `${pad}} else if (${normalizeExpression(n.condition, 'java')}) {`;
          } else {
            out.push(`${pad}else if (${normalizeExpression(n.condition, 'java')}) {`);
          }
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'else':
          if (out.length && out[out.length - 1].trim() === '}') {
            out[out.length - 1] = `${pad}} else {`;
          } else {
            out.push(`${pad}else {`);
          }
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'while':
          out.push(`${pad}while (${normalizeExpression(n.condition, 'java')}) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'repeat':
          out.push(`${pad}for (int _i = 0; _i < ${n.count}; _i++) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'foreach':
          out.push(`${pad}for (var ${n.item} : ${normalizeExpression(n.iterable, 'java')}) {`);
          out.push(...emitBlock(n.body, depth + 1, new Set(declared)));
          out.push(`${pad}}`);
          break;
        case 'return':
          out.push(`${pad}return${n.value ? ' ' + normalizeExpression(n.value, 'java') : ''};`);
          break;
        case 'break':
          out.push(`${pad}break;`);
          break;
        case 'continue':
          out.push(`${pad}continue;`);
          break;
        case 'expr':
        case 'raw': {
          const stmt = normalizeExpression(n.raw, 'java');
          out.push(`${pad}${stmt.endsWith(';') ? stmt : stmt + ';'}`);
          break;
        }
      }
    }
    return out;
  }

  const lines = [];
  if (usesList) {
    lines.push('import java.util.ArrayList;', 'import java.util.Arrays;', '');
  }
  lines.push('public class Main {');

  for (const fn of fnNodes) {
    const hasReturn = JSON.stringify(fn.body).includes('"type":"return"');
    const retType = hasReturn ? 'Object' : 'void';
    const params = fn.params.map((p) => `Object ${p}`).join(', ');
    lines.push(`    public static ${retType} ${fn.name}(${params}) {`);
    lines.push(...emitBlock(fn.body, 2, new Set(fn.params)));
    lines.push('    }', '');
  }

  lines.push('    public static void main(String[] args) {');
  lines.push(...emitBlock(mainNodes, 2, new Set()));
  lines.push('    }', '}');
  return lines.join('\n');
}

/**
 * Transpiles PlainCode Website DSL into clean responsive HTML/CSS/JS.
 * Also supports raw HTML passthrough if user writes full HTML directly.
 */
function transpileWebsiteDSL(source) {
  const trimmedSource = String(source || '').trim();
  if (/^<!doctype\s+html/i.test(trimmedSource) || /^<html[\s>]/i.test(trimmedSource)) {
    return trimmedSource;
  }

  const lines = trimmedSource.split('\n');
  let title = 'PlainCode Live App';
  let theme = 'light';
  let accent = '#0f766e';
  const bodyBlocks = [];
  let pendingCards = [];
  const customCss = [];
  const customPlainJs = [];
  let inBlock = null; // 'style' | 'script' | null
  let blockBuffer = [];
  let btnCounter = 0;

  function flushCards() {
    if (pendingCards.length === 0) return;
    const cardsHtml = pendingCards
      .map(
        (c) => `      <article class="pc-card">
        ${c.tag ? `<span class="pc-tag">${escapeHtml(c.tag)}</span>` : ''}
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.desc)}</p>
      </article>`
      )
      .join('\n');
    bodyBlocks.push(`    <section class="pc-grid">\n${cardsHtml}\n    </section>`);
    pendingCards = [];
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.trim();

    if (inBlock) {
      if (t === '}' || t === `/${inBlock}`) {
        if (inBlock === 'style') customCss.push(blockBuffer.join('\n'));
        if (inBlock === 'script') customPlainJs.push(blockBuffer.join('\n'));
        inBlock = null;
        blockBuffer = [];
      } else {
        blockBuffer.push(raw);
      }
      continue;
    }

    if (!t || t.startsWith('//') || t.startsWith('#')) continue;

    if (/^(?:style|css)\s*\{$/i.test(t)) {
      flushCards();
      inBlock = 'style';
      blockBuffer = [];
      continue;
    }
    if (/^(?:script|js)\s*\{$/i.test(t)) {
      flushCards();
      inBlock = 'script';
      blockBuffer = [];
      continue;
    }

    // Directives
    let m = t.match(/^(?:page\s+title|title)\s*:\s*(.+)$/i);
    if (m) {
      title = m[1].trim();
      continue;
    }
    m = t.match(/^theme\s*:\s*(dark|light)$/i);
    if (m) {
      theme = m[1].toLowerCase();
      continue;
    }
    m = t.match(/^accent\s*:\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)$/i);
    if (m) {
      accent = m[1].trim();
      continue;
    }

    m = t.match(/^nav\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      const [brandPart, linksPart = ''] = m[1].split('|').map((s) => s.trim());
      const links = linksPart
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((l) => `<a href="#${l.toLowerCase().replace(/[^a-z0-9]+/g, '-')}">${escapeHtml(l)}</a>`)
        .join('');
      bodyBlocks.push(`    <header class="pc-nav">
      <div class="pc-brand">${escapeHtml(brandPart)}</div>
      <nav class="pc-links">${links}</nav>
    </header>`);
      continue;
    }

    m = t.match(/^hero\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      const [hTitle = '', hSub = '', hCta = ''] = m[1].split('|').map((s) => s.trim());
      bodyBlocks.push(`    <section class="pc-hero">
      <h1>${escapeHtml(hTitle)}</h1>
      ${hSub ? `<p class="pc-sub">${escapeHtml(hSub)}</p>` : ''}
      ${hCta ? `<a class="pc-btn" href="#action" onclick="pcNotify('${escapeHtml(hCta)}')">${escapeHtml(hCta)}</a>` : ''}
    </section>`);
      continue;
    }

    m = t.match(/^heading\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      bodyBlocks.push(`    <h1 class="pc-heading">${escapeHtml(m[1].trim())}</h1>`);
      continue;
    }

    m = t.match(/^subheading\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      bodyBlocks.push(`    <h2 class="pc-subheading">${escapeHtml(m[1].trim())}</h2>`);
      continue;
    }

    m = t.match(/^(?:text|paragraph|para)\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      bodyBlocks.push(`    <p class="pc-text">${escapeHtml(m[1].trim())}</p>`);
      continue;
    }

    m = t.match(/^badge\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      bodyBlocks.push(`    <div class="pc-badge">${escapeHtml(m[1].trim())}</div>`);
      continue;
    }

    m = t.match(/^card\s*:\s*(.+)$/i);
    if (m) {
      const [cTitle = '', cDesc = '', cTag = ''] = m[1].split('|').map((s) => s.trim());
      pendingCards.push({ title: cTitle, desc: cDesc, tag: cTag });
      continue;
    }

    m = t.match(/^list\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      const items = splitTopLevel(m[1])
        .map((it) => `      <li>${escapeHtml(it)}</li>`)
        .join('\n');
      bodyBlocks.push(`    <ul class="pc-list">\n${items}\n    </ul>`);
      continue;
    }

    m = t.match(/^input\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      const [label = 'Input', id = `field_${i}`, placeholder = ''] = m[1].split('|').map((s) => s.trim());
      bodyBlocks.push(`    <div class="pc-field">
      <label for="${escapeHtml(id)}">${escapeHtml(label)}</label>
      <input id="${escapeHtml(id)}" type="text" placeholder="${escapeHtml(placeholder || label)}" />
    </div>`);
      continue;
    }

    m = t.match(/^button\s*:\s*(.+?)(?:\s*->\s*(.+))?$/i);
    if (m) {
      flushCards();
      btnCounter++;
      const label = m[1].trim();
      const actionRaw = (m[2] || '').trim();
      const fnName = `pcBtnAction_${btnCounter}`;
      if (actionRaw) {
        const compiledAction = emitJavaScript(parseScriptAST(actionRaw))
          .replace(/\bconsole\.log\(/g, 'pcNotify(');
        customPlainJs.push(`function ${fnName}() {\n${compiledAction}\n}`);
      } else {
        customPlainJs.push(`function ${fnName}() {\n  pcNotify(${JSON.stringify(label + ' clicked!')});\n}`);
      }
      bodyBlocks.push(`    <div class="pc-actions">
      <button class="pc-btn" type="button" onclick="${fnName}()">${escapeHtml(label)}</button>
    </div>`);
      continue;
    }

    if (/^divider$/i.test(t)) {
      flushCards();
      bodyBlocks.push('    <hr class="pc-divider" />');
      continue;
    }

    m = t.match(/^footer\s*:\s*(.+)$/i);
    if (m) {
      flushCards();
      bodyBlocks.push(`    <footer class="pc-footer">${escapeHtml(m[1].trim())}</footer>`);
      continue;
    }

    // Raw HTML line or fallback paragraph
    flushCards();
    if (t.startsWith('<')) {
      bodyBlocks.push(`    ${raw}`);
    } else {
      bodyBlocks.push(`    <p class="pc-text">${escapeHtml(t)}</p>`);
    }
  }
  flushCards();

  const compiledScript = customPlainJs.length
    ? customPlainJs
        .map((chunk) => {
          // If chunk already starts with function pcBtnAction_ keep it, else transpile Hinglish/PlainCode
          if (chunk.startsWith('function pcBtnAction_')) return chunk;
          return emitJavaScript(parseScriptAST(chunk)).replace(/\bconsole\.log\(/g, 'pcNotify(');
        })
        .join('\n\n')
    : '';

  const isDark = theme === 'dark';
  const bg = isDark ? '#141517' : '#faf9f6';
  const surface = isDark ? '#1e2024' : '#ffffff';
  const text = isDark ? '#f3f4f6' : '#18181b';
  const muted = isDark ? '#a1a1aa' : '#52525b';
  const border = isDark ? '#2e3138' : '#e4e4e7';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      --bg: ${bg};
      --surface: ${surface};
      --text: ${text};
      --muted: ${muted};
      --border: ${border};
      --accent: ${accent};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Inter, system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      padding: 20px;
    }
    .pc-shell { max-width: 960px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
    .pc-nav { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding: 14px 18px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
    .pc-brand { font-weight: 700; font-size: 1.05rem; }
    .pc-links { display: flex; gap: 16px; flex-wrap: wrap; }
    .pc-links a { color: var(--muted); text-decoration: none; font-size: 0.92rem; }
    .pc-links a:hover { color: var(--accent); }
    .pc-hero { padding: 36px 24px; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; }
    .pc-hero h1 { font-size: clamp(1.6rem, 3.5vw, 2.4rem); line-height: 1.2; margin-bottom: 10px; }
    .pc-sub { color: var(--muted); font-size: 1rem; margin-bottom: 18px; max-width: 62ch; }
    .pc-heading { font-size: 1.75rem; font-weight: 700; }
    .pc-subheading { font-size: 1.25rem; font-weight: 600; }
    .pc-text { color: var(--muted); }
    .pc-badge { display: inline-block; align-self: flex-start; padding: 4px 10px; font-size: 0.8rem; font-weight: 600; border: 1px solid var(--accent); color: var(--accent); border-radius: 999px; }
    .pc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
    .pc-card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 18px; display: flex; flex-direction: column; gap: 8px; }
    .pc-tag { font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--accent); }
    .pc-card p { color: var(--muted); font-size: 0.92rem; }
    .pc-list { padding-left: 20px; display: flex; flex-direction: column; gap: 6px; color: var(--text); }
    .pc-field { display: flex; flex-direction: column; gap: 6px; max-width: 420px; }
    .pc-field label { font-size: 0.88rem; font-weight: 600; }
    .pc-field input { padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font-size: 0.95rem; }
    .pc-btn { display: inline-block; background: var(--accent); color: #ffffff; border: none; border-radius: 8px; padding: 10px 18px; font-weight: 600; font-size: 0.95rem; cursor: pointer; text-decoration: none; }
    .pc-btn:hover { opacity: 0.92; }
    .pc-divider { border: none; border-top: 1px solid var(--border); }
    .pc-footer { padding-top: 16px; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.85rem; }
    #pc-toast { position: fixed; right: 16px; bottom: 16px; background: #18181b; color: #ffffff; padding: 10px 14px; border-radius: 8px; border: 1px solid var(--accent); font-size: 0.88rem; display: none; z-index: 9999; }
${customCss.join('\n')}
  </style>
</head>
<body>
  <main class="pc-shell">
${bodyBlocks.join('\n')}
  </main>
  <div id="pc-toast" role="status"></div>
  <script>
    function pcNotify(msg) {
      var el = document.getElementById('pc-toast');
      if (el) {
        el.textContent = String(msg);
        el.style.display = 'block';
        clearTimeout(window.__pcToastTimer);
        window.__pcToastTimer = setTimeout(function() { el.style.display = 'none'; }, 3200);
      }
      console.log(msg);
    }
${compiledScript}
  </script>
</body>
</html>`;
}

/**
 * Main Transpiler Entry Point
 * @param {string} source - PlainCode / Hinglish / English source text
 * @param {'html'|'python'|'javascript'|'cpp'|'java'} targetLang
 * @returns {{ code: string, targetLang: string, ext: string, warnings: string[] }}
 */
export function transpileCode(source, targetLang = 'python') {
  const langKey = SUPPORTED_LANGUAGES[targetLang] ? targetLang : 'python';
  const meta = SUPPORTED_LANGUAGES[langKey];
  const warnings = [];
  let code = '';

  if (langKey === 'html') {
    code = transpileWebsiteDSL(source);
  } else {
    const ast = parseScriptAST(source);
    if (langKey === 'python') code = emitPython(ast);
    else if (langKey === 'javascript') code = emitJavaScript(ast);
    else if (langKey === 'cpp') code = emitCpp(ast);
    else if (langKey === 'java') code = emitJava(ast);
  }

  return {
    code,
    targetLang: langKey,
    ext: meta.ext,
    warnings
  };
}
