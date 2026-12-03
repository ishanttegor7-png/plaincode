import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { transpileCode } from '../src/transpiler.js';

test('Python transpiler handles Hinglish variables, conditionals, lists, and functions', () => {
  const src = `
// Greeting demo
banau naam = "Ishant"
banau score = 85
agar score bada 80 aur score chhota 101 {
  dikhao "Grade A", naam
} warna agar score barabar 80 {
  dikhao "Borderline"
} warna {
  dikhao "Try again"
}
list items = ["HTML", "Python"]
items mein jodo "JS"
har item mein items {
  dikhao item
}
kaam add(a, b) {
  wapas a + b
}
`;
  const res = transpileCode(src, 'python');
  assert.equal(res.ext, '.py');
  assert.match(res.code, /# Greeting demo/);
  assert.match(res.code, /naam = "Ishant"/);
  assert.match(res.code, /if score > 80 and score < 101:/);
  assert.match(res.code, /elif score == 80:/);
  assert.match(res.code, /else:/);
  assert.match(res.code, /items\.append\("JS"\)/);
  assert.match(res.code, /for item in items:/);
  assert.match(res.code, /def add\(a, b\):\n    return a \+ b/);
});

test('JavaScript transpiler generates valid executable ES6 code', () => {
  const src = `
banau total = 0
list nums = [10, 20, 30]
har n mein nums {
  total = total + n
}
kaam doubleIt(v) {
  wapas v * 2
}
banau ans = doubleIt(total)
dikhao "Answer:", ans
`;
  const res = transpileCode(src, 'javascript');
  assert.equal(res.ext, '.js');
  const logs = [];
  const context = {
    console: { log: (...args) => logs.push(args.join(' ')) }
  };
  vm.runInNewContext(res.code, context);
  assert.deepEqual(logs, ['Answer: 120']);
});

test('Hinglish keywords inside string literals are never altered', () => {
  const src = `dikhao "agar tum warna jabtak aur sach likho"`;
  const py = transpileCode(src, 'python');
  assert.equal(py.code, `print("agar tum warna jabtak aur sach likho")`);
  const js = transpileCode(src, 'javascript');
  assert.equal(js.code, `console.log("agar tum warna jabtak aur sach likho");`);
});

test('C++ transpiler infers types, includes headers, and hoists functions', () => {
  const src = `
kaam square(n) {
  wapas n * n
}
banau name = "Tech Ishant"
list nums = [1, 2, 3]
dikhao name, square(4)
`;
  const res = transpileCode(src, 'cpp');
  assert.equal(res.ext, '.cpp');
  assert.match(res.code, /#include <iostream>/);
  assert.match(res.code, /#include <string>/);
  assert.match(res.code, /#include <vector>/);
  assert.match(res.code, /auto square\(auto n\)/);
  assert.match(res.code, /string name = "Tech Ishant";/);
  assert.match(res.code, /vector<int> nums = \{1, 2, 3\};/);
  assert.match(res.code, /int main\(\)/);
});

test('Java transpiler generates Main class, static methods, and ArrayList', () => {
  const src = `
kaam greet(u) {
  wapas "Hi " + u
}
list tags = ["Web", "PWA"]
dikhao greet("Ishant")
`;
  const res = transpileCode(src, 'java');
  assert.equal(res.ext, '.java');
  assert.match(res.code, /import java\.util\.ArrayList;/);
  assert.match(res.code, /public class Main \{/);
  assert.match(res.code, /public static Object greet\(Object u\)/);
  assert.match(res.code, /public static void main\(String\[\] args\)/);
});

test('Website DSL builds valid responsive HTML with Hinglish script block', () => {
  const src = `
page title: Demo Site
theme: light
accent: #0f766e
nav: Brand | Home, About
hero: Welcome | Subtext here | Start
card: Fast | Loads under 2s | Speed
button: Say Hi -> dikhao "Namaste!"
script {
  banau x = 5
  agar x bada 2 {
    dikhao "Script OK"
  }
}
`;
  const res = transpileCode(src, 'html');
  assert.equal(res.ext, '.html');
  assert.match(res.code, /<title>Demo Site<\/title>/);
  assert.match(res.code, /<section class="pc-hero">/);
  assert.match(res.code, /<section class="pc-grid">/);
  assert.match(res.code, /function pcBtnAction_1\(\)/);
  assert.match(res.code, /if \(x > 2\)/);
  assert.match(res.code, /pcNotify\("Script OK"\)/);
});
