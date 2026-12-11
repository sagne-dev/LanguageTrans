// Language Translation Tool - frontend

const LANGUAGES = {
  af: "Afrikaans", am: "Amharic", ar: "Arabic", bg: "Bulgarian", bn: "Bengali",
  ca: "Catalan", cs: "Czech", da: "Danish", de: "German", el: "Greek",
  en: "English", es: "Spanish", et: "Estonian", fa: "Persian", fi: "Finnish",
  fr: "French", gu: "Gujarati", ha: "Hausa", he: "Hebrew", hi: "Hindi",
  hr: "Croatian", hu: "Hungarian", id: "Indonesian", it: "Italian", ja: "Japanese",
  kn: "Kannada", ko: "Korean", lt: "Lithuanian", lv: "Latvian", ml: "Malayalam",
  mr: "Marathi", ms: "Malay", nl: "Dutch", no: "Norwegian", pa: "Punjabi",
  pl: "Polish", pt: "Portuguese", ro: "Romanian", ru: "Russian", sk: "Slovak",
  so: "Somali", sr: "Serbian", sv: "Swedish", sw: "Swahili", ta: "Tamil",
  te: "Telugu", th: "Thai", ti: "Tigrinya", tr: "Turkish", uk: "Ukrainian",
  ur: "Urdu", vi: "Vietnamese", yo: "Yoruba", zh: "Chinese (Simplified)", zu: "Zulu",
};

const $ = (id) => document.getElementById(id);
const sourceSel = $("sourceLang");
const targetSel = $("targetLang");
const inputText = $("inputText");
const outputText = $("outputText");
const translateBtn = $("translateBtn");
const copyBtn = $("copyBtn");
const speakOutputBtn = $("speakOutputBtn");
const speakInputBtn = $("speakInputBtn");
const statusEl = $("status");
const detectedEl = $("detected");

let lastTranslation = "";
let detectedSource = null;

// ---------- Setup ----------

function fillSelect(select, includeAuto) {
  const sorted = Object.entries(LANGUAGES).sort((a, b) => a[1].localeCompare(b[1]));
  if (includeAuto) select.add(new Option("Detect language", "auto"));
  for (const [code, name] of sorted) select.add(new Option(name, code));
}

fillSelect(sourceSel, true);
fillSelect(targetSel, false);
sourceSel.value = localStorage.getItem("sourceLang") || "auto";
targetSel.value = localStorage.getItem("targetLang") || "es";

fetch("/api/provider")
  .then((r) => r.json())
  .then((d) => ($("provider").textContent = d.provider))
  .catch(() => ($("provider").textContent = "unknown"));

// ---------- Helpers ----------

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 1800);
}

function setOutput(text, cls = "") {
  outputText.textContent = text;
  outputText.className = "output-text " + cls;
}

function setResultAvailable(available) {
  copyBtn.disabled = !available;
  speakOutputBtn.disabled = !available || !("speechSynthesis" in window);
}

function updateCharCount() {
  $("charCount").textContent = `${inputText.value.length} / 5000`;
}

// ---------- Translation ----------

async function translate() {
  const text = inputText.value.trim();
  statusEl.textContent = "";

  if (!text) {
    statusEl.textContent = "Please enter some text to translate.";
    inputText.focus();
    return;
  }

  translateBtn.disabled = true;
  translateBtn.textContent = "Translating…";
  setOutput("Translating…", "loading");
  setResultAvailable(false);
  detectedEl.textContent = "";

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source: sourceSel.value, target: targetSel.value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Translation failed.");

    lastTranslation = data.translatedText;
    detectedSource = data.detectedSource;
    setOutput(lastTranslation);
    setResultAvailable(true);

    if (sourceSel.value === "auto" && detectedSource && LANGUAGES[detectedSource]) {
      detectedEl.textContent = `Detected: ${LANGUAGES[detectedSource]}`;
    }
  } catch (err) {
    lastTranslation = "";
    setOutput("Translation will appear here", "placeholder");
    statusEl.textContent = err.message === "Failed to fetch"
      ? "Could not reach the server. Is it running?"
      : err.message;
  } finally {
    translateBtn.disabled = false;
    translateBtn.textContent = "Translate";
  }
}

// ---------- Copy ----------

async function copyTranslation() {
  if (!lastTranslation) return;
  try {
    await navigator.clipboard.writeText(lastTranslation);
  } catch {
    // Fallback for browsers without async clipboard permission
    const ta = document.createElement("textarea");
    ta.value = lastTranslation;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast("Copied to clipboard ✓");
}

// ---------- Text-to-speech ----------

function speak(text, lang, button) {
  if (!("speechSynthesis" in window)) {
    toast("Text-to-speech is not supported in this browser");
    return;
  }
  // Clicking again while speaking stops playback
  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
    if (button.classList.contains("active")) return;
  }
  if (!text) return;

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
  if (voice) utter.voice = voice;
  else toast(`No ${LANGUAGES[lang] || lang} voice installed — using default`);

  document.querySelectorAll(".icon-btn.active").forEach((b) => b.classList.remove("active"));
  button.classList.add("active");
  utter.onend = utter.onerror = () => button.classList.remove("active");
  speechSynthesis.speak(utter);
}

// Some browsers load voices asynchronously
if ("speechSynthesis" in window) speechSynthesis.getVoices();

// ---------- Events ----------

translateBtn.addEventListener("click", translate);
copyBtn.addEventListener("click", copyTranslation);

speakOutputBtn.addEventListener("click", () => speak(lastTranslation, targetSel.value, speakOutputBtn));
speakInputBtn.addEventListener("click", () => {
  const lang = sourceSel.value === "auto" ? detectedSource || "en" : sourceSel.value;
  speak(inputText.value.trim(), lang, speakInputBtn);
});

$("clearBtn").addEventListener("click", () => {
  inputText.value = "";
  lastTranslation = "";
  detectedSource = null;
  detectedEl.textContent = "";
  statusEl.textContent = "";
  setOutput("Translation will appear here", "placeholder");
  setResultAvailable(false);
  updateCharCount();
  inputText.focus();
});

$("swapBtn").addEventListener("click", () => {
  const from = sourceSel.value === "auto" ? detectedSource : sourceSel.value;
  if (!from || !LANGUAGES[from]) {
    toast("Pick a source language first to swap");
    return;
  }
  sourceSel.value = targetSel.value;
  targetSel.value = from;
  if (lastTranslation) inputText.value = lastTranslation;
  updateCharCount();
  saveLangs();
  if (inputText.value.trim()) translate();
});

function saveLangs() {
  localStorage.setItem("sourceLang", sourceSel.value);
  localStorage.setItem("targetLang", targetSel.value);
}
sourceSel.addEventListener("change", saveLangs);
targetSel.addEventListener("change", () => {
  saveLangs();
  if (inputText.value.trim() && lastTranslation) translate();
});

inputText.addEventListener("input", updateCharCount);
inputText.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    translate();
  }
});
