# LahLah Wiki

<img src="Sources/Assets.xcassets/Logo.imageset/logo.png" alt="LahLah Wiki icon: a W of linked pages in an orange ring" width="96">

A wiki you own, for **Mac, Windows, iPhone, iPad and Android**. Knowledge lives in a **Topics
library**: a plain folder whose sub-folders are topics, each holding numbered subtopics and
self-contained **HTML pages** that can be visual, animated and interactive, with every formula in
LaTeX. On the Mac and on Windows, an **AI assistant** panel runs **Claude Code** or **Codex** on your
own login. Claude Code leads a **team of nine agents** that write and maintain those pages as an
[LLM wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): one that captures
your own intuitions, tests and extends them, and turns them into notes you can explain to others.

[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20iOS%20%7C%20iPadOS%20%7C%20Android-E8743B)](#download)
[![Swift](https://img.shields.io/badge/Swift-5-orange?logo=swift)](https://swift.org)
[![Electron](https://img.shields.io/badge/Windows-Electron%20%2B%20TypeScript-47848F?logo=electron&logoColor=white)](windows)
[![License](https://img.shields.io/badge/license-MIT-green)](#license)

Until version 1.5 this app was called Wiki LLM.

## Download

| Platform | Get it | Notes |
| --- | --- | --- |
| **Mac** | [**LahLah-Wiki-mac.dmg**](https://github.com/alfredang/lahlahwikiapp/releases/latest/download/LahLah-Wiki-mac.dmg) | macOS 14 or later, Apple silicon and Intel. Notarized by Apple. |
| **Windows** | [**LahLah-Wiki-windows.exe**](https://github.com/alfredang/lahlahwikiapp/releases/latest/download/LahLah-Wiki-windows.exe) | Windows 10 or 11, 64-bit. Not code-signed: see below. |
| **iPhone and iPad** | [**App Store**](https://apps.apple.com/app/id6782659815) | iOS and iPadOS 17 or later. |
| **Android** | [**lahlahwikiapp_android**](https://github.com/alfredang/lahlahwikiapp_android) | Android 8 or later. Not on Google Play yet. |

[![Latest version](https://img.shields.io/github/v/release/alfredang/LahLahWiki?label=latest%20version&color=e8743b)](https://github.com/alfredang/LahLahWiki/releases/latest)

**Updates:** From version 1.9.0, the Mac and Windows apps update themselves. A new version is put in place when you quit, or
straight away with **Restart to update**. Your version is shown in the window. Older versions do not have this, so
install the newest one once by hand.

**Windows SmartScreen** may say "Windows protected your PC", because the installer carries no
publisher certificate. If you downloaded it from this repository, choose **More info**, then **Run
anyway**. It installs for your user only and needs no administrator rights.

## Features

- 📚 **Topics library** — any folder can be a library. Topics, subtopics and pages are ordinary
  folders and `.html` files on disk, so nothing is locked into a proprietary store.
- 🌐 **Rich offline HTML pages** — pages copy one template, render offline and update on screen
  as soon as the file changes. Each library ships its own copies of KaTeX, D3, Observable Plot,
  JSXGraph, Mermaid, Matter.js and highlight.js in `_assets/`, for diagrams, animations, draggable
  constructions, simulations and charts. No CDNs.
- 💬 **AI assistant on the Mac** — chat with Claude Code or Codex beside the page. It knows which page
  you are reading, shows each step it takes, keeps past chats, and opens the real terminal when you
  want it.
- 🎙 **Talk to it** — the mic in the chat starts LahLah Voice. Or hold the right ⌥ key from any app,
  talk, and release to send: Whisper turns speech into text on your Mac, tuned to your library's
  vocabulary.
- 🔍 **Enlarge any figure** — every diagram and image has an Enlarge button that opens it in a
  full-window popup with zoom in/out, fit and pan.
- ∑ **LaTeX everywhere** — formulas are written as LaTeX and typeset by KaTeX; the app renders
  LaTeX on any page that contains it, even one that forgot to load KaTeX.
- 🔗 **Obsidian-style links** — relative links and `[[wikilinks]]`, with hover previews, backlinks
  and outgoing links computed by the app.
- 🕸 **3D graph view** — every page as a node and every link as an edge, coloured by topic, with
  bridges between topics drawn bold. Hover (or tap) to light up a page's neighbours and fly to it.
- 🔎 **Search** — plain words search titles, summaries, keywords and folders; `@word` searches tags
  (`@` alone lists them all).
- 🏷 **Tags and keywords** — stored in each page's own `<meta name="tags">` and
  `<meta name="keywords">`, so they stay with the files and plain text search finds a page by any
  of its names.
- 📝 **Markdown too** — `.md` files open in an Edit · Split · Preview editor with images, tables
  and interactive checklists.
- 🎨 **Light, Dark or System** appearance, which pages follow.
- ☁️ **iCloud library** — on a Mac, iPhone and iPad signed in to the same Apple ID, the same topics
  appear on each with no folder to pick.

### What each version has

| | Mac | Windows | iPhone, iPad | Android |
| --- | :---: | :---: | :---: | :---: |
| Topics, pages, links, backlinks, tags, search | ✓ | ✓ | ✓ | ✓ |
| LaTeX, diagrams and animations, offline | ✓ | ✓ | ✓ | ✓ |
| Create, edit, rename and delete | ✓ | ✓ | ✓ (page source: Markdown only) | ✓ |
| AI assistant with Claude Code and Codex | ✓ chat and terminal | ✓ terminal | | |
| 3D graph | ✓ | ✓ | ✓ | |
| Talk to the assistant | ✓ | | | |
| Library in iCloud | ✓ | | ✓ | |
| Import and export as ZIP | | | | ✓ |

A library is the same folder on all of them, so you can copy or sync it between devices however you like.

### 🖥 Mac and Windows: the AI assistant and the agent team

The right-hand panel switches between Codex and Claude Code. Both start in the library folder, so
Claude Code follows the library's `CLAUDE.md`. On the Mac it is a chat, with a button for the agent's
own terminal ([SwiftTerm](https://github.com/migueldeicaza/SwiftTerm)); on Windows it is the
terminal. iPhone and iPad can't run these command-line agents. Ask it in plain language, for example *Add a new topic
"Galois Theory"*, and the new topic appears in the sidebar. Sidebar menus offer one-click Outline,
Lint and Ingest, which type the instruction into Claude Code.

Claude Code starts with [agent teams](https://code.claude.com/docs/en/agent-teams) enabled, so the
main session leads the library's agents as teammates you can watch and message (↑/↓ and Enter under
the prompt). They run on your own Claude login; there is no API key.

| Agent | Job | Model |
| --- | --- | --- |
| Lead (main session) | Talks to you, writes original prose, runs the team | Opus |
| `wiki-researcher` | Research loop: hypotheses, tests, calculations | Opus |
| `wiki-idea-partner` | Generates and extends ideas | Opus |
| `wiki-cross-domain` | Brings ideas from other disciplines | Opus |
| `wiki-critic` | Challenges, questions and debates you | Opus |
| `wiki-visualizer` | Makes pages visual, animated and interactive | Opus |
| `wiki-collector` | Gathers content from the web and sources | Sonnet |
| `wiki-arxiv` | Searches arXiv papers | Sonnet |
| `wiki-reviewer` | Checks citations, numbers and labels | Sonnet |
| `wiki-organizer` | Files pages, tags, keywords and cross-links | Sonnet |

The team is active: each agent has standing duties it does unasked. Every intuition you offer goes
onto its page with the team's verdict (sound, needs a fix, or goes further), and concept pages end
with a "How to explain it" section, and every question you ask is kept in a compact Discussion
section at the bottom of its page. The Agents section of the sidebar shows every agent's
model, tools, skills and instructions.

> ⚠️ **On the Mac**, the assistant starts with **Full access**, in the library folder: it can change
> files and run commands without asking. Choose **Ask only** under the message box to stop it changing
> anything. Keep your library backed up. **On
> Windows**, it starts when you press the button, writes pages without asking and still asks before it
> runs commands.

## Screenshots

![LahLah Wiki on a Mac: topics on the left, an interactive page in the middle, the AI assistant on the right](screenshots/mac.png)

![LahLah Wiki on Windows: topics on the left, a page with a formula in the middle, the AI assistant on the right](screenshots/windows.png)

| iPhone — Page | iPhone — Dark | iPad — Page |
| --- | --- | --- |
| ![A wiki page on iPhone](screenshots/iphone-page.png) | ![A wiki page in dark appearance](screenshots/iphone-dark.png) | ![A wiki page on iPad](screenshots/ipad-page.png) |

## Tech Stack

| Area | Choice |
| --- | --- |
| Language | Swift 5 |
| UI | SwiftUI (multiplatform: iOS 17+ / macOS 14+); Electron and TypeScript on Windows; Kotlin and Jetpack Compose on Android |
| Pages | `WKWebView` with a page script for wikilinks, hover previews and KaTeX |
| Page libraries | KaTeX, D3, Observable Plot, JSXGraph, Mermaid, Matter.js, highlight.js (offline) |
| Speech | [WhisperKit](https://github.com/argmaxinc/argmax-oss-swift) (Whisper large-v3 turbo, on-device) |
| Graph view | [3d-force-graph](https://github.com/vasturiano/3d-force-graph) (MIT, bundles three.js) |
| Markdown | Custom dependency-free block parser with native SwiftUI rendering |
| Terminal | [SwiftTerm](https://github.com/migueldeicaza/SwiftTerm) 1.11.2 (macOS); [xterm.js](https://xtermjs.org) and [node-pty](https://github.com/microsoft/node-pty) (Windows) |
| Agents | [Claude Code](https://claude.com/claude-code) (agent teams) and Codex CLIs, installed separately |
| Project gen | [XcodeGen](https://github.com/yonaskolb/XcodeGen) (`project.yml`) |

## Architecture

```
Sources/
├─ MarkdownVaultApp.swift   # @main App + macOS menu commands
├─ RootView.swift           # macOS: TopicsRootView · iOS: TabView
├─ TopicsRootView.swift     # macOS: sidebar · page · AI assistant
├─ TopicDetailView.swift    # Folder overview, page view (Preview / Split / Source)
├─ PageLinks.swift          # Backlinks, outgoing links, previous and next page
├─ AgentPanel.swift         # AI assistant: agent switch, rail and terminal sessions
├─ PanelChat.swift          # Chat with an agent: runs its CLI, keeps past chats
├─ PanelChatStream.swift    # Reads the CLIs' JSON events
├─ PanelChatView.swift      # The chat on screen
├─ LahLahVoiceLink.swift    # The chat's mic: LahLah Voice dictation
├─ VoiceNote.swift          # Right ⌥ from any app: on-device speech to text
├─ AgentsView.swift         # Sidebar Agents section: each agent's model, tools, instructions
├─ GraphView.swift          # 3D graph of the library's links
├─ HTMLPageView.swift       # WKWebView page rendering
├─ HTMLSourceEditor.swift   # HTML source editing
├─ WikiLinks.swift          # LinkIndex: backlinks, wikilinks, hover previews
├─ PageTags.swift           # Reads and writes tags in a page's <meta>
├─ TagViews.swift           # Search field (@tag), tag chips and layout
├─ TopicLibrary.swift       # Library layout, seeding and HTML generators
├─ VaultStore.swift         # Open library, file tree, live refresh, CRUD
├─ FileNode.swift           # File/folder tree model
├─ VaultView.swift          # iOS library browser
├─ MarkdownEditorView.swift # Edit · Split · Preview for .md files
├─ MarkdownParser.swift     # GFM-ish block parser
├─ MarkdownPreview.swift    # Native Markdown rendering
├─ Platform.swift           # Platform helpers
├─ Theme.swift              # Brand palette and appearance setting
├─ FeedbackView.swift       # Feedback form
├─ AboutView.swift          # App and developer info
└─ SettingsView.swift       # Library and display preferences
Resources/
├─ Graph/                   # graph.html + 3d-force-graph for the graph view
└─ LibraryTemplate/         # Seeded into new libraries where missing:
   ├─ CLAUDE.md             #   the schema the agent team follows
   ├─ _template.html        #   the page template
   ├─ _assets/              #   offline page libraries (KaTeX, D3, JSXGraph, Mermaid…)
   ├─ agents/               #   the nine wiki-* agents → .claude/agents/
   └─ skills/               #   deep-insight, insight-pages, latex-math, rich-visuals,
                            #   discussion, wiki-graph, new-page → .claude/skills/
windows/                    # The Windows app: Electron main process, window, shared model, tests
scripts/                    # Icon, Mac DMG, iOS archive, signing profiles, copies for Windows and Android
Tools/mdwiki                # Legacy helper for Markdown wikis, not used by Topics libraries
```

## Getting Started

Requirements: **macOS 14+**, **Xcode 26+** and [XcodeGen](https://github.com/yonaskolb/XcodeGen)
(`brew install xcodegen`). The AI assistant also needs the
[Claude Code](https://claude.com/claude-code) CLI on your `PATH`.

```bash
git clone https://github.com/alfredang/lahlahwikiapp.git
cd lahlahwikiapp
xcodegen generate            # creates MarkdownVault.xcodeproj from project.yml
open MarkdownVault.xcodeproj # build & run for My Mac, an iPad or an iPhone
```

Or from the command line:

```bash
# macOS
xcodebuild -project MarkdownVault.xcodeproj -scheme MarkdownVault -destination 'platform=macOS' build
# iOS Simulator
xcodebuild -project MarkdownVault.xcodeproj -scheme MarkdownVault -destination 'generic/platform=iOS Simulator' build
```

The iCloud entitlement needs a provisioning profile of your own team; without one, build with
`CODE_SIGNING_ALLOWED=NO` for the simulator, or remove the iCloud keys from `project.yml`.

**Where the library is:** in iCloud Drive › LahLah Wiki › Topics on Apple devices. Without iCloud it is
`~/Documents/Tertiary Topics` on the Mac and the app's own folder on iPhone and iPad. On Windows it is
`Documents\LahLah Wiki`. Use ⌘O, or the folder path at the bottom left on Windows, to open any other
folder as a library.

> The Mac app runs **without the App Sandbox** so its terminals can start a real login shell. That is why
> it is a notarized download and not in the Mac App Store.

### Windows app

Needs Node.js 22 or later and Python 3 (to copy the shared page scripts).

```sh
cd windows
npm ci
npm test            # library rules and storage
npm start           # build and open the app
npm run e2e         # drive the built app: links, maths, editing, live reload, graph, sandbox, terminal
npm run dist:win    # release/LahLah-Wiki-windows.exe (run on Windows)
```

### Release

```bash
scripts/package_mac.sh                         # dist/LahLah-Wiki-mac.dmg and dist/appcast.xml
gh run download <run id> -R alfredang/lahlahwikiapp -n LahLah-Wiki-windows -D dist/windows   # from the green "Windows app" run of this commit
gh release create vX.Y.Z dist/LahLah-Wiki-mac.dmg dist/appcast.xml dist/windows/LahLah-Wiki-windows.exe dist/windows/latest.yml --latest --title "…" --notes "…"
```

Installed apps read `appcast.xml` (Mac, [Sparkle](https://sparkle-project.org)) and `latest.yml` (Windows,
electron-updater) from the latest release. **Always publish all four files together**, or the other computer's app
finds no updates. Raise the Mac version **and build number** in `project.yml` and `version` in
`windows/package.json`. The key that signs Mac updates is kept
outside this repository, in `~/.config/tertiary/updates/` on the release Mac (one key for the Mac apps, one for LahLah Video and LahLah Drama). Never commit or print them. Without the key, installed apps refuse every later update, so keep a backup.

### Pages on Windows

A wiki page can run scripts for its diagrams, so on Windows each page is shown in a sandboxed frame with
no network access and no way to reach files outside the library.

## How a library is laid out

```
<library>/
├─ CLAUDE.md          # Schema the agent team follows
├─ .claude/agents/    # The wiki-* agents
├─ .claude/skills/    # deep-insight, insight-pages, latex-math, rich-visuals, discussion, wiki-graph, new-page
├─ _template.html     # Template every page starts from
├─ _assets/           # Offline libraries pages load by relative path
└─ <Topic>/
   ├─ index.html      # Topic home
   ├─ log.md          # Append-only operations log
   ├─ raw/            # Immutable sources
   ├─ runs/           # Scripts and outputs behind computed results
   └─ 01 Subtopic/
      ├─ index.html
      └─ some-page.html
```

## Developer

**Tertiary Infotech Academy Pte Ltd** · [tertiaryinfotech.com](https://www.tertiaryinfotech.com) ·
[Privacy](https://www.tertiaryinfotech.com/privacy) · [Terms](https://www.tertiaryinfotech.com/terms)

## License

MIT. Bundled third-party libraries keep their own licenses (KaTeX, Mermaid, Matter.js,
3d-force-graph, marked, xterm.js, node-pty: MIT; D3, Observable Plot: ISC; JSXGraph: MIT or LGPL; highlight.js: BSD-3-Clause);
license files sit beside each library in `Resources/`.
