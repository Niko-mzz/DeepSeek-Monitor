# DeepSeek Monitor / AI API Monitor

A lightweight Windows Electron tray app for checking DeepSeek API status.

Version: v1.1.1-alpha

## Features

- Windows system tray resident app
- Automatically shows the small window after launch
- Close button hides the window to tray instead of quitting
- Tray icon click toggles show / hide
- Tray right-click menu: show, hide, quit
- Local DeepSeek API Key storage
- Base URL setting, default: `https://api.deepseek.com`
- DeepSeek account balance query
- Available model list query
- One-time minimal test call
- Single test-call token display:
  - `prompt_tokens`
  - `completion_tokens`
  - `total_tokens`
- Frameless rounded small window
- Top / bottom edge height resizing
- Window bounds save and restore
- Portable EXE build
- `win-unpacked` / zip fast-start build
- No background polling or auto-refresh

## Scope

This tool only displays data returned directly by official DeepSeek API endpoints.

The usage shown after a test call only belongs to that single request. It is not daily usage, monthly usage, or historical usage. For historical billing, use the official DeepSeek dashboard.

## API Key storage

The API Key is stored locally at:

```text
app.getPath('userData')/api-config.json
```

The full API Key is not written to source code or documentation. The UI only displays a masked key.

## Official endpoints used

Balance:

```text
GET https://api.deepseek.com/user/balance
```

Models:

```text
GET https://api.deepseek.com/models
```

Test call:

```text
POST https://api.deepseek.com/chat/completions
model: deepseek-v4-flash
messages: [{ role: "user", content: "hi" }]
stream: false
```

## Install dependencies

```bash
npm install
```

## Run in development

```bash
npm start
```

## Check source files

```bash
npm run check
```

## Build portable EXE

```bash
npm run dist:portable
```

Output:

```text
dist/AI-API-Monitor-1.1.1-alpha-portable.exe
```

## Build fast-start zip

```bash
npm run dist:zip
```

The portable build is smaller. The zip / `win-unpacked` build starts faster after extraction.

## Packaging notes

- `asar: true`
- Portable build uses normal compression to keep size around 60MB-80MB
- `node_modules/`, `dist/`, logs, local configs, and API keys are ignored by Git

## Encoding requirements

- `index.html` must contain `<meta charset="UTF-8">`
- Source files must be saved as UTF-8
- Known mojibake patterns must not appear
- Currency should render as `?`, implemented as `¥` where needed
