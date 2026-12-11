// Babel — frontend
"use strict";

// code: [English name, native name]
const LANGUAGES = {
  af: ["Afrikaans", "Afrikaans"], am: ["Amharic", "አማርኛ"], ar: ["Arabic", "العربية"],
  bg: ["Bulgarian", "Български"], bn: ["Bengali", "বাংলা"], ca: ["Catalan", "Català"],
  cs: ["Czech", "Čeština"], da: ["Danish", "Dansk"], de: ["German", "Deutsch"],
  el: ["Greek", "Ελληνικά"], en: ["English", "English"], es: ["Spanish", "Español"],
  et: ["Estonian", "Eesti"], fa: ["Persian", "فارسی"], fi: ["Finnish", "Suomi"],
  fr: ["French", "Français"], gu: ["Gujarati", "ગુજરાતી"], ha: ["Hausa", "Hausa"],
  he: ["Hebrew", "עברית"], hi: ["Hindi", "हिन्दी"], hr: ["Croatian", "Hrvatski"],
  hu: ["Hungarian", "Magyar"], id: ["Indonesian", "Bahasa Indonesia"], it: ["Italian", "Italiano"],
  ja: ["Japanese", "日本語"], kn: ["Kannada", "ಕನ್ನಡ"], ko: ["Korean", "한국어"],
  lt: ["Lithuanian", "Lietuvių"], lv: ["Latvian", "Latviešu"], ml: ["Malayalam", "മലയാളം"],
  mr: ["Marathi", "मराठी"], ms: ["Malay", "Bahasa Melayu"], nl: ["Dutch", "Nederlands"],
  no: ["Norwegian", "Norsk"], pa: ["Punjabi", "ਪੰਜਾਬੀ"], pl: ["Polish", "Polski"],
  pt: ["Portuguese", "Português"], ro: ["Romanian", "Română"], ru: ["Russian", "Русский"],
  sk: ["Slovak", "Slovenčina"], so: ["Somali", "Soomaali"], sr: ["Serbian", "Српски"],
  sv: ["Swedish", "Svenska"], sw: ["Swahili", "Kiswahili"], ta: ["Tamil", "தமிழ்"],
  te: ["Telugu", "తెలుగు"], th: ["Thai", "ไทย"], ti: ["Tigrinya", "ትግርኛ"],
  tr: ["Turkish", "Türkçe"], uk: ["Ukrainian", "Українська"], ur: ["Urdu", "اردو"],
  vi: ["Vietnamese", "Tiếng Việt"], yo: ["Yoruba", "Yorùbá"], zh: ["Chinese (Simplified)", "中文"],
  zu: ["Zulu", "isiZulu"],
};
const nameOf = (code) => (code === "auto" ? "Detect language" : LANGUAGES[code]?.[0] || code);

const $ = (id) => document.getElementById(id);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let popoverOpen = null; // which language picker is open: "source" | "target" | null

/* ==========================================================================
   Hero: video, rotating word, scroll parallax
   ========================================================================== */

(function heroVideo() {
  const v = $("heroVideo");
  if (!v) return;
  const markReady = () => v.classList.add("ready");
  if (reduceMotion) {
    // Still show the poster frame, just don't play motion.
    markReady();
    return;
  }
  const conn = navigator.connection;
  const lowData = conn && (conn.saveData || /2g/.test(conn.effectiveType || ""));
  if (lowData) return markReady();

  v.src = window.innerWidth > 900 ? v.dataset.srcHd : v.dataset.srcSd;
  v.addEventListener("canplay", () => {
    v.play().catch(() => {});
    markReady();
  }, { once: true });
  v.addEventListener("error", markReady, { once: true });
  // If the CDN is slow, fall back to showing the poster after a bit.
  setTimeout(markReady, 2500);
})();

(function rotator() {
  const host = $("rotator");
  if (!host || reduceMotion) return;
  const words = ["español", "français", "日本語", "አማርኛ", "Deutsch", "العربية", "हिन्दी", "Kiswahili", "italiano", "한국어", "português"];
  let i = 0;
  setInterval(() => {
    const current = host.querySelector("em");
    current.classList.add("out");
    setTimeout(() => {
      i = (i + 1) % words.length;
      const next = document.createElement("em");
      next.textContent = words[i];
      next.className = "in";
      current.replaceWith(next);
    }, 480);
  }, 2600);
})();

/* ==========================================================================
   Scroll-driven effects
   ========================================================================== */

const nav = $("nav");
const hero = document.querySelector(".hero");
const heroVideoEl = $("heroVideo");
const heroInner = document.querySelector(".hero-inner");
const statement = document.querySelector("[data-split]");

// Split the statement into words so they can light up with scroll progress.
let statementWords = [];
if (statement) {
  const words = statement.textContent.trim().split(/\s+/);
  statement.innerHTML = words.map((w) => `<span class="word">${w}</span>`).join(" ");
  statementWords = [...statement.querySelectorAll(".word")];
}

let lastY = window.scrollY;
let ticking = false;

function onScroll() {
  const y = window.scrollY;
  const vh = window.innerHeight;

  // Nav: solid after the first bit of scroll, tucks away when scrolling down.
  nav.classList.toggle("scrolled", y > 40);
  nav.classList.toggle("hidden", y > vh * 0.9 && y > lastY + 2 && !popoverOpen);
  lastY = y;

  // Hero: video slowly zooms, content drifts up and fades.
  if (!reduceMotion && y < vh * 1.2) {
    const p = Math.min(y / hero.offsetHeight, 1);
    heroVideoEl.style.setProperty("--hero-scale", (1 + p * 0.18).toFixed(4));
    heroInner.style.transform = `translate3d(0, ${y * 0.35}px, 0)`;
    heroInner.style.opacity = String(1 - p * 1.1);
  }

  // Statement: words fill in as the paragraph moves through the viewport.
  if (statementWords.length) {
    const r = statement.getBoundingClientRect();
    const start = vh * 0.85;
    const end = vh * 0.35;
    const progress = Math.min(Math.max((start - r.top) / (start - end + r.height * 0.6), 0), 1);
    const lit = Math.round(progress * statementWords.length);
    statementWords.forEach((w, idx) => w.classList.toggle("lit", idx < lit || reduceMotion));
  }

  ticking = false;
}
window.addEventListener("scroll", () => {
  if (!ticking) {
    requestAnimationFrame(onScroll);
    ticking = true;
  }
}, { passive: true });
onScroll();

// Fade/slide elements in once they enter the viewport.
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add("in");
      io.unobserve(e.target);
    }
  }
}, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
document.querySelectorAll(".reveal-up").forEach((el) => io.observe(el));

// Magnetic hover on primary CTAs (pointer devices only).
if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
  document.querySelectorAll(".magnetic").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.25;
      const y = (e.clientY - r.top - r.height / 2) * 0.35;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
    el.addEventListener("mouseleave", () => (el.style.transform = ""));
  });
}

/* ==========================================================================
   Marquee
   ========================================================================== */

(function marquee() {
  const rowA = [["Hello", "en"], ["Hola", "es"], ["Bonjour", "fr"], ["こんにちは", "ja"], ["ሰላም", "am"], ["Ciao", "it"], ["Merhaba", "tr"], ["Jambo", "sw"]];
  const rowB = [["Guten Tag", "de"], ["مرحبا", "ar"], ["नमस्ते", "hi"], ["안녕하세요", "ko"], ["Olá", "pt"], ["Привет", "ru"], ["Sawubona", "zu"], ["你好", "zh"]];
  const build = (id, items) => {
    const track = $(id);
    track.innerHTML = items
      .map(([word, code]) => `<span>${word}<small>${LANGUAGES[code][0]}</small></span><i class="dot"></i>`)
      .join("");
    // Duplicate the track so the loop is seamless.
    track.after(track.cloneNode(true));
  };
  build("marqueeA", rowA);
  build("marqueeB", rowB);
})();

/* ==========================================================================
   Translator
   ========================================================================== */

const inputText = $("inputText");
const outputText = $("outputText");
const translateBtn = $("translateBtn");
const copyBtn = $("copyBtn");
const speakOutputBtn = $("speakOutputBtn");
const speakInputBtn = $("speakInputBtn");
const statusEl = $("status");
const detectedEl = $("detected");

const state = {
  source: localStorage.getItem("babel.source") || "auto",
  target: localStorage.getItem("babel.target") || "es",
  lastTranslation: "",
  detectedSource: null,
  history: JSON.parse(localStorage.getItem("babel.history") || "[]"),
};
if (state.source !== "auto" && !LANGUAGES[state.source]) state.source = "auto";
if (!LANGUAGES[state.target]) state.target = "es";

function renderLangLabels() {
  $("sourceLabel").textContent = nameOf(state.source);
  $("targetLabel").textContent = nameOf(state.target);
}
function saveLangs() {
  localStorage.setItem("babel.source", state.source);
  localStorage.setItem("babel.target", state.target);
}
renderLangLabels();

/* ---------- Toast & status ---------- */

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("show"), 2000);
}
function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("error", isError);
}

/* ---------- Output rendering ---------- */

function showEmpty() {
  outputText.className = "output is-empty";
  outputText.textContent = "Your translation will appear here.";
}
function showLoading() {
  outputText.className = "output";
  outputText.innerHTML = '<div class="skeleton" aria-label="Translating"><i></i><i></i><i></i></div>';
}
function showResult(text) {
  outputText.className = "output";
  if (reduceMotion || text.length > 600) {
    outputText.textContent = text;
    return;
  }
  // Reveal word by word. Split on whitespace but keep it, so line breaks survive.
  outputText.textContent = "";
  const parts = text.split(/(\s+)/);
  let wi = 0;
  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      outputText.appendChild(document.createTextNode(part));
      continue;
    }
    const s = document.createElement("span");
    s.className = "w";
    s.textContent = part;
    s.style.animationDelay = `${Math.min(wi * 35, 900)}ms`;
    outputText.appendChild(s);
    wi++;
  }
}

function setResultAvailable(on) {
  copyBtn.disabled = !on;
  speakOutputBtn.disabled = !on || !("speechSynthesis" in window);
}

function updateCount() {
  $("charCount").textContent = `${inputText.value.length.toLocaleString()} / 5,000`;
}

/* ---------- Translate ---------- */

let inflight = null;

async function translate() {
  const text = inputText.value.trim();
  setStatus("");
  if (!text) {
    setStatus("Type something to translate first.", true);
    inputText.focus();
    return;
  }

  inflight?.abort();
  const controller = new AbortController();
  inflight = controller;

  translateBtn.disabled = true;
  translateBtn.classList.add("loading");
  translateBtn.querySelector(".btn-label").textContent = "Translating";
  showLoading();
  setResultAvailable(false);
  detectedEl.textContent = "";
  const started = performance.now();

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source: state.source, target: state.target }),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Translation failed.");

    state.lastTranslation = data.translatedText;
    state.detectedSource = data.detectedSource;
    showResult(state.lastTranslation);
    setResultAvailable(true);

    const ms = Math.round(performance.now() - started);
    if (state.source === "auto" && LANGUAGES[state.detectedSource]) {
      detectedEl.textContent = `Detected ${LANGUAGES[state.detectedSource][0]}`;
    }
    setStatus(`Done in ${ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(1) + " s"}`);
    pushHistory(text, state.lastTranslation);
  } catch (err) {
    if (err.name === "AbortError") return;
    state.lastTranslation = "";
    showEmpty();
    setStatus(err.message === "Failed to fetch" ? "Can’t reach the server. Is it running?" : err.message, true);
  } finally {
    if (inflight === controller) {
      translateBtn.disabled = false;
      translateBtn.classList.remove("loading");
      translateBtn.querySelector(".btn-label").textContent = "Translate";
      inflight = null;
    }
  }
}

/* ---------- History ---------- */

function pushHistory(input, output) {
  const entry = { input, output, source: state.detectedSource || state.source, target: state.target };
  state.history = [entry, ...state.history.filter((h) => !(h.input === input && h.target === entry.target))].slice(0, 6);
  localStorage.setItem("babel.history", JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  const wrap = $("history");
  const list = $("historyList");
  wrap.hidden = state.history.length === 0;
  list.innerHTML = "";
  state.history.forEach((h) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<span class="pair"></span><span class="txt"></span>`;
    b.querySelector(".pair").textContent = `${(h.source || "auto").toUpperCase()} → ${h.target.toUpperCase()}`;
    b.querySelector(".txt").textContent = h.input;
    b.title = `${h.input}\n→ ${h.output}`;
    b.addEventListener("click", () => {
      inputText.value = h.input;
      state.target = h.target;
      if (h.source && LANGUAGES[h.source]) state.source = h.source;
      state.lastTranslation = h.output;
      state.detectedSource = h.source;
      renderLangLabels();
      saveLangs();
      updateCount();
      showResult(h.output);
      setResultAvailable(true);
      setStatus("Restored from history");
    });
    li.appendChild(b);
    list.appendChild(li);
  });
}
renderHistory();

/* ---------- Copy ---------- */

async function copyTranslation() {
  if (!state.lastTranslation) return;
  try {
    await navigator.clipboard.writeText(state.lastTranslation);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = state.lastTranslation;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast("Copied to clipboard");
}

/* ---------- Text-to-speech ---------- */

function speak(text, lang, button) {
  if (!("speechSynthesis" in window)) return toast("Speech isn’t supported in this browser");
  if (speechSynthesis.speaking) {
    const wasThis = button.classList.contains("active");
    speechSynthesis.cancel();
    document.querySelectorAll(".tool.active").forEach((b) => b.classList.remove("active"));
    if (wasThis) return;
  }
  if (!text) return;

  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
  if (voice) u.voice = voice;
  else toast(`No ${nameOf(lang)} voice installed, using the default`);

  button.classList.add("active");
  u.onend = u.onerror = () => button.classList.remove("active");
  speechSynthesis.speak(u);
}
if ("speechSynthesis" in window) speechSynthesis.getVoices();

/* ---------- Language picker (shared popover) ---------- */

const popover = $("popover");
const langSearch = $("langSearch");
const langList = $("langList");
const consoleEl = $("console");
let activeIndex = 0;
let visibleItems = [];

function openPicker(role) {
  if (popoverOpen === role) return closePicker();
  closePicker();
  popoverOpen = role;
  const btn = $(role + "Btn");
  btn.setAttribute("aria-expanded", "true");

  // Position under the button that opened it.
  const cr = consoleEl.getBoundingClientRect();
  const br = btn.getBoundingClientRect();
  const width = Math.min(380, cr.width - 32);
  let left = br.left - cr.left + 12;
  if (left + width > cr.width - 16) left = cr.width - width - 16;
  popover.style.left = `${Math.max(16, left)}px`;

  popover.hidden = false;
  langSearch.value = "";
  renderList("");
  langSearch.focus({ preventScroll: true });
}

function closePicker(returnFocus = false) {
  if (!popoverOpen) return;
  const btn = $(popoverOpen + "Btn");
  btn.setAttribute("aria-expanded", "false");
  popover.hidden = true;
  if (returnFocus) btn.focus();
  popoverOpen = null;
}

function renderList(query) {
  const q = query.trim().toLowerCase();
  const current = popoverOpen === "source" ? state.source : state.target;
  let entries = Object.entries(LANGUAGES).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  if (popoverOpen === "source") entries = [["auto", ["Detect language", "Automatic"]], ...entries];
  visibleItems = entries.filter(([code, [en, native]]) =>
    !q || en.toLowerCase().includes(q) || native.toLowerCase().includes(q) || code === q
  );

  langList.innerHTML = "";
  if (!visibleItems.length) {
    langList.innerHTML = `<li class="empty">No language matches “${query.replace(/[<>&"]/g, "")}”</li>`;
    return;
  }
  activeIndex = Math.max(0, visibleItems.findIndex(([c]) => c === current));
  if (q) activeIndex = 0;

  visibleItems.forEach(([code, [en, native]], i) => {
    const li = document.createElement("li");
    li.role = "option";
    li.id = `opt-${code}`;
    li.setAttribute("aria-selected", String(code === current));
    li.innerHTML = `<span></span><span class="native"></span>`;
    li.firstChild.textContent = en;
    li.lastChild.textContent = native !== en ? native : "";
    li.addEventListener("mousemove", () => setActive(i, false));
    li.addEventListener("click", () => choose(code));
    langList.appendChild(li);
  });
  setActive(activeIndex, true);
}

function setActive(i, scroll) {
  const items = langList.querySelectorAll("li[role=option]");
  if (!items.length) return;
  activeIndex = (i + items.length) % items.length;
  items.forEach((el, idx) => el.classList.toggle("active", idx === activeIndex));
  langSearch.setAttribute("aria-activedescendant", items[activeIndex].id);
  if (scroll) items[activeIndex].scrollIntoView({ block: "nearest" });
}

function choose(code) {
  const role = popoverOpen;
  if (role === "source") {
    if (code === state.target) state.target = state.source === "auto" ? (code === "en" ? "es" : "en") : state.source;
    state.source = code;
  } else {
    if (code === state.source) state.source = state.target;
    state.target = code;
  }
  renderLangLabels();
  saveLangs();
  closePicker(true);
  if (inputText.value.trim() && state.lastTranslation) translate();
}

$("sourceBtn").addEventListener("click", () => openPicker("source"));
$("targetBtn").addEventListener("click", () => openPicker("target"));
langSearch.addEventListener("input", () => renderList(langSearch.value));
langSearch.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); setActive(activeIndex + 1, true); }
  else if (e.key === "ArrowUp") { e.preventDefault(); setActive(activeIndex - 1, true); }
  else if (e.key === "Enter") { e.preventDefault(); if (visibleItems[activeIndex]) choose(visibleItems[activeIndex][0]); }
  else if (e.key === "Escape") { e.preventDefault(); closePicker(true); }
  else if (e.key === "Tab") closePicker();
});
document.addEventListener("pointerdown", (e) => {
  if (popoverOpen && !popover.contains(e.target) && !e.target.closest(".picker-btn")) closePicker();
});

/* ---------- Wiring ---------- */

translateBtn.addEventListener("click", translate);
copyBtn.addEventListener("click", copyTranslation);
speakOutputBtn.addEventListener("click", () => speak(state.lastTranslation, state.target, speakOutputBtn));
speakInputBtn.addEventListener("click", () => {
  const lang = state.source === "auto" ? state.detectedSource || "en" : state.source;
  speak(inputText.value.trim(), lang, speakInputBtn);
});

$("clearBtn").addEventListener("click", () => {
  inputText.value = "";
  state.lastTranslation = "";
  state.detectedSource = null;
  detectedEl.textContent = "";
  setStatus("");
  showEmpty();
  setResultAvailable(false);
  updateCount();
  inputText.focus();
});

$("swapBtn").addEventListener("click", (e) => {
  const from = state.source === "auto" ? state.detectedSource : state.source;
  if (!from || !LANGUAGES[from]) return toast("Choose a source language to swap");
  const btn = e.currentTarget;
  btn.classList.toggle("spin");
  state.source = state.target;
  state.target = from;
  if (state.lastTranslation) inputText.value = state.lastTranslation;
  renderLangLabels();
  saveLangs();
  updateCount();
  if (inputText.value.trim()) translate();
});

inputText.addEventListener("input", updateCount);
inputText.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    translate();
  }
});

/* ==========================================================================
   Footer: giant greeting that cycles languages and always fills the width
   ========================================================================== */

(function footerWord() {
  const el = $("footerWord");
  if (!el) return;
  const mark = el.parentElement;
  const words = ["Hello", "Hola", "Bonjour", "Ciao", "Merhaba", "ሰላም", "Olá", "Jambo", "Hallo", "Salut"];
  let i = 0;

  // Scale the font so the word spans the container edge to edge. "Hello" sets
  // the maximum size and height, so shorter words never make the page jump.
  const widthAt100 = (text) => {
    const prev = el.textContent;
    el.style.fontSize = "100px";
    el.textContent = text;
    const w = el.getBoundingClientRect().width;
    el.textContent = prev;
    return w;
  };
  const fit = () => {
    const avail = mark.clientWidth * 0.98;
    const maxFs = (avail / widthAt100(words[0])) * 100;
    const fs = Math.min((avail / widthAt100(el.textContent)) * 100, maxFs);
    el.style.fontSize = `${fs}px`;
    mark.style.height = `${maxFs * 0.82}px`;
  };
  document.fonts?.ready.then(fit);
  window.addEventListener("resize", fit);
  fit();

  if (reduceMotion) return;
  const io2 = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !footerWord.timer) {
      footerWord.timer = setInterval(() => {
        el.classList.add("out");
        setTimeout(() => {
          i = (i + 1) % words.length;
          el.textContent = words[i];
          fit();
          el.classList.remove("out");
        }, 450);
      }, 2400);
    } else if (!e.isIntersecting && footerWord.timer) {
      clearInterval(footerWord.timer);
      footerWord.timer = null;
    }
  });
  io2.observe(mark);
})();

updateCount();
