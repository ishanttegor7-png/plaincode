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

  // Input helper: puchho("msg") / ask("msg") / input("msg") — matched with strings masked
  expr = withStringsMasked(expr, (m) =>
    m.replace(/\b(?:puchho|ask)\s*\(([^)]*)\)/gi, (_, inner) => {
      const promptArg = inner.trim() || '""';
      if (targetLang === 'python') return `input(${promptArg})`;
      if (targetLang === 'javascript') return `prompt(${promptArg})`;
      return `/* input(${promptArg}) */ ""`;
    })
  );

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
    s = s.replace(/\bse\s+chota\b/gi, '<');
    s = s.replace(/\bbarabar\b/gi, '==');
    s = s.replace(/\bequals\b/gi, '==');
    s = s.replace(/\bbada\b/gi, '>');
    s = s.replace(/\bchhota\b/gi, '<');
    s = s.replace(/\bchota\b/gi, '<');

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

/* ==================== Natural Hinglish Preprocessor ==================== */

/** Replaces string literals with placeholder tokens, runs fn, then restores them. */
function withStringsMasked(text, fn) {
  const strings = [];
  let masked = '';
  let quote = null;
  let buf = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    if (quote) {
      buf += ch;
      if (ch === quote && prev !== '\\') {
        strings.push(buf);
        masked += `__PCSTR${strings.length - 1}__`;
        buf = '';
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      buf = ch;
      continue;
    }
    masked += ch;
  }
  if (quote) masked += buf; // unterminated string: leave as-is
  const out = fn(masked);
  return out.replace(/__PCSTR(\d+)__/g, (_, n) => strings[Number(n)]);
}

const SOV_GREATER = '(?:bada|badi|bade|zyada|jyada|adhik|greater)';
const SOV_LESS = '(?:chhota|chhoti|chota|choti|kam|less)';
const OPERAND = '([\\w.\\[\\]()]+(?:\\s*[-+*/%]\\s*[\\w.\\[\\]()]+)*)';

/**
 * Turns natural Hinglish comparisons into operator form:
 *   "x 3 se bada hai"           -> "x > 3"
 *   "x 3 se bada ya barabar hai" -> "x >= 3"
 *   "naam 'Ishant' ke barabar hai" -> "naam == 'Ishant'"
 *   "x even hai"                 -> "x % 2 == 0"
 * Existing documented forms ("x bada 3", "x barabar 3") are left unchanged.
 */
function normalizeCondition(raw) {
  let cond = String(raw || '').trim().replace(/^\((.*)\)$/, '$1').trim();
  return withStringsMasked(cond, (c) => {
    let s = c.trim();
    // trailing fillers: hai / ho / to / tab / tab tak / then
    for (let k = 0; k < 3; k++) {
      s = s.replace(/\s+(?:hai|hain|ho|h|to|tab\s+tak|tab|then)\s*$/i, '').trim();
    }
    s = s.replace(new RegExp(`${OPERAND}\\s+${OPERAND}\\s+se\\s+${SOV_GREATER}\\s+(?:ya|or)\\s+barabar(?:\\s+(?:hai|ho))?\\b`, 'gi'), '$1 >= $2');
    s = s.replace(new RegExp(`${OPERAND}\\s+${OPERAND}\\s+se\\s+${SOV_LESS}\\s+(?:ya|or)\\s+barabar(?:\\s+(?:hai|ho))?\\b`, 'gi'), '$1 <= $2');
    s = s.replace(new RegExp(`${OPERAND}\\s+${OPERAND}\\s+se\\s+${SOV_GREATER}(?:\\s+(?:hai|ho))?\\b`, 'gi'), '$1 > $2');
    s = s.replace(new RegExp(`${OPERAND}\\s+${OPERAND}\\s+se\\s+${SOV_LESS}(?:\\s+(?:hai|ho))?\\b`, 'gi'), '$1 < $2');
    s = s.replace(new RegExp(`${OPERAND}\\s+${OPERAND}\\s+(?:ke|ki|ka)\\s+barabar\\s+nahi(?:\\s+(?:hai|ho))?\\b`, 'gi'), '$1 != $2');
    s = s.replace(new RegExp(`${OPERAND}\\s+${OPERAND}\\s+(?:ke|ki|ka)\\s+barabar(?:\\s+(?:hai|ho))?\\b`, 'gi'), '$1 == $2');
    s = s.replace(/([a-zA-Z_]\w*)\s+(?:even|sam|jod)(?:\s+(?:hai|ho))?\b/gi, '$1 % 2 == 0');
    s = s.replace(/([a-zA-Z_]\w*)\s+(?:odd|visham|ganda)(?:\s+(?:hai|ho))?\b/gi, '$1 % 2 != 0');
    // "x bada 3 hai" -> drop inner "hai" before aur/ya
    s = s.replace(/\s+(?:hai|ho)\s+(?=(?:aur|ya|and|or)\b)/gi, ' ');
    return s.trim();
  });
}

/** Finds the first occurrence of a standalone word (outside quotes); returns {index, length} or null. */
function findWordOutside(text, wordRe) {
  let masked = '';
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    if (quote) {
      masked += ' ';
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      masked += ' ';
      continue;
    }
    masked += ch;
  }
  const re = new RegExp(`\\s+(?:${wordRe})\\s+`, 'i');
  const m = re.exec(masked);
  if (!m) return null;
  return { index: m.index, length: m[0].length };
}

const BLOCK_HEADER_RE = /^(?:agar|if|warna|else|elif|nahi\s+to|jabtak|jab\s+tak|while|har|for|repeat|duhrao|\d+\s+baar|kaam|function|define|def)\b/i;
const RANGE_RE = /^(?:har\s+|for\s+)?(?:([a-zA-Z_]\w*)\s*(?:=|ko|:)?\s+)?(-?[\w.]+)\s+se\s+(-?[\w.]+)\s+tak\b(.*)$/i;

function isRangeLine(text) {
  const t = text.trim();
  if (/^(?:dikhao|likho|batao|show|print|display|banau|rakho|create|set|let|var|list|wapas|return|agar|if|jabtak|jab|while|warna|else)\b/i.test(t)) return false;
  return withStringsMasked(t, (s) => (RANGE_RE.test(s) ? 'Y' : 'N')) === 'Y';
}

function isBlockHeader(text) {
  const t = text.trim();
  return BLOCK_HEADER_RE.test(t) || isRangeLine(t);
}

/**
 * Splits inline brace blocks onto separate lines so every target gets real blocks:
 *   agar x bada 3 { dikhao "hi" } warna { dikhao "no" }
 * becomes header / body / closing lines. Object/dict literal braces are left alone.
 */
function splitInlineBraces(text) {
  const pieces = [];
  const stack = [];
  let seg = '';
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    if (quote) {
      seg += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      seg += ch;
      continue;
    }
    if (ch === '{') {
      const head = seg.trim();
      const headNoClose = head.replace(/^\}\s*/, '');
      if (stack.every((k) => k === 'block') && head && isBlockHeader(headNoClose)) {
        pieces.push(`${head} {`);
        stack.push('block');
        seg = '';
        continue;
      }
      stack.push('lit');
      seg += ch;
      continue;
    }
    if (ch === '}') {
      const top = stack.length ? stack[stack.length - 1] : 'block';
      if (top === 'block') {
        if (seg.trim()) pieces.push(seg.trim().replace(/;$/, ''));
        stack.pop();
        // keep "} warna {" together on the next segment
        seg = '} ';
        continue;
      }
      stack.pop();
      seg += ch;
      continue;
    }
    if (ch === ';' && stack.every((k) => k === 'block') && stack.length > 0) {
      if (seg.trim()) pieces.push(seg.trim());
      seg = '';
      continue;
    }
    seg += ch;
  }
  if (seg.trim()) pieces.push(seg.trim());
  return pieces.length ? pieces : [text.trim()];
}

const PRINT_VERBS = '(?:print\\s+karo|print\\s+kar\\s+do|print\\s+kro|dikhao|dikha\\s+do|likho|likh\\s+do|batao|bata\\s+do|show\\s+karo|bolo)';

/**
 * Rewrites one natural Hinglish / English statement into canonical PlainCode.
 * Returns an array of canonical lines (a header may expand to header + body + "}").
 */
function rewriteNaturalLine(text, depth = 0) {
  let t = text.trim();
  if (!t || depth > 4) return [t];
  if (t === '}' || /^(?:\/\/|#)/.test(t)) return [t];

  // Leading "} " (from "} warna {" splitting) is kept and the rest rewritten
  if (/^\}\s+\S/.test(t)) {
    const rest = rewriteNaturalLine(t.replace(/^\}\s+/, ''), depth + 1);
    rest[0] = `} ${rest[0]}`;
    return rest;
  }

  let trail = '';
  if (/\s*\{$/.test(t) && !/=\s*\{$/.test(t)) {
    trail = ' {';
    t = t.replace(/\s*\{$/, '').trim();
  } else if (/:$/.test(t) && isBlockHeader(t)) {
    trail = ':';
    t = t.replace(/:$/, '').trim();
  }

  // filler at the start
  t = t.replace(/^(?:screen|terminal|console)\s+(?:par|pe|pr|mein|me)\s+/i, '');
  t = t.replace(/^(?:ab|phir|fir|then)\s+/i, '');

  let m;

  // Inline if / else-if: "agar COND to STMT"
  m = t.match(/^(agar|if|warna\s+agar|nahi\s+to\s+agar|else\s+if|elif)\s+(.+)$/i);
  if (m) {
    const kw = /^(?:agar|if)$/i.test(m[1]) ? 'agar' : 'warna agar';
    const rest = m[2];
    const sep = findWordOutside(` ${rest} `, 'to|tab|then|toh');
    if (sep) {
      const padded = ` ${rest} `;
      const cond = padded.slice(0, sep.index).trim();
      const body = padded.slice(sep.index + sep.length).trim();
      if (!body) return [`${kw} ${cond}${trail || ' {'}`];
      return [`${kw} ${cond} {`, ...rewriteNaturalLine(body, depth + 1), '}'];
    }
    // Python-style one-liner: "agar x bada 3: dikhao 'hi'"
    const colonParts = trail ? [] : splitTopLevel(rest, ':');
    if (colonParts.length >= 2 && colonParts[colonParts.length - 1]) {
      const cond = colonParts[0];
      const body = rest.slice(rest.indexOf(':', cond.length) + 1).trim();
      return [`${kw} ${cond} {`, ...rewriteNaturalLine(body, depth + 1), '}'];
    }
    return [`${kw} ${rest}${trail}`];
  }

  // Inline else: "warna STMT"
  m = t.match(/^(warna|else|nahi\s+to|varna)(?:\s+(.+))?$/i);
  if (m) {
    if (!m[2]) return [`warna${trail}`];
    return ['warna {', ...rewriteNaturalLine(m[2], depth + 1), '}'];
  }

  // Counting loop: "1 se 10 tak", "i ko 1 se 10 tak chalao", "har i 1 se 5 tak { ... }"
  m = isRangeLine(t) ? t.match(RANGE_RE) : null;
  if (m) {
    const item = m[1] && !/^(?:har|for|loop)$/i.test(m[1]) ? m[1] : 'i';
    let rest = (m[4] || '').trim();
    rest = rest.replace(/^(?:tak\s+)?(?:ek\s+)?(?:loop|ginti|counting)?\s*(?:chalao|chalaao|ghumao|karo|kro|lagao|repeat\s+karo|repeat)?\s*/i, '').trim();
    rest = rest.replace(/^(?:aur|and|,)\s*/i, '').trim();
    const header = `for ${item} from ${m[2]} to ${m[3]}`;
    if (!rest) return [`${header}${trail}`];
    if (new RegExp(`^${PRINT_VERBS}$`, 'i').test(rest) || /^print$/i.test(rest)) {
      return [`${header} {`, `dikhao ${item}`, '}'];
    }
    return [`${header} {`, ...rewriteNaturalLine(rest, depth + 1), '}'];
  }
  m = t.match(/^for\s+([a-zA-Z_]\w*)\s+(?:from\s+)?(\S+)\s+to\s+(\S+)(?:\s+(.+))?$/i);
  if (m && !/\s(?:in|mein)\s/i.test(t)) {
    const header = `for ${m[1]} from ${m[2]} to ${m[3]}`;
    if (!m[4]) return [`${header}${trail}`];
    return [`${header} {`, ...rewriteNaturalLine(m[4], depth + 1), '}'];
  }

  // Repeat with inline body: "5 baar dikhao 'hi'"
  m = t.match(/^(?:duhrao\s+)?(\d+)\s+baar(?:\s+(.+))?$/i);
  if (m) {
    let rest = (m[2] || '').replace(/^(?:loop\s+)?(?:chalao|ghumao|karo|duhrao|repeat\s+karo)\s*/i, '').replace(/^(?:aur|and)\s+/i, '').trim();
    if (!rest) return [`${m[1]} baar${trail}`];
    return [`${m[1]} baar {`, ...rewriteNaturalLine(rest, depth + 1), '}'];
  }
  m = t.match(/^repeat\s+(\d+)\s+times\s+(.+)$/i);
  if (m) return [`repeat ${m[1]} times {`, ...rewriteNaturalLine(m[2], depth + 1), '}'];

  if (trail) return [`${t}${trail}`];

  // Print: "print karo 'x'", "dikhao karo x", "'x' print karo", "x dikhao"
  m = t.match(/^(?:print|dikhao|likho|batao|show|display)\s+(?:karo|kro|kar\s+do|do)\s+(.+)$/i);
  if (m) return [`dikhao ${m[1]}`];
  m = t.match(new RegExp(`^(.+?)\\s+(?:ko\\s+)?${PRINT_VERBS}$`, 'i'));
  if (m && !/^(?:dikhao|likho|batao|show|print|display)\b/i.test(t)) return [`dikhao ${m[1]}`];
  m = t.match(/^(?:print|show|display|say)\s+(?:out\s+)?(.+)$/i);
  if (m && !/^\(/.test(m[1]) && !/=/.test(m[1].replace(/==|!=|<=|>=/g, ''))) return [`dikhao ${m[1]}`];

  // Variables: "x = 5 rakho", "x ko 5 rakho", "set x to 5", "let x be 5"
  m = t.match(/^([a-zA-Z_]\w*)\s*=\s*(.+?)\s+(?:rakho|rakh\s+do|banao|banau|set\s+karo|karo|kar\s+do|kro)$/i);
  if (m) return [`banau ${m[1]} = ${m[2]}`];
  m = t.match(/^([a-zA-Z_]\w*)\s+(?:ko|ki\s+value|ka\s+value|mein|me)\s+(.+?)\s+(?:rakho|rakh\s+do|set\s+karo|daalo|daal\s+do|kar\s+do|karo|banao)$/i);
  if (m) return [`banau ${m[1]} = ${m[2]}`];
  m = t.match(/^(?:ek\s+)?(?:variable\s+)?([a-zA-Z_]\w*)\s+(?:banao|banau)\s+(?:jiski\s+value\s+)?(.+?)(?:\s+(?:ho|hai|rakho))?$/i);
  if (m && /^(?:-?\d|["'`\[]|sach|jhooth|true|false)/i.test(m[2])) return [`banau ${m[1]} = ${m[2]}`];
  m = t.match(/^set\s+([a-zA-Z_]\w*)\s+to\s+(.+)$/i);
  if (m) return [`banau ${m[1]} = ${m[2]}`];
  m = t.match(/^let\s+([a-zA-Z_]\w*)\s+be\s+(.+)$/i);
  if (m) return [`banau ${m[1]} = ${m[2]}`];

  // Increment / decrement: "x badhao", "x ko 2 se badhao", "x ghatao"
  m = t.match(/^([a-zA-Z_]\w*)\s+(?:ko\s+)?(?:(.+?)\s+se\s+)?(?:badhao|badha\s+do|increase\s+karo)$/i);
  if (m) return [`${m[1]} += ${m[2] || 1}`];
  m = t.match(/^([a-zA-Z_]\w*)\s+(?:ko\s+)?(?:(.+?)\s+se\s+)?(?:ghatao|ghata\s+do|kam\s+karo|decrease\s+karo)$/i);
  if (m) return [`${m[1]} -= ${m[2] || 1}`];
  m = t.match(/^(?:increase|increment)\s+([a-zA-Z_]\w*)(?:\s+by\s+(.+))?$/i);
  if (m) return [`${m[1]} += ${m[2] || 1}`];
  m = t.match(/^(?:decrease|decrement)\s+([a-zA-Z_]\w*)(?:\s+by\s+(.+))?$/i);
  if (m) return [`${m[1]} -= ${m[2] || 1}`];

  // Return: "x wapas karo" / "wapas bhejo x"
  m = t.match(/^(?:wapas\s+(?:karo|bhejo|do))\s+(.+)$/i);
  if (m) return [`wapas ${m[1]}`];
  m = t.match(/^(.+?)\s+wapas\s+(?:karo|bhejo|do)$/i);
  if (m) return [`wapas ${m[1]}`];

  return [t];
}

/**
 * Turns raw source into canonical line entries {text, line, src} that the parser understands.
 * Indentation is preserved so colon/indent blocks keep working.
 */
function preprocessScriptSource(source) {
  const rawLines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  rawLines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const indent = rawLine.search(/\S|$/);
    if (!trimmed) return;
    if (/^(?:\/\/|#)/.test(trimmed) || /^(?:note|comment)\s*:/i.test(trimmed)) {
      out.push({ text: rawLine, line: idx + 1, src: trimmed });
      return;
    }
    const pieces = trimmed.includes('{') || trimmed.includes('}') ? splitInlineBraces(trimmed) : [trimmed];
    let extra = 0;
    for (const piece of pieces) {
      for (const canon of rewriteNaturalLine(piece)) {
        if (!canon) continue;
        if (/^\}/.test(canon)) extra = Math.max(0, extra - 1);
        out.push({ text: ' '.repeat(indent + extra * 2) + canon, line: idx + 1, src: trimmed });
        if (/\{$/.test(canon) && !/=\s*\{$/.test(canon)) extra++;
      }
    }
  });
  return out;
}

/* ==================== Unknown-line detection ==================== */

const CODE_KEYWORDS = new Set(
  'import from as new const let var int float double char bool boolean auto string void return del global nonlocal pass raise assert yield await async lambda not in is and or if else elif for while typeof instanceof delete throw throws try catch except finally class public private protected static final std unsigned signed long short with def function of case default goto struct enum extern using namespace print println printf echo true false null none nullptr undefined this self super extends implements interface package break continue do switch'.split(' ')
);

/** True when an expression still contains plain words side by side (e.g. "5 rakho", "karo 'hi'"). */
function looksLikeNaturalText(expr) {
  let masked = '';
  withStringsMasked(String(expr || ''), (s) => {
    masked = s.replace(/__PCSTR\d+__/g, '__PCSTR__');
    return s;
  });
  const tokenRe = /[A-Za-z_]\w*|\d+(?:\.\d+)?|\S/g;
  const tokens = [];
  let m;
  while ((m = tokenRe.exec(masked))) tokens.push({ v: m[0], start: m.index, end: m.index + m[0].length });
  const isWord = (v) => /^[A-Za-z_]\w*$|^\d/.test(v);
  for (let i = 1; i < tokens.length; i++) {
    const a = tokens[i - 1];
    const b = tokens[i];
    if (!isWord(a.v) || !isWord(b.v)) continue;
    if (!/^\s+$/.test(masked.slice(a.end, b.start))) continue;
    // "obj.method word" – previous char is "." means member access then word: still natural text
    if (CODE_KEYWORDS.has(a.v.toLowerCase()) || CODE_KEYWORDS.has(b.v.toLowerCase())) continue;
    return true;
  }
  return false;
}

const SCRIPT_HINT = 'dikhao "text" | banau x = 5 | agar x bada 3 { dikhao "hi" } | 1 se 10 tak { dikhao i }';

/** Walks the AST, turns unknown lines into comments and returns warnings with line numbers. */
function validateScriptAST(ast, targetLang) {
  const warnings = [];
  const seen = new Set();
  const warn = (n, what) => {
    const key = `${n.line}`;
    if (seen.has(key)) return;
    seen.add(key);
    warnings.push(`Line ${n.line} samajh nahi aayi: "${n.src || what}"${what && n.src && what !== n.src ? ` (${what})` : ''} — Try: ${SCRIPT_HINT}`);
  };
  const check = (n, expr) => {
    if (expr && looksLikeNaturalText(normalizeExpression(expr, targetLang))) warn(n, expr);
  };
  const walk = (nodes) => {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      switch (n.type) {
        case 'raw':
          if (looksLikeNaturalText(normalizeExpression(n.raw, targetLang))) {
            warn(n, n.raw);
            nodes[i] = { type: 'comment', text: `PlainCode: line ${n.line} samajh nahi aayi -> ${n.raw}`, line: n.line };
          }
          break;
        case 'varDecl':
        case 'listDecl':
        case 'assign':
        case 'append':
        case 'return':
          check(n, n.value);
          break;
        case 'print':
          n.args.forEach((a) => check(n, a));
          break;
        case 'if':
        case 'elif':
        case 'while':
          check(n, n.condition);
          break;
        case 'foreach':
          check(n, n.iterable);
          break;
        case 'range':
          check(n, n.start);
          check(n, n.end);
          break;
        default:
          break;
      }
      if (n.body) walk(n.body);
    }
  };
  walk(ast.body);
  return warnings;
}

/** Index of the ")" matching the "(" at position `open` (quote-aware), or -1. */
function closingParenIndex(str, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      if (ch === quote && str[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Parses PlainCode script lines into a structured AST of statements and blocks.
 * Supports both `{ ... }` braces and indentation/colon blocks.
 */
function parseScriptAST(source) {
  const entries = preprocessScriptSource(source);
  const lines = entries.map((e) => e.text);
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
      currentBlock().push({ type: 'comment', text, line: entries[i].line, src: entries[i].src });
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
        line: entries[i].line, src: entries[i].src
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
      const node = { type: 'elif', condition: normalizeCondition(m[1]), body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 3. Else: warna / nahi to / else
    if (/^(?:warna|nahi\s+to|else)$/i.test(cleanHeader)) {
      const node = { type: 'else', body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 4. If: agar / if
    m = cleanHeader.match(/^(?:agar|if)\s+(.+)$/i);
    if (m) {
      const node = { type: 'if', condition: normalizeCondition(m[1]), body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 5. While: jabtak / while
    m = cleanHeader.match(/^(?:jabtak|jab\s+tak|while)\s+(.+)$/i);
    if (m) {
      const node = { type: 'while', condition: normalizeCondition(m[1]), body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 6. Repeat N times: repeat 5 times / 5 baar / duhrao 5 baar
    m = cleanHeader.match(/^(?:repeat\s+(\d+)\s+times|(?:duhrao\s+)?(\d+)\s+baar)$/i);
    if (m) {
      const count = m[1] || m[2];
      const node = { type: 'repeat', count, body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 6b. Counting loop: for i from 1 to 10 (also produced from "1 se 10 tak")
    m = cleanHeader.match(/^for\s+([a-zA-Z_]\w*)\s+from\s+(.+?)\s+to\s+(.+)$/i);
    if (m) {
      const node = { type: 'range', item: m[1], start: m[2].trim(), end: m[3].trim(), body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 7. For-each: har x mein list / for each x in list / for x in list
    m = cleanHeader.match(/^(?:har|for\s+each|for)\s+([a-zA-Z_]\w*)\s+(?:mein|in)\s+(.+)$/i);
    if (m) {
      const node = { type: 'foreach', item: m[1], iterable: m[2].trim(), body: [], line: entries[i].line, src: entries[i].src };
      currentBlock().push(node);
      stack.push({ node, indent, brace: opensBrace });
      continue;
    }

    // 8. Return: wapas / return
    m = working.match(/^(?:wapas|return)(?:\s+(.*))?$/i);
    if (m) {
      currentBlock().push({ type: 'return', value: (m[1] || '').replace(/;$/, '').trim(), line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 9. Break / Continue
    if (/^(?:roko|break);?$/i.test(working)) {
      currentBlock().push({ type: 'break', line: entries[i].line, src: entries[i].src });
      continue;
    }
    if (/^(?:aage\s+badho|continue);?$/i.test(working)) {
      currentBlock().push({ type: 'continue', line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 10. Output: dikhao / likho / batao / show / print / display
    m = working.match(/^(?:dikhao|likho|batao|show|print|display)(?=\s|\(|$)\s*(.*?);?$/i);
    if (m && !/^\s*(?:\+|-|\*|\/)?=(?!=)/.test(m[1])) {
      // Handle `dikhao("hi")` vs `dikhao "hi", x` vs `dikhao add(2, 3)`
      let argStr = m[1].trim();
      if (argStr.startsWith('(') && closingParenIndex(argStr, 0) === argStr.length - 1) {
        argStr = argStr.slice(1, -1).trim();
      }
      currentBlock().push({ type: 'print', args: splitTopLevel(argStr), line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 11. List append: items mein jodo val / add val to items
    m = working.match(/^([a-zA-Z_]\w*)\s+mein\s+jodo\s+(.+?);?$/i);
    if (m) {
      currentBlock().push({ type: 'append', listName: m[1], value: m[2].trim(), line: entries[i].line, src: entries[i].src });
      continue;
    }
    m = working.match(/^add\s+(.+?)\s+to\s+([a-zA-Z_]\w*);?$/i);
    if (m) {
      currentBlock().push({ type: 'append', listName: m[2], value: m[1].trim(), line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 12. List declaration: list items = [1, 2, 3]
    m = working.match(/^list\s+([a-zA-Z_]\w*)\s*=\s*(.+?);?$/i);
    if (m) {
      currentBlock().push({ type: 'listDecl', name: m[1], value: m[2].trim(), line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 13. Variable declaration: banau / rakho / create / set / let / var
    m = working.match(/^(?:banau|rakho|create|set|let|var)\s+([a-zA-Z_]\w*)\s*=\s*(.+?);?$/i);
    if (m) {
      currentBlock().push({ type: 'varDecl', name: m[1], value: m[2].trim(), line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 14. Reassignment or compound assignment: x = x + 1, x += 1
    m = working.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=|=)\s*(.+?);?$/);
    if (m) {
      currentBlock().push({ type: 'assign', name: m[1], op: m[2], value: m[3].trim(), line: entries[i].line, src: entries[i].src });
      continue;
    }

    // 15. Function call: call foo(a, b) or foo(a, b)
    m = working.match(/^(?:call\s+)?([a-zA-Z_]\w*\s*\(.*\));?$/i);
    if (m) {
      currentBlock().push({ type: 'expr', raw: m[1], line: entries[i].line, src: entries[i].src });
      continue;
    }

    // Fallback raw statement
    currentBlock().push({ type: 'raw', raw: working, line: entries[i].line, src: entries[i].src });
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
        case 'range':
          lines.push(`${pad}for ${n.item} in range(${normalizeExpression(n.start, 'python')}, ${normalizeExpression(n.end, 'python')} + 1):`);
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
        case 'range':
          lines.push(`${pad}for (let ${n.item} = ${normalizeExpression(n.start, 'javascript')}; ${n.item} <= ${normalizeExpression(n.end, 'javascript')}; ${n.item}++) {`);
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
        case 'range':
          out.push(`${pad}for (int ${n.item} = ${normalizeExpression(n.start, 'cpp')}; ${n.item} <= ${normalizeExpression(n.end, 'cpp')}; ${n.item}++) {`);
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
        case 'range':
          out.push(`${pad}for (int ${n.item} = ${normalizeExpression(n.start, 'java')}; ${n.item} <= ${normalizeExpression(n.end, 'java')}; ${n.item}++) {`);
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


/* ==================== Natural Hinglish for Website mode ==================== */

const COLOR_WORDS = {
  neela: '#2563eb', nila: '#2563eb', neeli: '#2563eb', nili: '#2563eb', blue: '#2563eb',
  laal: '#dc2626', lal: '#dc2626', red: '#dc2626',
  hara: '#16a34a', hari: '#16a34a', green: '#16a34a',
  peela: '#facc15', pila: '#facc15', peeli: '#facc15', pili: '#facc15', yellow: '#facc15',
  kala: '#111111', kaala: '#111111', kali: '#111111', kaali: '#111111', black: '#111111',
  safed: '#ffffff', safaid: '#ffffff', white: '#ffffff',
  narangi: '#f97316', santri: '#f97316', orange: '#f97316',
  gulabi: '#ec4899', pink: '#ec4899',
  baingani: '#7c3aed', jamuni: '#7c3aed', purple: '#7c3aed',
  bhura: '#92400e', brown: '#92400e',
  sleti: '#6b7280', grey: '#6b7280', gray: '#6b7280',
  aasmani: '#38bdf8', asmani: '#38bdf8', skyblue: '#38bdf8',
  sunehra: '#d4a017', golden: '#d4a017', gold: '#d4a017'
};
const DARK_COLORS = new Set(['#2563eb', '#dc2626', '#16a34a', '#111111', '#7c3aed', '#92400e', '#6b7280', '#ec4899', '#f97316']);

function findColor(text) {
  const hex = text.match(/#[0-9a-fA-F]{3,8}\b/);
  if (hex) return hex[0];
  const words = text.toLowerCase().replace(/["'`]/g, ' ').split(/[^a-z]+/);
  for (const w of words) if (COLOR_WORDS[w]) return COLOR_WORDS[w];
  return null;
}

function quotedParts(text) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|`([^`]*)`/g;
  let m;
  while ((m = re.exec(text))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

const WEB_VERB_RE = /\b(?:banao|banaao|bana\s+do|banado|likho|likh\s+do|dikhao|dikha\s+do|lagao|laga\s+do|daalo|daal\s+do|dalo|jodo|jod\s+do|rakho|karo|kar\s+do|add|create|make|show|put|insert|display)\b/i;
const WEB_FILLER_RE = /\b(?:ek|a|an|the|naya|nayi|bada|badi|chhota|chhoti|wala|wali|jisme|jis\s+par|par|pe|mein|me|ka|ki|ke|likha\s+ho|likha|hai|ho|with|text|saying|that\s+says|called|named|please|plz)\b/gi;

function leftoverText(text, elementRe) {
  return text
    .replace(elementRe, ' ')
    .replace(WEB_VERB_RE, ' ')
    .replace(new RegExp(WEB_VERB_RE.source, 'gi'), ' ')
    .replace(WEB_FILLER_RE, ' ')
    .replace(/[:\-–]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Understands natural lines such as:
 *   ek heading banao 'Namaste'   | ek button banao 'Click karo' | background neela karo
 *   text ka rang safed karo      | ek paragraph likho '...'     | ek link banao 'Google' 'https://google.com'
 *   ek image lagao 'https://...' | ek list banao 'Chai, Samosa' | dark theme karo | title rakho 'My Site'
 * Returns an action object or null.
 */
function parseNaturalWebLine(t) {
  const lower = t.toLowerCase();
  const q = quotedParts(t);
  const hasVerb = WEB_VERB_RE.test(t);
  const color = findColor(t.replace(/"[^"]*"|'[^']*'/g, ' '));

  // Theme
  if (/\b(?:dark|andhera)\s+(?:theme|mode)\b/i.test(t) && !q.length) return { kind: 'theme', value: 'dark' };
  if (/\b(?:light|ujala)\s+(?:theme|mode)\b/i.test(t) && !q.length) return { kind: 'theme', value: 'light' };

  // Background colour
  if (/\b(?:background|bg|backgroud|pichhe|peeche|piche)\b/i.test(t) && color) return { kind: 'bg', value: color };
  // Text colour
  if (/\b(?:text|font|likhai|akshar|letters?)\b.*\b(?:rang|color|colour)\b|\b(?:rang|color|colour)\b.*\b(?:text|font|likhai|akshar)\b/i.test(t) && color) {
    return { kind: 'textColor', value: color };
  }
  // Button / accent colour
  if (/\b(?:button|buttons|batan|accent)\b/i.test(t) && /\b(?:rang|color|colour)\b/i.test(t) && color && !q.length) {
    return { kind: 'accent', value: color };
  }
  // Heading colour: "heading laal karo"
  if (/\b(?:heading|headline)\b/i.test(t) && color && !q.length && /\b(?:karo|kar\s+do|rang|color|colour|banao)\b/i.test(t)) {
    return { kind: 'headingColor', value: color };
  }

  if (!hasVerb && !q.length) return null;

  const pick = (re) => (q.length ? q[0] : leftoverText(t, re));

  let re = /\b(?:page\s+title|site\s+ka\s+naam|website\s+ka\s+naam|title)\b/i;
  if (re.test(t) && !/\b(?:heading|headline)\b/i.test(t)) {
    const v = pick(re);
    if (v) return { kind: 'title', value: v };
  }
  re = /\b(?:subheading|sub\s+heading|chhoti\s+heading|choti\s+heading|subtitle)\b/i;
  if (re.test(t)) { const v = pick(re); if (v) return { kind: 'h2', value: v }; }
  re = /\b(?:heading|headline|shirshak|sirshak|title)\b/i;
  if (re.test(t)) { const v = pick(re); if (v) return { kind: 'h1', value: v }; }
  re = /\b(?:button|btn|batan)\b/i;
  if (re.test(t)) {
    const label = q[0] || leftoverText(t, re);
    const msg = q[1] || '';
    if (label) return { kind: 'button', value: label, message: msg };
  }
  re = /\b(?:link|url)\b/i;
  if (re.test(t)) {
    const url = (t.match(/https?:\/\/[^\s"'`]+/) || [])[0] || q.find((x) => /^(?:https?:|www\.|#|\/)/i.test(x)) || '#';
    const label = q.find((x) => x !== url) || url;
    return { kind: 'link', value: label, href: url.startsWith('www.') ? `https://${url}` : url };
  }
  re = /\b(?:image|img|photo|picture|tasveer|tasvir|foto)\b/i;
  if (re.test(t)) {
    const url = (t.match(/https?:\/\/[^\s"'`]+/) || [])[0] || q.find((x) => /^(?:https?:|data:|\.?\/)/i.test(x)) || '';
    const alt = q.find((x) => x !== url) || leftoverText(t.replace(url, ' '), re) || 'Image';
    return { kind: 'image', value: url, alt };
  }
  re = /\b(?:list|suchi|soochi|items)\b/i;
  if (re.test(t)) {
    const items = q.length > 1 ? q : splitTopLevel(q[0] || leftoverText(t, re));
    if (items.length) return { kind: 'list', items };
  }
  re = /\b(?:divider|line\s+kheecho|line\s+khicho|separator)\b/i;
  if (re.test(t)) return { kind: 'divider' };
  re = /\b(?:footer|neeche\s+wala\s+hissa)\b/i;
  if (re.test(t)) { const v = pick(re); if (v) return { kind: 'footer', value: v }; }
  re = /\b(?:paragraph|para|text|line|lekh|vakya|message)\b/i;
  if (re.test(t)) { const v = pick(re); if (v) return { kind: 'p', value: v }; }
  re = /\b(?:input|textbox|text\s+box|field)\b/i;
  if (re.test(t)) { const v = pick(re); if (v) return { kind: 'input', value: v }; }
  return null;
}

const WEB_HINT = "heading: Text | ek heading banao 'Text' | ek button banao 'Label' | background neela karo | text: Text";

/**
 * Transpiles PlainCode Website DSL into clean responsive HTML/CSS/JS.
 * Also supports raw HTML passthrough if user writes full HTML directly.
 */
function transpileWebsiteDSL(source) {
  const trimmedSource = String(source || '').trim();
  if (/^<!doctype\s+html/i.test(trimmedSource) || /^<html[\s>]/i.test(trimmedSource)) {
    return { html: trimmedSource, warnings: [] };
  }
  const warnings = [];
  let bodyBg = '';
  let bodyColor = '';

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

    // Natural Hinglish / English lines ("ek heading banao 'Namaste'", "background neela karo")
    const nat = t.startsWith('<') ? null : parseNaturalWebLine(t);
    if (nat) {
      if (nat.kind === 'theme') { theme = nat.value; continue; }
      if (nat.kind === 'bg') {
        bodyBg = nat.value;
        if (!bodyColor) bodyColor = DARK_COLORS.has(nat.value) ? '#ffffff' : '#18181b';
        continue;
      }
      if (nat.kind === 'textColor') { bodyColor = nat.value; continue; }
      if (nat.kind === 'accent') { accent = nat.value; continue; }
      if (nat.kind === 'headingColor') { customCss.push(`    h1, h2, .pc-heading, .pc-subheading { color: ${nat.value}; }`); continue; }
      if (nat.kind === 'title') { title = nat.value; continue; }
      flushCards();
      if (nat.kind === 'h1') bodyBlocks.push(`    <h1 class="pc-heading">${escapeHtml(nat.value)}</h1>`);
      else if (nat.kind === 'h2') bodyBlocks.push(`    <h2 class="pc-subheading">${escapeHtml(nat.value)}</h2>`);
      else if (nat.kind === 'p') bodyBlocks.push(`    <p class="pc-text">${escapeHtml(nat.value)}</p>`);
      else if (nat.kind === 'footer') bodyBlocks.push(`    <footer class="pc-footer">${escapeHtml(nat.value)}</footer>`);
      else if (nat.kind === 'divider') bodyBlocks.push('    <hr class="pc-divider" />');
      else if (nat.kind === 'list') bodyBlocks.push(`    <ul class="pc-list">\n${nat.items.map((it) => `      <li>${escapeHtml(it)}</li>`).join('\n')}\n    </ul>`);
      else if (nat.kind === 'link') bodyBlocks.push(`    <p><a class="pc-link" href="${escapeHtml(nat.href)}" target="_blank" rel="noopener">${escapeHtml(nat.value)}</a></p>`);
      else if (nat.kind === 'image') {
        bodyBlocks.push(nat.value
          ? `    <img class="pc-img" src="${escapeHtml(nat.value)}" alt="${escapeHtml(nat.alt)}" />`
          : `    <div class="pc-img pc-img-ph" role="img" aria-label="${escapeHtml(nat.alt)}">🖼 ${escapeHtml(nat.alt)}</div>`);
        if (!nat.value) warnings.push(`Line ${i + 1}: image ka URL nahi mila, placeholder dikhaya — Try: ek image lagao 'https://example.com/photo.jpg'`);
      } else if (nat.kind === 'input') {
        const fid = `field_${i}`;
        bodyBlocks.push(`    <div class="pc-field">\n      <label for="${fid}">${escapeHtml(nat.value)}</label>\n      <input id="${fid}" type="text" placeholder="${escapeHtml(nat.value)}" />\n    </div>`);
      } else if (nat.kind === 'button') {
        btnCounter++;
        const fnName = `pcBtnAction_${btnCounter}`;
        customPlainJs.push(`function ${fnName}() {\n  pcNotify(${JSON.stringify(nat.message || nat.value + ' clicked!')});\n}`);
        bodyBlocks.push(`    <div class="pc-actions">\n      <button class="pc-btn" type="button" onclick="${fnName}()">${escapeHtml(nat.value)}</button>\n    </div>`);
      }
      continue;
    }

    // Raw HTML line or fallback paragraph
    flushCards();
    if (t.startsWith('<')) {
      bodyBlocks.push(`    ${raw}`);
    } else {
      bodyBlocks.push(`    <p class="pc-text">${escapeHtml(t)}</p>`);
      warnings.push(`Line ${i + 1} samajh nahi aayi: "${t}" (text ki tarah dikhaya) — Try: ${WEB_HINT}`);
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

  const html = `<!DOCTYPE html>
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
    .pc-link { color: var(--accent); font-weight: 600; }
    .pc-img { max-width: 100%; border-radius: 10px; border: 1px solid var(--border); }
    .pc-img-ph { display: flex; align-items: center; justify-content: center; min-height: 160px; background: var(--surface); color: var(--muted); }
${bodyBg || bodyColor ? `    body { ${bodyBg ? `background: ${bodyBg};` : ''} ${bodyColor ? `color: ${bodyColor};` : ''} }\n${bodyColor ? `    .pc-text, .pc-sub, .pc-footer { color: ${bodyColor}; opacity: 0.88; }\n` : ''}` : ''}${customCss.join('\n')}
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
  return { html, warnings };
}

/**
 * Main Transpiler Entry Point
 * @param {string} source - PlainCode / Hinglish / English source text
 * @param {'html'|'python'|'javascript'|'cpp'|'java'} targetLang
 * @returns {{ code: string, targetLang: string, ext: string, warnings: string[], unknownLines: {line: number, text: string}[] }}
 */
export function transpileCode(source, targetLang = 'python') {
  const langKey = SUPPORTED_LANGUAGES[targetLang] ? targetLang : 'python';
  const meta = SUPPORTED_LANGUAGES[langKey];
  const warnings = [];
  let code = '';

  if (langKey === 'html') {
    const site = transpileWebsiteDSL(source);
    code = site.html;
    warnings.push(...site.warnings);
  } else {
    const ast = parseScriptAST(source);
    warnings.push(...validateScriptAST(ast, langKey));
    if (langKey === 'python') code = emitPython(ast);
    else if (langKey === 'javascript') code = emitJavaScript(ast);
    else if (langKey === 'cpp') code = emitCpp(ast);
    else if (langKey === 'java') code = emitJava(ast);
  }

  const unknownLines = warnings
    .map((w) => w.match(/^Line (\d+)/))
    .filter(Boolean)
    .map((m) => ({ line: Number(m[1]), text: String(source || '').split('\n')[Number(m[1]) - 1].trim() }));

  return {
    code,
    targetLang: langKey,
    ext: meta.ext,
    warnings,
    unknownLines
  };
}
