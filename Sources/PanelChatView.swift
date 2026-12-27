#if os(macOS)
import AppKit
import SwiftUI

/// The chat with Claude Code or Codex, laid out like the AI panel in LahLah OPC and LahLah Video: messages with
/// their activity ticks, and a composer with access, model, mic and Send.
struct PanelChatView: View {
    @ObservedObject var chat: PanelChat

    @ObservedObject private var panel = AgentPanelModel.shared
    @ObservedObject private var voice = LahLahVoiceLink.shared
    @ObservedObject private var note = VoiceNote.shared
    @State private var boxFocused = false
    @State private var boxHeight: CGFloat = 36
    /// Bumped to give the message box the keyboard.
    @State private var focusRequest = 0

    /// One-tap starts for an empty chat, after the operations in the library's `CLAUDE.md`. The app
    /// tells the agent which page is on screen (`VaultStore.noteViewing`), so "this page" works.
    private static let ideaGroups: [(title: String, ideas: [String])] = [
        ("Think about this page", [
            "Challenge the ideas on this page",
            "Take this page deeper: what is the structure behind it?",
            "What questions does this page leave open?",
        ]),
        ("Grow the wiki", [
            "Write the page this topic is missing most",
            "Find connections between my topics and link them",
            "Ingest the new sources in this topic",
        ]),
        ("Create something new", [
            "Spark new ideas from the gaps across my library",
            "Propose a theory from this topic, with a way to test it",
            "Turn this topic into an outline for a paper",
        ]),
    ]

    var body: some View {
        VStack(spacing: 0) {
            messages
            voiceStatus
            composer
        }
        .onAppear {
            focusRequest += 1
            // Holding the right ⌥ key talks to the agent (Whisper, on this Mac).
            note.installKeyMonitor()
            // Without LahLah Voice the mic uses Whisper too: get it ready for the first click.
            if !voice.isInstalled { note.prepare() }
        }
        .onChange(of: panel.chatFocus) { focusRequest += 1 }
    }

    // MARK: - Messages

    private var messages: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    if chat.thread.messages.isEmpty {
                        empty
                    } else {
                        ForEach(chat.thread.messages) { PanelMessageView(message: $0) }
                        // Between messages, e.g. while the wiki's agents work in the background.
                        if chat.running, chat.thread.messages.last?.live != true { WorkingLabel(text: "Still working…") }
                    }
                    Color.clear.frame(height: 1).id("end")
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .onChange(of: chat.thread.messages) { proxy.scrollTo("end", anchor: .bottom) }
            .onChange(of: chat.thread.id) { proxy.scrollTo("end", anchor: .bottom) }
            .onAppear { proxy.scrollTo("end", anchor: .bottom) }
        }
        .environment(\.openURL, OpenURLAction { url in
            // Links to library pages open in the app.
            guard let library = chat.workspace else { return .systemAction }
            let root = URL(fileURLWithPath: library, isDirectory: true)
            let file = url.scheme == nil ? URL(fileURLWithPath: url.path, relativeTo: root) : url
            guard file.isFileURL, file.standardizedFileURL.path.hasPrefix(root.standardizedFileURL.path + "/") else { return .systemAction }
            panel.openLocal?(file.standardizedFileURL)
            return .handled
        })
    }

    private var empty: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("What should we think about?")
                .font(.system(size: 14, weight: .bold))
                .accessibilityAddTraits(.isHeader)
            Text("Ask about the page on screen, or for a new one. \(chat.agent.title) writes in your library as you watch.")
                .font(.system(size: 12.5))
                .foregroundStyle(Theme.mutedInk)
                .fixedSize(horizontal: false, vertical: true)
            ForEach(Self.ideaGroups, id: \.title) { group in
                Text(group.title.uppercased())
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Theme.mutedInk)
                    .padding(.top, 8)
                    .accessibilityAddTraits(.isHeader)
                ForEach(group.ideas, id: \.self) { idea in
                    Button { chat.send(idea) } label: {
                        Text(idea)
                            .font(.system(size: 12.5))
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 8)
                            .background(Theme.card, in: RoundedRectangle(cornerRadius: 9))
                            .overlay(RoundedRectangle(cornerRadius: 9).strokeBorder(Theme.hairlineStrong))
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(idea)
                    .accessibilityHint("Sends this to \(chat.agent.title)")
                }
            }
        }
    }

    // MARK: - Voice

    /// What the built-in voice note is doing (right ⌥, or the mic without LahLah Voice).
    @ViewBuilder private var voiceStatus: some View {
        let text: String? = switch note.phase {
        case .idle: nil
        case .recording: note.locked ? "Listening… click the mic to send" : "Listening… release to send"
        case .transcribing: note.modelReady ? "Writing what you said…" : "Getting the speech model ready (first time downloads about 600 MB)…"
        case .message(let message): message
        }
        if let text = text ?? voice.notice {
            HStack(spacing: 8) {
                Text(text).font(.system(size: 12)).lineLimit(2)
                Spacer(minLength: 0)
                if note.phase == .recording {
                    Button("Cancel") { note.stop(send: false) }.buttonStyle(.link)
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
            .background(Theme.ember.opacity(0.16), in: RoundedRectangle(cornerRadius: 9))
            .padding(.horizontal, 10)
        }
    }

    // MARK: - Composer

    private var listening: Bool { voice.state == .listening || note.phase == .recording }

    private var composer: some View {
        VStack(spacing: 4) {
            ZStack(alignment: .topLeading) {
                if chat.draft.isEmpty {
                    Text(listening ? "Listening… say what you think" : voice.state == .working ? "Writing what you said…" : "Ask, argue, or describe a page to write")
                        .font(.system(size: 13.5))
                        .foregroundStyle(Theme.mutedInk)
                        .padding(.leading, 5)
                        .allowsHitTesting(false)
                }
                PromptBox(text: $chat.draft, height: $boxHeight, focused: $boxFocused,
                          focusRequest: focusRequest, submit: submit)
                    .frame(height: boxHeight)
                    .accessibilityLabel("Message to \(chat.agent.title)")
            }
            HStack(spacing: 6) {
                PanelChatMenus(chat: chat)
                Spacer(minLength: 0)
                mic
                sendButton
            }
        }
        .padding(.horizontal, 8)
        .padding(.top, 8)
        .padding(.bottom, 6)
        .background(Theme.card, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12)
            .strokeBorder(boxFocused || listening ? Theme.ember : Theme.hairlineStrong, lineWidth: boxFocused || listening ? 1.5 : 1))
        .padding(.horizontal, 10)
        .padding(.top, 8)
        .padding(.bottom, 10)
    }

    private var mic: some View {
        Button {
            focusRequest += 1
            if note.phase == .recording {
                note.stop(send: true)
            } else if voice.isInstalled {
                voice.toggleDictation()      // LahLah Voice types into the box.
            } else {
                note.start()
                note.locked = true
            }
        } label: {
            Image(systemName: listening ? "mic.fill" : voice.state == .working ? "ellipsis" : "mic")
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(listening ? Theme.onEmber : Theme.ink)
                .frame(width: 32, height: 32)
                .background(listening ? Theme.ember : Theme.card, in: Circle())
                .overlay(Circle().strokeBorder(Theme.ember, lineWidth: 1.5))
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help(voice.isInstalled ? "Speak with LahLah Voice. Click, talk, click again. Or hold right ⌥." : "Speak: click, talk, click again. Or hold right ⌥.")
        .accessibilityLabel("Speak to \(chat.agent.title)")
    }

    /// LahLah Video's `.btn.cta`, always solid so it is easy to find. With an empty box it does
    /// nothing; `.disabled` would fade it until it can barely be read.
    private var sendButton: some View {
        let ready = chat.running || !chat.draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        return Button {
            if chat.running { chat.stop() } else if ready { submit() }
        } label: {
            Text(chat.running ? "Stop" : "Send")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(chat.running ? Theme.background : Theme.onEmber)
                .padding(.horizontal, 16)
                .frame(height: 32)
                .background(chat.running ? Theme.ink : Theme.ember, in: RoundedRectangle(cornerRadius: 9))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(chat.running ? "Stop the agent" : ready ? "Send (Return)" : "Type a message first")
        .accessibilityLabel(chat.running ? "Stop the agent" : "Send")
    }

    private func submit() {
        guard !chat.running else { return }
        let text = chat.draft
        chat.draft = ""
        chat.send(text)
    }
}

private struct WorkingLabel: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.system(size: 13))
            .foregroundStyle(Theme.mutedInk)
            .phaseAnimator([1.0, 0.45]) { view, opacity in view.opacity(opacity) }
                animation: { _ in .easeInOut(duration: 0.7) }
    }
}

/// "Full access" and the model: the composer's two quiet menus.
private struct PanelChatMenus: View {
    let chat: PanelChat
    @AppStorage(PanelChat.accessKey) private var access = PanelChatAccess.full.rawValue
    @AppStorage private var model: String

    init(chat: PanelChat) {
        self.chat = chat
        _model = AppStorage(wrappedValue: chat.models[0].id, chat.modelKey)
    }

    var body: some View {
        HStack(spacing: 10) {
            Picker("What the agent may do", selection: $access) {
                ForEach(PanelChatAccess.allCases) { Text($0.title).tag($0.rawValue) }
            }
            .help("Full access runs commands and changes files without asking. Ask only reads and answers.")
            Picker("Model", selection: $model) {
                ForEach(chat.models, id: \.id) { Text($0.title).tag($0.id) }
            }
            .help("Which model answers")
        }
        .labelsHidden()
        .pickerStyle(.menu)
        .buttonStyle(.borderless)
        .controlSize(.small)
        .fixedSize()
        .tint(Theme.mutedInk)
    }
}

private struct PanelMessageView: View {
    let message: PanelChatMessage

    var body: some View {
        switch message.role {
        case .user:
            Text(message.text)
                .font(.system(size: 13))
                .textSelection(.enabled)
                .padding(.horizontal, 11)
                .padding(.vertical, 7)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding(.leading, 36)
        case .error:
            Text(message.text)
                .font(.system(size: 13))
                .foregroundStyle(Theme.danger)
                .textSelection(.enabled)
                .padding(.horizontal, 11)
                .padding(.vertical, 8)
                .background(Theme.dangerSoft, in: RoundedRectangle(cornerRadius: 9))
        case .agent:
            VStack(alignment: .leading, spacing: 2) {
                ForEach(Array(message.steps.enumerated()), id: \.offset) { index, step in
                    let now = message.live && index == message.steps.count - 1 && message.text.isEmpty
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Image(systemName: now ? "sparkle" : "checkmark")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(now ? Theme.accent : Theme.ok)
                            .frame(width: 13)
                        Text(step)
                            .font(.system(size: 12))
                            .foregroundStyle(now ? Theme.ink : Theme.mutedInk)
                    }
                }
                if !message.text.isEmpty {
                    ReplyText(text: message.text)
                        .padding(.top, message.steps.isEmpty ? 0 : 4)
                } else if message.live, message.steps.isEmpty {
                    WorkingLabel(text: "Thinking…")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// A reply's Markdown (headings, lists, code, tables), at the panel's size.
private struct ReplyText: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(MarkdownParser.parse(text).enumerated()), id: \.offset) { _, block in
                view(for: block)
            }
        }
        .font(.system(size: 13))
        .lineSpacing(3)
        .textSelection(.enabled)
    }

    @ViewBuilder private func view(for block: MarkdownBlock) -> some View {
        switch block {
        case .heading(let level, let text):
            Text(Self.rich(text)).font(.system(size: level <= 2 ? 15 : 13.5, weight: .bold)).padding(.top, 4)
        case .paragraph(let text):
            Text(Self.rich(text))
        case .bulleted(let items):
            list(items.map { ("•", $0) })
        case .numbered(let items):
            list(items.enumerated().map { ("\($0.offset + 1).", $0.element) })
        case .checklist(let items):
            list(items.map { ($0.done ? "☑" : "☐", $0.text) })
        case .code(_, let code):
            ScrollView(.horizontal, showsIndicators: false) {
                Text(code).font(.system(size: 12, design: .monospaced)).padding(10)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: 9))
        case .quote(let text):
            Text(Self.rich(text))
                .foregroundStyle(Theme.mutedInk)
                .padding(.leading, 10)
                .overlay(alignment: .leading) { Theme.ember.frame(width: 2) }
        case .table(let headers, let rows):
            Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 12, verticalSpacing: 6) {
                GridRow { ForEach(headers.indices, id: \.self) { Text(Self.rich(headers[$0])).fontWeight(.semibold) } }
                ForEach(rows.indices, id: \.self) { row in
                    Theme.hairline.frame(height: 1)
                    GridRow { ForEach(rows[row].indices, id: \.self) { Text(Self.rich(rows[row][$0])) } }
                }
            }
            .font(.system(size: 12))
        case .image(let alt, let source):
            Text(alt.isEmpty ? source : alt).foregroundStyle(Theme.mutedInk)
        case .rule:
            Theme.hairline.frame(height: 1)
        }
    }

    private func list(_ items: [(mark: String, text: String)]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(items.indices, id: \.self) { index in
                HStack(alignment: .firstTextBaseline, spacing: 7) {
                    Text(items[index].mark).foregroundStyle(Theme.accent).monospacedDigit()
                    Text(Self.rich(items[index].text))
                }
            }
        }
    }

    /// Bold, code and links; line breaks kept as written.
    private static func rich(_ text: String) -> AttributedString {
        (try? AttributedString(markdown: text, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)))
            ?? AttributedString(text)
    }
}

// MARK: - The message box

/// A growing text box (Return sends, ⇧Return adds a line). An AppKit view, so LahLah Voice can
/// paste into it and pasted screenshots or dropped files become paths the agent can open.
private struct PromptBox: NSViewRepresentable {
    @Binding var text: String
    @Binding var height: CGFloat
    @Binding var focused: Bool
    var focusRequest: Int
    var submit: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeNSView(context: Context) -> NSScrollView {
        let view = PromptTextView()
        view.delegate = context.coordinator
        view.font = .systemFont(ofSize: 13.5)
        view.textColor = NSColor(Theme.ink)
        view.insertionPointColor = NSColor(Theme.ember)
        view.drawsBackground = false
        view.isRichText = false
        view.allowsUndo = true
        view.textContainerInset = .zero
        view.isVerticallyResizable = true
        view.autoresizingMask = .width
        view.textContainer?.widthTracksTextView = true
        view.onFocus = { [coordinator = context.coordinator] in coordinator.setFocused($0) }
        let scroll = NSScrollView()
        scroll.drawsBackground = false
        scroll.hasVerticalScroller = false
        scroll.documentView = view
        return scroll
    }

    func updateNSView(_ scroll: NSScrollView, context: Context) {
        context.coordinator.parent = self
        guard let view = scroll.documentView as? PromptTextView else { return }
        if view.string != text { view.string = text }
        context.coordinator.measure(view)
        if context.coordinator.focusRequest != focusRequest {
            context.coordinator.focusRequest = focusRequest
            DispatchQueue.main.async { view.window?.makeFirstResponder(view) }
        }
    }

    final class Coordinator: NSObject, NSTextViewDelegate {
        var parent: PromptBox
        var focusRequest = 0

        init(_ parent: PromptBox) { self.parent = parent }

        func textDidChange(_ notification: Notification) {
            guard let view = notification.object as? NSTextView else { return }
            parent.text = view.string
            measure(view)
        }

        func textView(_ view: NSTextView, doCommandBy selector: Selector) -> Bool {
            guard selector == #selector(NSResponder.insertNewline(_:)),
                  NSApp.currentEvent?.modifierFlags.contains(.shift) != true, !view.hasMarkedText() else { return false }
            parent.submit()
            return true
        }

        func setFocused(_ focused: Bool) {
            DispatchQueue.main.async { self.parent.focused = focused }
        }

        /// Two lines tall at least, seven at most.
        func measure(_ view: NSTextView) {
            guard let container = view.textContainer, let layout = view.layoutManager else { return }
            layout.ensureLayout(for: container)
            let wanted = min(max(layout.usedRect(for: container).height.rounded(.up), 36), 130)
            guard wanted != parent.height else { return }
            DispatchQueue.main.async { self.parent.height = wanted }
        }
    }
}

private final class PromptTextView: NSTextView {
    var onFocus: ((Bool) -> Void)?

    override func becomeFirstResponder() -> Bool {
        let accepted = super.becomeFirstResponder()
        if accepted { onFocus?(true) }
        return accepted
    }

    override func resignFirstResponder() -> Bool {
        let resigned = super.resignFirstResponder()
        if resigned { onFocus?(false) }
        return resigned
    }

    override func paste(_ sender: Any?) {
        if let paths = AgentTerminalView.pastedPaths(from: .general) {
            insertText(paths, replacementRange: selectedRange())
        } else {
            pasteAsPlainText(sender)
        }
    }
}
#endif
