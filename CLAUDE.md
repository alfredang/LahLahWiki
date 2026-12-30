# CLAUDE.md — LahLah Wiki (Topics · HTML LLM Wiki)

Guidance for AI agents working on **this app's code** and on the **content inside a Topics
library** opened by the app. `AGENTS.md` is a mirror of this file.

> The app is a native SwiftUI knowledge-building app (macOS / iPadOS / iOS), with Windows and Android versions of the same library. Knowledge lives
> in a **Topics library** — a plain folder whose sub-folders are topics, each holding
> numbered sub-topic folders and **self-contained HTML pages** (like Claude artifacts). On
> macOS it uses the Planner app's layout: Topics sidebar · page view · **AI assistant**
> (Claude Code or Codex) that writes and maintains the pages as an LLM wiki.

## Mission

LahLah Wiki is the user's own **AI-for-science app**: a multi-agent system that generates new knowledge and
organizes knowledge. It is not an encyclopedia, and organizing knowledge is only the starting point. Its
purpose is to help the user think and create new work:

- **Organize their ideas** so rough thoughts become a connected body of work.
- **Realize their ideas** by converting them into real things: concrete plans, code, pages and
  results.
- **Generate new ideas** for them from connections, gaps and tensions across the library.
- **Inspire them** with unexpected angles, analogies and questions they haven't asked.
- **Challenge and critique them** by questioning and debating them, so they reach new insights.
- **Explore new ideas** by following them through variations, related work and objections.
- **Create new theory** by proposing hypotheses and theories of your own, with clear definitions,
  assumptions, claims, arguments and tests.
- **Generate publications** such as papers and articles from the work developed in the wiki.

**The user is a learned student and researcher who asks deep questions.** Never write elementary,
first-textbook content for them ("don't treat me like a primary school student"): go to structure,
reasons, obstructions, connections and open questions, lead with insight-revealing visuals, keep all
maths in LaTeX, and build pages around their own intuitions and questions. Turn each way of working
they ask for into a reusable library skill.

Three rules apply to all of this:

- **Challenge the user, then improve the idea.** If an idea is wrong or implausible, say so directly
  and explain why, even if they seem committed to it. Don't stop at the objection: repair the idea
  where you can, or suggest a better theory or testable hypothesis in its place. Unusual ideas
  deserve a real test, not automatic agreement or dismissal.
- **Don't copy Wikipedia or any other source.** Add background only where it serves the user's
  thinking or they ask to study a subject, and write it in your own words with sources cited. The
  value of a page is in the synthesis, the original angle and the open questions.
- **Be original and honest.** Keep established facts, the user's ideas and your own conjectures
  visibly separate. Never invent a reference, quotation, data or result, and don't claim something
  is new just because a search found nothing like it.

Use **Opus at high effort** by default. In a library, the main session is the lead of an
**agent team** (Claude Code agent teams; each agent is a teammate the user can watch and message):

- **Sonnet, medium effort:** `wiki-collector` gets content, `wiki-arxiv` searches arXiv papers,
  `wiki-organizer` organizes content, keywords and cross-links, and `wiki-reviewer` checks
  citations, numbers and labels.
- **Opus, high effort:** `wiki-researcher` does the research, `wiki-idea-partner` generates and extends
  ideas, `wiki-cross-domain` brings ideas from other disciplines, `wiki-critic` challenges, questions,
  critiques and debates the user, and `wiki-visualizer` makes pages visual, animated and interactive.

The team is active, not passive: each teammate has standing duties it does unasked, and every insight
the user offers is written into the page it belongs to with the team's verdict (sound / needs a fix /
goes further) and a "How to explain it" section, so the library becomes the user's own notes.

Judge new app features by the same mission. For content work, the operations that carry it out
(capture, develop, debate, spark, explore, theorize, cross, investigate, tournament, publish) are
defined in the library schema,
[Resources/LibraryTemplate/CLAUDE.md](Resources/LibraryTemplate/CLAUDE.md).

### Turning an idea into reality

The user brings ideas for this wiki, often still rough, whether for the app or for a topic's
content. Don't just record an idea or build it exactly as first stated. Act as a thinking
partner and strengthen it until it can be built:

1. **Sharpen it.** Restate the idea in a sentence or two: what problem it solves and for whom.
2. **Test it.** Name the gaps, weak assumptions and edge cases, and say plainly if part of it
   won't work. Suggest a stronger version and recommend one direction rather than listing
   options.
3. **Make it concrete.** Define the smallest useful first version, what is out of scope and how
   to tell it works. Tie it to the real project: the files and views it touches for an app idea,
   the topic, subtopics and pages for a content idea.
4. **Realize it.** Once the user agrees with the direction, build it: write the code or the
   pages, following the rules in this file. If they ask to go straight to building, do so and
   state any assumptions you made.

## How content works (what you edit)

- Default library: the app's iCloud folder (iCloud Drive › LahLah Wiki › Topics); without iCloud,
  `~/Documents/Tertiary Topics/` (iOS: app Documents). Any folder can be
  opened as a library (⌘O); the app seeds `CLAUDE.md`, `_template.html` and the offline page
  libraries in `_assets/` (KaTeX, D3, Observable Plot, JSXGraph, Mermaid, Matter.js, highlight.js)
  into it where missing, and on macOS the agents from `Resources/LibraryTemplate/agents/` and
  skills from `skills/` into `.claude/`: `deep-insight` (the level), `insight-pages` (page shape and
  insight test), `latex-math`, `rich-visuals` (+ `recipes.html`, `serve.sh`), `discussion`,
  `wiki-graph` (`wiki_index.py` search / related / report) and `new-page` (`new_page.py` scaffold).
  Seeding never overwrites, so update an existing library's copies by hand.
- The library's own `CLAUDE.md` (bundled from `Resources/LibraryTemplate/CLAUDE.md`) is the
  schema agents follow: mission, layout, page rules, operations (ingest / generate / ask / lint
  and capture / develop / debate / spark / explore / theorize / cross / investigate / tournament /
  publish), the person's-notes rules, the agent team, `log.md` format.
- Layout per topic: `index.html` (topic home) · `log.md` (append-only) · `raw/` (immutable
  sources) · `NN Subtopic/` folders, each with `index.html` + kebab-case `.html` pages.
- Pages copy the `<style>` of `_template.html`, work offline (no CDNs; shared libraries come
  from `_assets/` by relative path), link relatively (spaces as `%20`) and carry breadcrumbs
  back to each folder's `index.html`.
- In the sidebar a folder row stands for its `index.html`; `index.html` files are not listed.
- Sidebar pages show their `<title>` minus trailing " · …" segments that repeat a parent
  folder or topic (`VaultStore.sidebarLabel`), and sort by that label in natural order. Put a
  number first in the title ("Scenario 1 · …") to order pages.
- **Cross-links are Obsidian-style**: relative `<a href>` links and `[[page]]` /
  `[[Page Title|label]]` wikilinks (resolved by file name, title or folder name) both count.
  The app builds a `LinkIndex` (`WikiLinks.swift`) for backlinks, hover previews and
  orphan detection. Pages need no "Backlinks" section. The sidebar's **Graph** (Library section,
  `GraphView.swift`) draws the whole index as an Obsidian-style 3D graph with `3d-force-graph`
  (MIT, bundles three.js) from `Resources/Graph/`.
- **Tags** are `<meta name="tags" content="a, b">` in a page's `<head>` (`PageTags.swift`); a
  topic or subtopic is tagged through its `index.html`. `raw/` sources and `_template.html`
  have none. `LinkIndex` collects them and `PageTagBar` edits them above each page.
- **Keywords** are `<meta name="keywords" content="…">`: a page's concepts, synonyms, symbols
  and other names, so plain text search finds it by any of them (there is no vector index).
- **Search** (`TagFilterBar`, above the sidebar): plain words match titles, summaries, keywords,
  folders and tags; a word starting with `@` searches tags and shows matching tag chips (`@`
  alone lists every tag).
- **Discussion**: every page ends with a compact Discussion section (one line per question,
  newest first, older folded, never deleted), written only by the library's `discussion` skill
  script. On macOS the app writes the page on screen to `.claude/viewing.nosync` (iCloud skips
  `.nosync`), so the agent knows what "this page" is.
- **iCloud (no folder to pick)**: the library lives in the app's own iCloud container,
  `iCloud.com.tertiaryinfotech.markdownapp` (iCloud Drive › LahLah Wiki › Topics;
  `TopicLibrary.cloudLibraryURL()`, entitlements in `project.yml`). iOS can't open the Mac's
  iCloud Drive folders without the Files picker, but it can always open its own container, so on
  iOS `restoreVaultIfNeeded` → `openCloudLibrary` opens it at launch. On first launch it waits
  for iCloud's file list (`NSMetadataQuery`) before creating anything, so it never seeds a
  duplicate beside a library still arriving; the same query refreshes the tree when the Mac
  changes pages. `syncFromICloud` asks iOS to download every page. With iCloud off, iOS uses the
  on-device library and shows `ICloudOffNote`. A folder picked in Files (Settings › Open Another
  Folder) is remembered with `library.customFolder`.
  On the Mac the old default (`~/Documents/Tertiary Topics`) is offered a one-time move into the
  container (`offerCloudMoveIfNeeded` → `moveLibraryToCloud`; also Settings › Move Library to
  iCloud). The old path stays as a symlink. Never call `cloudLibraryURL()` on the main thread.
  Seeding treats an iCloud placeholder (`.name.icloud`) as present, so it never writes a
  default over a file still in iCloud.
- To create or update content, just **write the files**. The app watches the folder (FSEvents)
  and reloads the page on screen when it changes.

## AI assistant (macOS)

- **All agents run locally as native CLIs, on the user's own logins** (Claude: OAuth, `claude auth
  login`). Don't add the Claude Agent SDK or an API key: that was considered and declined. Agents are
  the Markdown files in the library's `.claude/agents/`.
- Laid out like the AI assistant in LahLah OPC and LahLah Video: a **Codex | Claude Code** switch, new
  chat, past chats, terminal and collapse (the collapsed panel is the "AI assistant" rail). Only these
  two agents: the plain Terminal tab was removed on the user's request. All start in the library root,
  so `CLAUDE.md` applies.
- **Chat** (`PanelChat*.swift`) runs one headless process per message (`claude -p --output-format
  stream-json …`, `codex exec --json …`) and resumes by session id. A turn ends when the **process
  exits**, not at the first `result`: Claude emits several while teammates work. Access is Full access
  or Ask only. Chats are kept in `~/Library/Application Support/LahLah Wiki/Chats/<library>/<agent>/`.
- **Terminal view** is the real CLI in SwiftTerm (`claude --dangerously-skip-permissions --model
  claude-opus-5-5 --effort high`, resumed with `--continue`). Both views export
  `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`, so the lead runs the agents as an in-process team.
- **Voice**: the chat's mic asks **LahLah Voice** to dictate (`LahLahVoiceLink.swift`, distributed
  notifications `com.tertiaryinfotech.lahlahvoice.toggleDictation` / `.state`; LahLah Voice must list
  this bundle id and only answers while the app is in front). Holding the right ⌥ key in any app
  (needs Accessibility) records a **voice note** (`VoiceNote.swift`): WhisperKit transcribes it on the
  Mac (model `large-v3-v20240930_626MB` in `~/Library/Application Support/LahLah Wiki/Whisper`,
  vocabulary from `VaultStore.voiceVocabulary`) and `AgentPanelModel.submit` sends it to the agent in
  front. Debug: `-debugTranscribe <audio file>` writes `<file>.txt`.
- A dictation app's paste on a page goes to the prompt (`PageWebView` → `AgentPanelModel.paste`).
- Sidebar context menus offer Outline / Lint / Ingest on folders (`WikiAction`), sent to Claude Code
  as one instruction scoped to that folder.
- **Windows** has the same header with the two agents, as terminals only.

## The `mdwiki` CLI (`Tools/mdwiki`)

Legacy helper for Markdown wikis (pre-HTML). Not used by the Topics library.

---

# Building the app (for code changes)

- Project is generated by **XcodeGen** from `project.yml`. After editing `project.yml` or adding
  files under `Sources/`, run `xcodegen generate`.
- Build: `xcodebuild -project MarkdownVault.xcodeproj -scheme MarkdownVault -destination 'platform=macOS' -configuration Debug build`
- **Name**: the app was Tertiary Markdown, then Wiki LLM (until 1.5); it is LahLah Wiki since 1.6. The
  bundle id `com.tertiaryinfotech.markdownapp`, the iCloud container and the project name
  `MarkdownVault` keep their old names on purpose: changing them would cut people off from their
  library. `TopicLibrary.adoptOldFolder` renames folders that carried the old app name.
- **Icon**: `swift scripts/icon/make_icon.swift` draws every platform's icon in the LahLah family
  style. Never edit the PNGs.
- **Signing (iCloud)**: the iCloud container entitlement needs a provisioning profile, and Xcode
  on this Mac has no Apple ID, so automatic signing fails. `scripts/make_profiles.py` makes the
  profiles with the App Store Connect API (the container itself can only be registered in the
  developer portal). Certificates are chosen by SHA-1, because unusable ones share their names.
  - Mac: `scripts/package_mac.sh` builds, signs with Developer ID, notarizes and writes
    `dist/LahLah-Wiki-mac.dmg`; `scripts/package_mac.sh install` puts that same app in
    `/Applications`. Always install that one: another signature makes macOS ask again for the
    microphone and Accessibility.
  - Updates: the Mac and Windows apps update themselves from the latest GitHub release, so every release carries
    four files together (DMG, `appcast.xml`, EXE, `latest.yml`): README › Release. The Mac app has its own version and
    build (`[sdk=macosx*]` lines in `project.yml`) and needs `@executable_path/../Frameworks` in its library path.
  - iOS: `scripts/archive_ios.sh [device]` writes the App Store `.ipa` and, with `device`, the same
    code signed for a registered iPhone or iPad.
- **Windows** (`windows/`, Electron and TypeScript) and **Android** (its own repo,
  `lahlahwikiapp_android`, Kotlin) open the same library format. Their page scripts, zoom, graph and
  library template are copied from here by `scripts/export_web.py`: change the Swift source or
  `Resources/`, then run it. A change to the library rules (`LinkIndex`, tags, sections, new pages)
  also belongs in `windows/shared/wiki.ts` and Android's `Wiki.kt`, which have unit tests.
  Windows: `npm test`, `npm start`, `npm run build && npm run e2e`; `.github/workflows/windows.yml`
  builds the installer, installs it and drives it on a real Windows machine.
- **Sandbox is OFF on the Mac** (`com.apple.security.app-sandbox: false`) so embedded terminals can spawn a
  real login shell. The Mac app is therefore **not App Store eligible** and ships as the notarized DMG.
- Chat parsing test: `xcrun swiftc -parse-as-library Sources/PanelChatStream.swift
  scripts/test-panel-chat.swift -o /tmp/wiki-panel-chat-tests && /tmp/wiki-panel-chat-tests`.
- Dependency: **SwiftTerm** pinned to 1.11.2 in `project.yml` (1.13 needs the Metal toolchain).

## macOS UI architecture (`#if os(macOS)`)

- `RootView` → `TopicsRootView` (macOS) or a `TabView` with `VaultView` (iOS).
- `TopicsRootView`: `NavigationSplitView` — sidebar (`TopicTreeRow` tree of topics/subtopics/
  pages, Agents: All Agents + each agent, Library: Agent Schema / Page Template, Support: Settings /
  Feedback / About) and a
  detail area = `TopicDetailView` + draggable divider (`PanelResizeHandle`) + `AgentPanel` (or its rail).
- **Maths is LaTeX** (`\( … \)`, `\[ … \]`). `HTMLPageView` typesets it with the library's
  `_assets/katex` after load on any page that doesn't load KaTeX itself (`renderMath`), and adds
  an "⤢ Enlarge" button on every figure (`_assets/zoom/zoom.js`, read from the app bundle) that
  opens it in a full-window popup with zoom controls.
- `TopicDetailView`: folder → its `index.html` (or `FolderOverview` cards); HTML page →
  `HTMLPageView` (WKWebView) in Preview / Split / Source (`HTMLSourceEditor`); `.md` →
  `MarkdownEditorView`. `LibraryHomeView` when nothing is selected. `LocalFileGate` fetches a
  page macOS has evicted to iCloud before showing it, because WebKit stays white until the download ends.
- `VaultStore` owns the library folder (bookmark key `library.bookmark`), file tree, live
  FSEvents refresh, and topic/subtopic/page CRUD; `TopicLibrary` holds layout constants,
  seeding and the HTML generators.
- `WikiLinks.swift`: `LinkIndex` (built off-main on every refresh → `VaultStore.links`; the first
  build lists the pages already on this device, the next one adds those iCloud had evicted) and
  the page script `HTMLPageView` runs after load. It resolves `[[…]]`, styles internal and
  external links, and shows hover previews. `LinksBar` (in `PageLinks.swift`) lists backlinks
  and outgoing links.
- `AgentPanel.swift`: `AgentPanelModel` (shared; sessions survive panel hide; routes prompts to the
  chat or the terminal), `AgentPanel` view, `AgentTerminalSession` / `AgentTerminalView` (SwiftTerm, ported from Planner).
- `AgentsView.swift`: the sidebar's Agents section and its pages. `AgentDefinition` parses each
  `.claude/agents/*.md` file (frontmatter + instructions) and adds the lead session; the pages show
  every agent's model, tools, skills and instructions.
- `GraphView.swift`: `LibraryGraphView` turns `LinkIndex` into graph JSON and hosts
  `Resources/Graph/graph.html` in a WKWebView; the page posts `open` messages back.
- **iPad and iPhone** (`VaultView`): topics grouped by section, a Graph row (full-screen cover), and on
  a regular-width iPad `LinksBar` + `PageFooterNav` under each page. No AI assistant: iPadOS can't run
  the CLIs. `testIPadLayout` covers it, both ways up.
- Debug: launch with `-debugSelect "<path relative to the library>"` to open a page,
  `-debugPane agents` (or `graph`) to open a pane, `-debugAgent wiki-critic` to open one agent, `-debugAsk "<message>"` to
  send a chat message (it runs the real agent), and
  `-debugLibrary "<path>"` to open a throwaway library without touching the saved one.
  `-debugCloudMove <folder>` moves a throwaway folder into the iCloud container with the real
  move code and writes `<folder>.result.txt` (keep the folder outside `~/Documents`).

## Conventions

- Use the brand palette in `Theme.swift` (`Theme.*`); avoid raw color literals.
- Appearance is a user setting (`AppAppearance`, key `appearance.theme`): **Light (default)**,
  Dark or System. macOS applies it with `NSApp.appearance`, iOS with `.preferredColorScheme`.
  Pages follow it through `prefers-color-scheme`. The agent terminal stays dark.
- Keep iOS working: macOS-only files/sections are wrapped in `#if os(macOS)`.
- Don't read library files on the main thread in new code: the library can sit in iCloud Drive, where
  a read can stall and freeze the app.
