// Language Translation Tool - backend
// A tiny zero-dependency Node server that serves the UI and proxies
// translation requests so API keys never reach the browser.
//
// Provider is picked automatically from environment variables (.env):
//   GOOGLE_API_KEY                       -> Google Cloud Translation API (v2)
//   AZURE_TRANSLATOR_KEY (+ _REGION)     -> Microsoft Translator (v3)
//   neither                              -> free MyMemory API (no key, for demos)

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

try {
  process.loadEnvFile(path.join(__dirname, ".env"));
} catch {
  /* no .env file - fine */
}

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_CHARS = 5000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// ---------- Translation providers ----------

async function translateGoogle(text, source, target) {
  const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(
    process.env.GOOGLE_API_KEY
  )}`;
  const body = { q: text, target, format: "text" };
  if (source !== "auto") body.source = source;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Google API error ${res.status}`);

  const t = data.data.translations[0];
  return {
    translatedText: t.translatedText,
    detectedSource: t.detectedSourceLanguage || source,
  };
}

async function translateMicrosoft(text, source, target) {
  const params = new URLSearchParams({ "api-version": "3.0", to: target });
  if (source !== "auto") params.set("from", source);

  const headers = {
    "Content-Type": "application/json",
    "Ocp-Apim-Subscription-Key": process.env.AZURE_TRANSLATOR_KEY,
  };
  if (process.env.AZURE_TRANSLATOR_REGION) {
    headers["Ocp-Apim-Subscription-Region"] = process.env.AZURE_TRANSLATOR_REGION;
  }

  const res = await fetch(`https://api.cognitive.microsofttranslator.com/translate?${params}`, {
    method: "POST",
    headers,
    body: JSON.stringify([{ Text: text }]),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Microsoft API error ${res.status}`);

  return {
    translatedText: data[0].translations[0].text,
    detectedSource: data[0].detectedLanguage?.language || source,
  };
}

// MyMemory allows ~500 chars per request, so split long text into chunks.
function chunkText(text, size = 450) {
  const chunks = [];
  const sentences = text.match(/[^.!?\n]+[.!?\n]*|[.!?\n]+/g) || [text];
  let current = "";
  for (const s of sentences) {
    if ((current + s).length > size && current) {
      chunks.push(current);
      current = "";
    }
    if (s.length > size) {
      for (let i = 0; i < s.length; i += size) chunks.push(s.slice(i, i + size));
    } else {
      current += s;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function translateMyMemory(text, source, target) {
  const from = source === "auto" ? "Autodetect" : source;
  let detectedSource = source;
  const parts = [];

  for (const chunk of chunkText(text)) {
    const params = new URLSearchParams({ q: chunk, langpair: `${from}|${target}` });
    const res = await fetch(`https://api.mymemory.translated.net/get?${params}`);
    const data = await res.json();
    if (!res.ok || Number(data.responseStatus) !== 200) {
      throw new Error(data?.responseDetails || `MyMemory API error ${res.status}`);
    }
    parts.push(data.responseData.translatedText);
    if (source === "auto" && data.responseData.detectedLanguage) {
      detectedSource = String(data.responseData.detectedLanguage).split("-")[0];
    }
  }

  // Keep chunk boundaries readable (chunks that ended in a newline already have one).
  return { translatedText: parts.join(" ").replace(/ \n/g, "\n"), detectedSource };
}

function pickProvider() {
  if (process.env.GOOGLE_API_KEY) return { name: "Google Translate", fn: translateGoogle };
  if (process.env.AZURE_TRANSLATOR_KEY) return { name: "Microsoft Translator", fn: translateMicrosoft };
  return { name: "MyMemory (free)", fn: translateMyMemory };
}

// ---------- HTTP handling ----------

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 100_000) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > limit) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

async function handleTranslate(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: "Invalid JSON body" });
  }

  const text = typeof payload.text === "string" ? payload.text.trim() : "";
  const source = typeof payload.source === "string" ? payload.source : "auto";
  const target = typeof payload.target === "string" ? payload.target : "";

  if (!text) return sendJson(res, 400, { error: "Please enter some text to translate." });
  if (text.length > MAX_CHARS) {
    return sendJson(res, 400, { error: `Text is too long (max ${MAX_CHARS} characters).` });
  }
  if (!target) return sendJson(res, 400, { error: "Please choose a target language." });
  if (source === target) return sendJson(res, 200, { translatedText: text, detectedSource: source });

  const provider = pickProvider();
  try {
    const result = await provider.fn(text, source, target);
    sendJson(res, 200, { ...result, provider: provider.name });
  } catch (err) {
    console.error(`[${provider.name}]`, err.message);
    sendJson(res, 502, { error: `Translation failed: ${err.message}` });
  }
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath === "/" ? "index.html" : urlPath));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/translate") return handleTranslate(req, res);
  if (req.method === "GET" && req.url === "/api/provider") return sendJson(res, 200, { provider: pickProvider().name });
  if (req.method === "GET") return serveStatic(req, res);
  res.writeHead(405);
  res.end("Method not allowed");
});

server.listen(PORT, () => {
  console.log(`Language Translation Tool running at http://localhost:${PORT}`);
  console.log(`Using provider: ${pickProvider().name}`);
});
