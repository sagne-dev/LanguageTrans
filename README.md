# Language Translation Tool

A web app for translating text between 55+ languages, with auto-detection, copy-to-clipboard, and text-to-speech.

## Run

```bash
node server.js        # or: npm start
```

Then open http://localhost:3000. Requires Node.js 20.12+; there are no npm dependencies.

## Translation provider

The server picks a provider from the environment variables. Copy `.env.example` to `.env` and set **one** of them:

| Variable | Provider |
|---|---|
| `GOOGLE_API_KEY` | Google Cloud Translation API (v2) |
| `AZURE_TRANSLATOR_KEY` (+ `AZURE_TRANSLATOR_REGION`) | Microsoft Translator (v3) |
| *(none)* | Free MyMemory API: no key needed, but rate-limited, so use it for demos |

API keys stay on the server and are never sent to the browser.

## Features

- Pick source and target languages, or let the provider detect the source language
- Translate with the button or **Ctrl + Enter**
- 📋 Copy the translation to the clipboard
- 🔊 Text-to-speech for the input and the output, using the browser's Web Speech API
- ⇄ Swap the languages, which also swaps the text
- Remembers your last language choice; supports light and dark mode; works on mobile

## Structure

```
server.js          Node HTTP server: serves /public and proxies POST /api/translate
public/index.html  UI
public/style.css   Styles
public/app.js      Frontend logic (API calls, copy, text-to-speech, swap)
```
