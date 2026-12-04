import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { transpileCode } from '../src/transpiler.js';
import { LANGUAGE_GUIDES, KEYWORD_REFERENCE } from '../src/guide.js';

function runJs(code) {
  const logs = [];
  vm.runInNewContext(code, { console: { log: (...a) => logs.push(a.join(' ')) } });
  return logs;
}

let pythonAvailable = true;
try {
  execFileSync('python3', ['--version']);
} catch (_) {
  pythonAvailable = false;
}
function runPy(code) {
  const dir = mkdtempSync(join(tmpdir(), 'pc-'));
  const file = join(dir, 'main.py');
  writeFileSync(file, code);
  return execFileSync('python3', [file], { encoding: 'utf8' }).trim().split('\n');
}

test('Website: free-form Hinglish builds real heading, button and blue background', () => {
  const res = transpileCode(`ek heading banao 'Namaste Ishant'\nek button banao 'Click karo'\nbackground neela karo`, 'html');
  assert.match(res.code, /<h1 class="pc-heading">Namaste Ishant<\/h1>/);
  assert.match(res.code, /<button class="pc-btn"[^>]*>Click karo<\/button>/);
  assert.match(res.code, /body \{ background: #2563eb;/);
  assert.doesNotMatch(res.code, /<p class="pc-text">ek heading/);
  assert.deepEqual(res.warnings, []);
});

test('Website: more natural phrases (paragraph, link, list, colours, title)', () => {
  const res = transpileCode(
    [
      "title rakho 'Meri Site'",
      "ek paragraph likho 'Swagat hai'",
      "ek link banao 'Google' 'https://google.com'",
      "ek list banao 'Chai, Samosa, Jalebi'",
      'text ka rang peela karo',
      'button ka rang laal karo',
      'dark theme karo'
    ].join('\n'),
    'html'
  );
  assert.match(res.code, /<title>Meri Site<\/title>/);
  assert.match(res.code, /<p class="pc-text">Swagat hai<\/p>/);
  assert.match(res.code, /<a class="pc-link" href="https:\/\/google.com"/);
  assert.match(res.code, /<li>Samosa<\/li>/);
  assert.match(res.code, /--accent: #dc2626/);
  assert.match(res.code, /color: #facc15/);
  assert.match(res.code, /--bg: #141517/);
  assert.deepEqual(res.warnings, []);
});

test('Website: unknown line gives a numbered warning', () => {
  const res = transpileCode(`heading: Hi\nkuch bhi random baat`, 'html');
  assert.equal(res.warnings.length, 1);
  assert.match(res.warnings[0], /^Line 2 samajh nahi aayi: "kuch bhi random baat"/);
  assert.match(res.warnings[0], /Try:/);
});

test('Python: natural Hinglish variables + "se bada hai to" is valid and runs', { skip: !pythonAvailable }, () => {
  const res = transpileCode(`x = 5 rakho\nagar x 3 se bada hai to print karo 'bada hai'`, 'python');
  assert.deepEqual(res.warnings, []);
  assert.deepEqual(runPy(res.code), ['bada hai']);
});

test('Python: documented brace style becomes colon + indentation (nested, else, loops, functions)', { skip: !pythonAvailable }, () => {
  const src = `banau x = 5
agar x bada 3 { dikhao "bada hai" }
agar x chhota 3 { dikhao "chhota" } warna { dikhao "warna chala" }
kaam add(a, b) { wapas a + b }
dikhao add(2, 3)
har n mein [1, 2, 3] { agar n barabar 2 { dikhao "two" } }
1 se 3 tak { dikhao i }`;
  const res = transpileCode(src, 'python');
  assert.deepEqual(res.warnings, []);
  assert.doesNotMatch(res.code, /[{}]/);
  assert.deepEqual(runPy(res.code), ['bada hai', 'warna chala', '5', 'two', '1', '2', '3']);
});

test('JavaScript: "print karo" and "1 se 3 tak loop chalao aur print karo" run', () => {
  const res = transpileCode(`print karo 'hello js'\n1 se 3 tak loop chalao aur print karo`, 'javascript');
  assert.deepEqual(res.warnings, []);
  assert.deepEqual(runJs(res.code), ['hello js', '1', '2', '3']);
});

test('JavaScript: natural Hinglish if/else, increment and suffix print', () => {
  const res = transpileCode(
    `x = 10 rakho\nagar x 5 se chhota hai to print karo 'chhota'\nwarna print karo 'bada'\nx badhao\nx print karo`,
    'javascript'
  );
  assert.deepEqual(res.warnings, []);
  assert.deepEqual(runJs(res.code), ['bada', '11']);
});

test('Unknown script lines are commented out and reported with line numbers', { skip: !pythonAvailable }, () => {
  const src = `dikhao "start"\nek line jo samajh nahi aayegi\ndikhao "end"`;
  const py = transpileCode(src, 'python');
  assert.equal(py.warnings.length, 1);
  assert.match(py.warnings[0], /^Line 2 samajh nahi aayi/);
  assert.deepEqual(runPy(py.code), ['start', 'end']);
  const js = transpileCode(src, 'javascript');
  assert.equal(js.warnings.length, 1);
  assert.deepEqual(runJs(js.code), ['start', 'end']);
});

test('C++ and Java: inline braces, natural if and counting loops', () => {
  const src = `banau x = 5\nagar x 3 se bada hai to dikhao "bada"\nagar x bada 9 { dikhao "no" } warna { dikhao "yes" }\n1 se 3 tak { dikhao i }`;
  const cpp = transpileCode(src, 'cpp');
  assert.deepEqual(cpp.warnings, []);
  assert.match(cpp.code, /if \(x > 3\) \{\n\s+cout << "bada" << endl;/);
  assert.match(cpp.code, /\} else \{\n\s+cout << "yes" << endl;/);
  assert.match(cpp.code, /for \(int i = 1; i <= 3; i\+\+\) \{/);
  const java = transpileCode(src, 'java');
  assert.deepEqual(java.warnings, []);
  assert.match(java.code, /System\.out\.println\("bada"\);/);
  assert.match(java.code, /for \(int i = 1; i <= 3; i\+\+\) \{/);
  for (const code of [cpp.code, java.code]) {
    const opens = (code.match(/\{/g) || []).length;
    const closes = (code.match(/\}/g) || []).length;
    assert.equal(opens, closes);
  }
});

test('Style Guide examples still work and give no warnings', { skip: !pythonAvailable }, () => {
  for (const [lang, g] of Object.entries(LANGUAGE_GUIDES)) {
    const res = transpileCode(g.sample, lang);
    assert.deepEqual(res.warnings, [], `${lang} sample produced warnings`);
  }
  assert.deepEqual(runJs(transpileCode(LANGUAGE_GUIDES.javascript.sample, 'javascript').code), [
    'Cart Total: 997',
    'Free Delivery Unlocked!'
  ]);
  assert.deepEqual(runPy(transpileCode(LANGUAGE_GUIDES.python.sample, 'python').code), [
    'Distinction! Marks: 86',
    'Square: 4',
    'Square: 16',
    'Square: 36',
    'Square: 64'
  ]);
  // Keyword reference one-liners (inline braces) compile cleanly for Python
  const fn = KEYWORD_REFERENCE.find((r) => r.plain.startsWith('kaam'));
  const py = transpileCode(`${fn.plain}\ndikhao add(2, 3)`, 'python');
  assert.deepEqual(runPy(py.code), ['5']);
});
