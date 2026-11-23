<div align="center">

<h1>✦ PlexCode</h1>

<p><strong>Perplexity AI — right in your terminal.</strong><br/>
A fast, beautiful TUI for Perplexity Pro powered by Playwright. No API key needed.</p>

[![npm version](https://img.shields.io/npm/v/plexcode?color=20808D&label=plexcode&logo=npm&logoColor=white)](https://www.npmjs.com/package/plexcode)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen?logo=node.js&logoColor=white&color=20808D)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?color=153B39)](LICENSE)
[![Playwright](https://img.shields.io/badge/powered%20by-Playwright-45ba4b?logo=playwright&logoColor=white)](https://playwright.dev)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-20808D)](https://github.com/efekurucay/plexcode/pulls)

<br/>

![PlexCode](assets/1.png)

</div>

---

## What is PlexCode?

PlexCode is an open-source terminal UI (TUI) that brings your Perplexity Pro session to the command line. Instead of switching browser tabs, you can search, research, and write code — all without leaving the terminal.

It works by driving Perplexity's web interface via Playwright in headless mode, using your existing login session. No API key, no extra subscription.

**⚡ Agentic mode** teaches Perplexity to autonomously read your local files before answering — like a lightweight coding assistant that actually knows your codebase.

---

## Features

- **Full Perplexity access** — Deep Research, Model Council, Create, Learn modes
- **Model switching** — Sonar, Claude Sonnet/Opus, GPT-5.4, Gemini, Nemotron
- **Agentic mode** — AI reads local files via whitelisted shell tools (`/agent`)
- **Autonomous mode** — AI runs ANY local command (writes, builds, git, pipes) via `/autonomous`
- **Session persistence** — log in once, runs headless forever after
- **Fast startup** — uses your existing Chrome installation to dodge bot detection
- **Zero API cost** — your Perplexity Pro session, your data


---

## Quick Start

### Install

```bash
npm install -g plexcode
```

### First run (browser login)

Fully quit Google Chrome first, including background and tray processes (Chrome Settings → System → turn off "Continue running background apps when Google Chrome is closed" if needed). Then:

```bash
plexcode
```

PlexCode copies your normal Chrome profile into `~/.plexcode/chrome-profile` (it never changes your real Chrome profile — Chrome 136+ blocks automation of the default profile directory) and opens a headed Chrome window on perplexity.ai. If you are already signed in, press **Enter** in the terminal. Your session is saved to `~/.plexcode/session.json` — future runs are fully headless and do not need the real profile.

Optional environment variables: `PLEXCODE_CHROME_USER_DATA_DIR` (default: `%LOCALAPPDATA%\Google\Chrome\User Data`), `PLEXCODE_CHROME_PROFILE` (default: `Default`). If the copied profile cannot be opened, start Chrome yourself with `--remote-debugging-port=9222` and `--user-data-dir` pointing at `~/.plexcode/chrome-profile` (not the default User Data directory), then set `PLEXCODE_CDP_URL=http://127.0.0.1:9222`.

### One-shot prompt

```bash
plexcode "explain the CAP theorem in simple terms"
```

---

## Slash Commands

| Command | Description |
|---------|-------------|
| `/agent` | Toggle agentic mode — AI can read your local files |
| `/autonomous` | Toggle autonomous mode — AI can run ANY command (writes, builds, git) |
| `/mode` | Switch search mode (Deep Research, Create, Learn…) |
| `/model` | Switch AI model |
| `/new` | Start a new conversation |
| `/help` | Show all commands |
| `/logout` | Clear saved session |
| `/quit` | Exit PlexCode |

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Enter` | Send message |
| `Escape` | Interrupt AI generation |
| `Ctrl+C` | Quit |

---

## Agentic Mode

Type `/agent` to enable the **Shadow Agentic Loop** — PlexCode injects a hidden system prompt teaching Perplexity how to request local file reads. As the AI answers your question, it can autonomously run whitelisted commands to gather context:

```
> /agent
⚡ Agentic mode ON — I can now read your local files.

> what does browser.ts do?
  [⚡ Tool 1/4: ls src/lib/]
  [⚡ Tool 2/4: cat src/lib/browser.ts]
  → Full code-aware explanation
```

**Allowed commands:** `cat`, `ls`, `head`, `tail`, `grep`, `find`, `wc`, `pwd`, `file`, `tree`

Shell injection, pipes, and write-capable commands are **blocked** — unless you enable autonomous mode.

---

## Autonomous Mode

Type `/autonomous` to lift ALL tool restrictions for headless, hands-off execution. Beyond the
read-only whitelist, the AI can now run **any command on your machine** — create and edit files,
run builds and tests, use git/npm/pip/docker, and chain commands with pipes and `&&` — with up to
**16 tool iterations** per question and a **2-minute** per-command timeout.

```
> /autonomous
🤖 Autonomous mode ON — full command access: write files, run builds, git, pipes. I can modify this machine — use with care.

> add a "test" script to package.json and run it
  [⚡ Tool 1/16: type package.json]
  [⚡ Tool 2/16: powershell -Command "...edit json..."]
  [⚡ Tool 3/16: npm test]
  → done, with a report of what changed
```

You can also start PlexCode directly in autonomous mode for scripted runs:

```bash
plexcode --autonomous "read package.json, add a test script, and install dependencies"
```

⚠️ **The AI can modify or delete anything your user account can access.** Only enable it for
tasks you're comfortable delegating, and review what it reports doing. Type `/autonomous` again
to switch back to the safe read-only tools.

---

## How It Works

```
Your prompt
    │
    ▼
PlexCode (Ink TUI)
    │  Playwright (headless Chrome)
    ▼
perplexity.ai  ←──────────────────────────────────────────────┐
    │  Response stream                                          │
    ▼                                                           │
Detect <TOOL> tag?                                             │
    ├── Yes → executeTool() → [Tool Result] message ───────────┘
    └── No  → clean response → display in TUI
```

PlexCode parses the Perplexity DOM response, intercepts `<TOOL>` XML tags emitted by the model, executes the command locally (up to 4 iterations — 16 in autonomous mode), and feeds results back — all without any native function-calling API.

---

## Configuration

Settings are persisted via [`conf`](https://github.com/sindresorhus/conf) at `~/.config/plexcode/`:

| Setting | Description | Default |
|---------|-------------|---------|
| `defaultModel` | Model ID on startup | `sonar` |
| `defaultMode` | Search mode on startup | `default` |

---

## Requirements

- **Node.js** ≥ 18
- **Google Chrome** installed locally *(recommended — avoids bot detection)*
- A **Perplexity Pro** account

---

## Development

```bash
git clone https://github.com/efekurucay/plexcode
cd plexcode
npm install
npm run dev
```

```bash
npm run build   # compile TypeScript → dist/
```

### Project Structure

```
src/
├── cli.tsx              # CLI entry point (Commander)
├── app.tsx              # Main React/Ink app
├── types.ts             # Types, models, modes
├── theme.ts             # Color palette
├── components/
│   ├── Header.tsx
│   ├── MessageList.tsx
│   ├── Message.tsx
│   ├── InputArea.tsx
│   ├── Spinner.tsx
│   ├── ModelPicker.tsx
│   ├── ModePicker.tsx
│   └── LoginScreen.tsx
└── lib/
    ├── browser.ts       # Playwright engine + agentic loop
    ├── toolExecutor.ts  # Whitelisted local command runner
    ├── config.ts        # Persistent settings
    └── markdown.ts      # ANSI markdown renderer
```

---

## Known Limitations

| Limitation | Notes |
|------------|-------|
| Sequential requests | One request at a time (browser-based) |
| Selector fragility | Perplexity UI updates may break DOM parsing |
| Long context | Very deep threads may get truncated by Perplexity |
| Rate limits | Perplexity's own web rate limits still apply |
| ToS | Automating the web UI may violate Perplexity's ToS — personal use only |

---

## Contributing

PRs and issues are welcome! If Perplexity updates their UI and PlexCode breaks, the relevant selectors are in `src/lib/browser.ts`:

```typescript
const INPUT_SELECTORS = [
  "[role='textbox']",
  'textarea#ask-input',
  'textarea',
  "[contenteditable='true']",
];
```

Use Chrome DevTools on perplexity.ai to find updated selectors.

---

## License

[MIT](LICENSE) © [Efe Kurucay](https://github.com/efekurucay)

---

<div align="center">
  <sub>Built with ♥ using <a href="https://github.com/vadimdemedes/ink">Ink</a>, <a href="https://playwright.dev">Playwright</a>, and too much coffee.</sub>
</div>
