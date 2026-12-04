/**
 * PlainCode BYOK (Bring Your Own Key) AI Assistant Module
 * Keys are stored strictly in the user's browser localStorage and sent directly
 * from the browser to the user's chosen provider (Gemini, Groq, or OpenRouter).
 */

const STORAGE_KEY = 'plaincode_byok_config_v1';

export const BYOK_PROVIDERS = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini (Free Tier)',
    defaultModel: 'gemini-2.5-flash',
    placeholder: 'AIzaSy...'
  },
  groq: {
    id: 'groq',
    label: 'Groq Cloud (Fast Llama 3.3)',
    defaultModel: 'llama-3.3-70b-versatile',
    placeholder: 'gsk_...'
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter (Free / Multi-Model)',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    placeholder: 'sk-or-v1-...'
  }
};

export function loadByokConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        provider: 'gemini',
        apiKey: '',
        model: BYOK_PROVIDERS.gemini.defaultModel
      };
    }
    const parsed = JSON.parse(raw);
    const provider = BYOK_PROVIDERS[parsed.provider] ? parsed.provider : 'gemini';
    return {
      provider,
      apiKey: String(parsed.apiKey || '').trim(),
      model: String(parsed.model || BYOK_PROVIDERS[provider].defaultModel).trim()
    };
  } catch (_) {
    return {
      provider: 'gemini',
      apiKey: '',
      model: BYOK_PROVIDERS.gemini.defaultModel
    };
  }
}

export function saveByokConfig(config) {
  const provider = BYOK_PROVIDERS[config.provider] ? config.provider : 'gemini';
  const clean = {
    provider,
    apiKey: String(config.apiKey || '').trim(),
    model: String(config.model || BYOK_PROVIDERS[provider].defaultModel).trim() || BYOK_PROVIDERS[provider].defaultModel
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  return clean;
}

export function clearByokConfig() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Generates an offline deterministic Hinglish explanation if no API key is set yet.
 */
export function offlineExplainHinglish(source, targetCode, targetLang) {
  const lines = String(source || '').split('\n').filter((l) => l.trim() && !l.trim().startsWith('//') && !l.trim().startsWith('#'));
  const notes = [];

  for (const line of lines.slice(0, 12)) {
    const t = line.trim();
    if (/^(?:banau|rakho|create|set|let)\s+/i.test(t)) {
      notes.push(`• "${t}" -> Ek variable bana raha hai jo value store karta hai.`);
    } else if (/^list\s+/i.test(t)) {
      notes.push(`• "${t}" -> Ek list/array bana raha hai jisme multiple values ek saath rakhte hain.`);
    } else if (/^(?:agar|if)\s+/i.test(t)) {
      notes.push(`• "${t}" -> Condition check kar raha hai: agar shart sahi hui toh andar ka code chalega.`);
    } else if (/^(?:warna|else)/i.test(t)) {
      notes.push(`• "${t}" -> Agar upar wali condition galat hui toh yeh fallback block chalega.`);
    } else if (/^(?:jabtak|while)\s+/i.test(t)) {
      notes.push(`• "${t}" -> Loop hai jo tab tak baar-baar chalega jab tak condition sach rahegi.`);
    } else if (/^(?:har|for)\s+/i.test(t)) {
      notes.push(`• "${t}" -> Loop jo list ke har ek item par ek-ek karke chalta hai.`);
    } else if (/^(?:kaam|function|define)\s+/i.test(t)) {
      notes.push(`• "${t}" -> Ek reusable function define kar raha hai jise baad mein call kar sakte hain.`);
    } else if (/^(?:dikhao|likho|show|print)\b/i.test(t)) {
      notes.push(`• "${t}" -> Screen/Terminal par output dikhane ke liye use hota hai.`);
    } else if (/^(?:hero|nav|card|button|heading|input|footer):/i.test(t)) {
      notes.push(`• "${t.split(':')[0]}" -> Website ka ek UI component generate kar raha hai.`);
    }
  }

  if (notes.length === 0) {
    notes.push('• Yeh code seedhe target language syntax mein translate aur run hota hai.');
  }

  return [
    `[Offline Hinglish Summary — Target: ${targetLang.toUpperCase()}]`,
    '',
    ...notes,
    '',
    'Tip: Complex code aur deep line-by-line AI Hinglish explanation ke liye "API Keys (BYOK)" mein apni free Gemini, Groq, ya OpenRouter key add karein.'
  ].join('\n');
}

/**
 * Explains current PlainCode + transpiled target code in simple Hinglish using user's BYOK key.
 */
export async function explainCodeWithBYOK(source, targetCode, targetLang) {
  const cfg = loadByokConfig();
  if (!cfg.apiKey) {
    return {
      mode: 'offline',
      text: offlineExplainHinglish(source, targetCode, targetLang)
    };
  }

  const prompt = [
    'You are a friendly Indian coding mentor inside PlainCode IDE.',
    `Explain the following PlainCode source and its transpiled ${targetLang} output in simple, clear Hinglish (Hindi words written in English script + simple English tech terms).`,
    'Format cleanly with:',
    '1) Short overview (2 lines)',
    '2) Line-by-line / block-by-block breakdown',
    '3) One practical improvement tip',
    'Keep it concise and beginner-friendly.',
    '',
    '--- PlainCode Source ---',
    source.slice(0, 4000),
    '',
    `--- Transpiled ${targetLang} ---`,
    targetCode.slice(0, 4000)
  ].join('\n');

  return callProvider(cfg, prompt, 900);
}

/**
 * Optional AI fallback: rewrites lines the offline transpiler could not understand
 * into PlainCode lines it does understand. Uses only the user's own saved key.
 */
export async function translateLinesWithBYOK(lines, targetLang) {
  const cfg = loadByokConfig();
  if (!cfg.apiKey) throw new Error('Pehle "API Keys" mein apni key save karein.');
  const isWeb = targetLang === 'html';
  const reference = isWeb
    ? [
        'page title: Text | theme: light|dark | accent: #hex',
        'heading: Text | subheading: Text | text: Paragraph | badge: Text',
        'nav: Brand | Link1, Link2 | hero: Title | Subtext | CTA',
        'card: Title | Description | Tag | list: a, b, c | divider | footer: Text',
        'button: Label -> dikhao "Message"',
        "ek heading banao 'Text' | ek button banao 'Label' | background neela karo | text ka rang safed karo"
      ]
    : [
        'banau x = 5 | list items = [1, 2] | items mein jodo 3',
        'dikhao "text", x',
        'agar x bada 3 { ... } warna agar x barabar 3 { ... } warna { ... }',
        'jabtak x chhota 10 { ... } | har item mein items { ... } | 1 se 10 tak { dikhao i } | 5 baar { ... }',
        'kaam add(a, b) { wapas a + b } | aur / ya / nahi / sach / jhooth'
      ];
  const prompt = [
    'You convert free-form Hinglish/English instructions into PlainCode, a tiny beginner language.',
    `Target: ${targetLang}. Use ONLY this PlainCode syntax:`,
    ...reference,
    '',
    'For each input line, output the equivalent PlainCode line(s). Output only PlainCode, no explanations, no markdown fences.',
    '',
    '--- Lines ---',
    lines.map((l) => `Line ${l.line}: ${l.text}`).join('\n').slice(0, 3000)
  ].join('\n');
  const res = await callProvider(cfg, prompt, 600);
  return { ...res, text: res.text.replace(/^```[a-z]*\n?|```$/gim, '').trim() };
}

async function callProvider(cfg, prompt, maxTokens) {
  if (cfg.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: maxTokens }
      })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini returned an empty response.');
    return { mode: 'gemini', model: cfg.model, text };
  }

  const endpoint =
    cfg.provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.apiKey}`
  };
  if (cfg.provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin || 'https://plaincode.dev';
    headers['X-Title'] = 'PlainCode IDE';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      max_tokens: maxTokens
    })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `${cfg.provider} API error (${res.status})`);
  }
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${cfg.provider} returned an empty response.`);
  return { mode: cfg.provider, model: cfg.model, text };
}
