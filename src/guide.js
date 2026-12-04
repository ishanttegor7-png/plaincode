/**
 * PlainCode Interactive Language Style Guide & PDF Generator
 * Covers Python, JavaScript, HTML/CSS/JS, C++, Java + Hinglish/English rules + 5 Common Mistakes.
 */

export const KEYWORD_REFERENCE = [
  { plain: 'banau x = 10 / create x = 10', meaning: 'Variable declaration', py: 'x = 10', js: 'let x = 10;', cpp: 'int x = 10;' },
  { plain: 'list items = ["A", "B"]', meaning: 'List / Array', py: 'items = ["A", "B"]', js: 'let items = ["A", "B"];', cpp: 'vector<string> items = {"A", "B"};' },
  { plain: 'dikhao "Hello", x / show x', meaning: 'Print / Output', py: 'print("Hello", x)', js: 'console.log("Hello", x);', cpp: 'cout << "Hello" << " " << x << endl;' },
  { plain: 'agar x bada 5 { ... }', meaning: 'If condition (>, <, ==)', py: 'if x > 5:', js: 'if (x > 5) {', cpp: 'if (x > 5) {' },
  { plain: 'warna agar x barabar 5 { ... }', meaning: 'Else If condition', py: 'elif x == 5:', js: '} else if (x == 5) {', cpp: '} else if (x == 5) {' },
  { plain: 'warna { ... } / else { ... }', meaning: 'Else fallback', py: 'else:', js: '} else {', cpp: '} else {' },
  { plain: 'jabtak x chhota 10 { ... }', meaning: 'While loop', py: 'while x < 10:', js: 'while (x < 10) {', cpp: 'while (x < 10) {' },
  { plain: 'har item mein items { ... }', meaning: 'For-each loop', py: 'for item in items:', js: 'for (const item of items) {', cpp: 'for (const auto& item : items) {' },
  { plain: 'kaam add(a, b) { wapas a + b }', meaning: 'Function + Return', py: 'def add(a, b): return a + b', js: 'function add(a, b) { return a + b; }', cpp: 'auto add(auto a, auto b) { return a + b; }' },
  { plain: 'aur / ya / nahi / sach / jhooth', meaning: 'Boolean operators & values', py: 'and / or / not / True / False', js: '&& / || / ! / true / false', cpp: '&& / || / ! / true / false' },
  { plain: 'x = 5 rakho / x ko 5 rakho', meaning: 'Natural Hinglish variable', py: 'x = 5', js: 'let x = 5;', cpp: 'int x = 5;' },
  { plain: "print karo 'hi' / 'hi' dikhao / x print karo", meaning: 'Natural Hinglish print', py: "print('hi')", js: "console.log('hi');", cpp: "cout << 'hi' << endl;" },
  { plain: "agar x 3 se bada hai to dikhao 'bada'", meaning: 'One-line if (se bada / se chhota / ke barabar)', py: 'if x > 3: print(...)', js: 'if (x > 3) { ... }', cpp: 'if (x > 3) { ... }' },
  { plain: "warna dikhao 'chhota'", meaning: 'One-line else', py: 'else: print(...)', js: 'else { ... }', cpp: 'else { ... }' },
  { plain: '1 se 10 tak { dikhao i } / 1 se 5 tak loop chalao aur print karo', meaning: 'Counting loop (i = 1..10)', py: 'for i in range(1, 10 + 1):', js: 'for (let i = 1; i <= 10; i++) {', cpp: 'for (int i = 1; i <= 10; i++) {' },
  { plain: 'x badhao / x ko 2 se badhao / x ghatao', meaning: 'Increase / decrease', py: 'x += 1 / x += 2 / x -= 1', js: 'x += 1; / x += 2; / x -= 1;', cpp: 'x += 1; / x += 2; / x -= 1;' }
];

export const LANGUAGE_GUIDES = {
  html: {
    title: 'HTML / CSS / JS Website',
    ext: '.html',
    summary: 'Website directives let you build responsive multi-section pages in seconds, plus embed Hinglish script { } and custom css { } blocks.',
    rules: [
      'Start with page title:, theme: light|dark, and accent: #hexcolor at the top.',
      'Use nav: Brand | Link1, Link2 and hero: Heading | Subtext | CTA for top layout.',
      'Group consecutive card: Title | Description | Tag lines to auto-create a responsive CSS grid.',
      'Attach click handlers inline with button: Label -> dikhao "Message" or write logic inside script { ... }.',
      'Add styles.css or app.js files in the same folder to auto-bundle into Virtual Localhost.',
      "Natural Hinglish also works: ek heading banao 'Namaste', ek button banao 'Click karo', ek paragraph likho '...', ek link banao 'Google' 'https://google.com', ek list banao 'Chai, Samosa', background neela karo, text ka rang safed karo, dark theme karo.",
      'Colours: neela, laal, hara, peela, kala, safed, narangi, gulabi, baingani, bhura (or English names / #hex). Lines that are not understood show a numbered warning in the terminal.'
    ],
    sample: `page title: Chai & Code Cafe
theme: light
accent: #b45309

nav: Chai & Code | Menu, Timings, Order
hero: Garam Chai, Clean Code | Mira Road ka favourite developer hangout spot. | Order Now

card: Masala Cutting | Adrak aur elaichi ke saath fresh brew. | Rs 25
card: Bun Maska | Crispy toasted bun with white butter. | Rs 40

button: Book Table -> dikhao "Table reserved! WhatsApp confirmation sent."
footer: Open 8 AM - 11 PM • Designed with PlainCode IDE`
  },
  python: {
    title: 'Python (.py)',
    ext: '.py',
    summary: 'Hinglish and Plain English statements compile to clean PEP-8 indented Python 3 code, executed live via Pyodide WebAssembly.',
    rules: [
      'Use banau / rakho / create for variables (no type annotation needed).',
      'Wrap blocks with { ... } (even on one line: agar x bada 3 { dikhao "bada hai" }) or end headers with : and indent consistently — braces become proper Python indentation.',
      "Natural Hinglish works too: x = 5 rakho, agar x 3 se bada hai to print karo 'bada hai', 1 se 10 tak { dikhao i }.",
      'Use list name = [...] and name mein jodo item (or add item to name) to append.',
      'Use puchho("Prompt") for interactive browser prompt() input inside Pyodide.',
      'Functions defined with kaam name(params) { ... } and wapas value map directly to def / return.'
    ],
    sample: `banau marks = 86
agar marks bada 80 aur marks chhota 101 {
  dikhao "Distinction! Marks:", marks
} warna {
  dikhao "Good effort!"
}

list nums = [2, 4, 6]
nums mein jodo 8
har n mein nums {
  dikhao "Square:", n * n
}`
  },
  javascript: {
    title: 'JavaScript (.js)',
    ext: '.js',
    summary: 'Compiles to modern ES6+ JavaScript with let declarations, strict block scoping, and safe isolated iframe sandbox execution.',
    rules: [
      'First declaration with banau/rakho/let emits let; reassignments emit clean assignments.',
      'aur / ya / nahi translate to && / || / ! outside string literals.',
      'har x mein arr compiles to clean for (const x of arr) loops.',
      'dikhao(...) maps to console.log(...) and prints directly in the IDE Terminal.',
      'Avoid infinite jabtak loops (sandbox auto-stops scripts after 4 seconds).'
    ],
    sample: `banau total = 0
list prices = [199, 299, 499]

har p mein prices {
  total = total + p
}

dikhao "Cart Total:", total
agar total bada 500 {
  dikhao "Free Delivery Unlocked!"
}`
  },
  cpp: {
    title: 'C++ (.cpp)',
    ext: '.cpp',
    summary: 'Automatically infers int, double, string, bool, and std::vector<T>, hoists kaam functions above main(), and adds required #include headers.',
    rules: [
      'Declare variables with concrete initial values (e.g. banau x = 10 or "text") for accurate C++ type inference.',
      'list items = [...] translates to std::vector<T> with #include <vector> auto-added.',
      'Top-level kaam functions are placed cleanly before int main().',
      'dikhao a, b compiles to cout << a << " " << b << endl;.',
      'Export or copy the generated .cpp file to compile with g++ main.cpp -o app.'
    ],
    sample: `kaam multiply(a, b) {
  wapas a * b
}

banau rate = 150
banau hours = 4
dikhao "Bill Amount:", multiply(rate, hours)`
  },
  java: {
    title: 'Java (.java)',
    ext: '.java',
    summary: 'Generates a complete public class Main with main(String[] args), static helper methods, typed primitives/Strings, and ArrayList imports.',
    rules: [
      'All top-level statements are wrapped inside public static void main(String[] args).',
      'kaam functions become public static helper methods on class Main.',
      'list items = [...] generates ArrayList<...> with java.util imports auto-added.',
      'Use + or commas in dikhao to print via System.out.println(...).',
      'Save as Main.java and run locally with javac Main.java && java Main.'
    ],
    sample: `banau app = "PlainCode"
banau version = 1
dikhao "Running", app, "v" + version

3 baar {
  dikhao "Ready!"
}`
  }
};

export const COMMON_MISTAKES = [
  {
    title: '1. Missing Quotes Around Text Strings',
    why: 'Text values must be wrapped in double or single quotes; otherwise the transpiler treats them as variable names.',
    wrong: 'banau city = Mumbai\ndikhao Namaste',
    right: 'banau city = "Mumbai"\ndikhao "Namaste"'
  },
  {
    title: '2. Forgetting { } Around Multi-Line Blocks',
    why: 'If you put multiple lines inside agar, jabtak, or kaam, always wrap them in { ... } (or use : with consistent indentation).',
    wrong: 'agar score bada 50\ndikhao "Pass"\ndikhao "Congrats"',
    right: 'agar score bada 50 {\n  dikhao "Pass"\n  dikhao "Congrats"\n}'
  },
  {
    title: '3. Mixing Assignment (=) With Comparison (barabar / ==)',
    why: 'Use = to store a value, and barabar or == inside agar/jabtak conditions.',
    wrong: 'agar age = 18 {\n  dikhao "Adult"\n}',
    right: 'agar age barabar 18 {\n  dikhao "Adult"\n}'
  },
  {
    title: '4. Infinite Loops With jabtak (while)',
    why: 'Always update the loop counter inside jabtak so the condition eventually becomes false.',
    wrong: 'banau i = 1\njabtak i chhota 5 {\n  dikhao i\n}',
    right: 'banau i = 1\njabtak i chhota 5 {\n  dikhao i\n  i = i + 1\n}'
  },
  {
    title: '5. Using Wrong Target Language Mode for Website Directives',
    why: 'Directives like hero:, nav:, and card: belong to HTML/CSS/JS Website mode, while Python/JS/C++/Java expect logic keywords.',
    wrong: '// Target: Python (.py)\nhero: My Store | Welcome',
    right: '// Target: HTML/CSS/JS Website\nhero: My Store | Welcome | Shop Now'
  }
];

export function renderStyleGuideHtml(activeTab = 'html') {
  const langKeys = Object.keys(LANGUAGE_GUIDES);
  const g = LANGUAGE_GUIDES[activeTab] || LANGUAGE_GUIDES.html;

  const tabsHtml = langKeys
    .map(
      (k) =>
        `<button class="guide-tab ${k === activeTab ? 'active' : ''}" data-guide-tab="${k}" type="button">${LANGUAGE_GUIDES[k].title}</button>`
    )
    .join('');

  const rulesHtml = g.rules.map((r) => `<li>${r}</li>`).join('');

  const kwRows = KEYWORD_REFERENCE.map(
    (row) => `
      <tr>
        <td><code>${row.plain}</code></td>
        <td>${row.meaning}</td>
        <td><code>${row.py}</code></td>
        <td><code>${row.js}</code></td>
      </tr>`
  ).join('');

  const mistakesHtml = COMMON_MISTAKES.map(
    (m) => `
      <div class="mistake-card">
        <div class="mistake-title">${m.title}</div>
        <p class="mistake-why">${m.why}</p>
        <div class="mistake-cols">
          <div class="mistake-box wrong">
            <span>Wrong</span>
            <pre>${m.wrong}</pre>
          </div>
          <div class="mistake-box right">
            <span>Right</span>
            <pre>${m.right}</pre>
          </div>
        </div>
      </div>`
  ).join('');

  return `
    <div class="guide-wrap">
      <div class="guide-head">
        <div>
          <h3>PlainCode Language Style Guide</h3>
          <p class="guide-sub">Rules, Hinglish/Plain English syntax, and 5 common mistakes for all 5 targets.</p>
        </div>
        <div class="guide-head-actions">
          <button id="btn-download-guide-pdf" class="btn btn-primary" type="button">Style Guide PDF</button>
          <button id="btn-close-guide" class="icon-btn" type="button" aria-label="Close Style Guide" title="Close (Esc)">X</button>
        </div>
      </div>

      <div class="guide-tabs">${tabsHtml}</div>

      <section class="guide-section">
        <div class="guide-section-head">
          <h4>${g.title} Rules</h4>
          <button class="btn btn-sm" id="btn-load-guide-sample" data-sample-lang="${activeTab}" type="button">Load Example in Editor</button>
        </div>
        <p class="guide-desc">${g.summary}</p>
        <ul class="guide-rules">${rulesHtml}</ul>
        <pre class="guide-code">${g.sample}</pre>
      </section>

      <section class="guide-section">
        <h4>Hinglish &amp; Plain English Keyword Reference</h4>
        <div class="guide-table-scroll">
          <table class="guide-table">
            <thead>
              <tr><th>PlainCode</th><th>Meaning</th><th>Python</th><th>JavaScript</th></tr>
            </thead>
            <tbody>${kwRows}</tbody>
          </table>
        </div>
      </section>

      <section class="guide-section">
        <h4>5 Common Mistakes &amp; Fixes</h4>
        <div class="mistakes-list">${mistakesHtml}</div>
      </section>
    </div>
  `;
}

/**
 * Generates and downloads a multi-page Language Style Guide PDF using jsPDF (with print fallback).
 */
export function downloadStyleGuidePDF() {
  const jsPDFClass = window.jspdf && window.jspdf.jsPDF;
  if (!jsPDFClass) {
    window.print();
    return { method: 'print-fallback' };
  }

  const doc = new jsPDFClass({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  function ensureSpace(needed = 24) {
    if (y + needed > pageHeight - 44) {
      doc.addPage();
      y = 48;
    }
  }

  function addTitle(text) {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(0, 102, 180);
    doc.text(text, margin, y);
    y += 22;
  }

  function addHeading(text) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(25, 25, 25);
    doc.text(text, margin, y);
    y += 16;
  }

  function addBody(text, mono = false) {
    doc.setFont(mono ? 'courier' : 'helvetica', 'normal');
    doc.setFontSize(mono ? 9 : 10);
    doc.setTextColor(55, 55, 55);
    const wrapped = doc.splitTextToSize(text, maxWidth);
    for (const line of wrapped) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13;
    }
    y += 4;
  }

  addTitle('PlainCode IDE — Official Language Style Guide');
  addBody('100% Open-Source (MIT), Client-Side PWA IDE • Hinglish & Plain English Reference');
  addBody('Targets: HTML/CSS/JS Website, Python (.py), JavaScript (.js), C++ (.cpp), Java (.java)');
  y += 6;

  addHeading('1. Core Hinglish & Plain English Keywords');
  for (const row of KEYWORD_REFERENCE) {
    addBody(`${row.plain}  ->  ${row.meaning}  [Py: ${row.py} | JS: ${row.js}]`);
  }
  y += 6;

  addHeading('2. Target Language Rules');
  for (const key of Object.keys(LANGUAGE_GUIDES)) {
    const g = LANGUAGE_GUIDES[key];
    addHeading(`${g.title} (${g.ext})`);
    addBody(g.summary);
    for (const rule of g.rules) {
      addBody(`- ${rule}`);
    }
    addBody(g.sample, true);
    y += 4;
  }

  addHeading('3. Five Common Mistakes & How to Fix Them');
  for (const m of COMMON_MISTAKES) {
    addHeading(m.title);
    addBody(m.why);
    addBody(`Wrong:\n${m.wrong}`, true);
    addBody(`Right:\n${m.right}`, true);
  }

  doc.save('PlainCode-Language-Style-Guide.pdf');
  return { method: 'jspdf', filename: 'PlainCode-Language-Style-Guide.pdf' };
}
