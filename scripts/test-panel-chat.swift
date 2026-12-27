// The AI assistant's chat: reading Claude Code / Codex output, and the arguments for a turn.
// Run: xcrun swiftc -parse-as-library Sources/PanelChatStream.swift scripts/test-panel-chat.swift -o /tmp/wiki-panel-chat-tests && /tmp/wiki-panel-chat-tests
import Foundation

@main
struct PanelChatTests {
    static var failures = 0
    static func check(_ ok: Bool, _ name: String) {
        if !ok { failures += 1; print("FAIL: \(name)") }
    }

    static func main() {
        // The lead answers, waits for a background agent, then answers again.
        var turn = PanelChatTurn(messages: [PanelChatMessage(role: .user, text: "challenge this page")])
        for line in [
            #"{"type":"system","subtype":"init","session_id":"abc-1"}"#,
            #"{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"On "}}}"#,
            #"{"type":"assistant","message":{"content":[{"type":"text","text":"On it."}]}}"#,
            #"{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Agent","input":{"subagent_type":"wiki-critic","description":"Question the claim"}}]}}"#,
            #"{"type":"assistant","parent_tool_use_id":"t1","message":{"content":[{"type":"text","text":"sub-agent"}]}}"#,
            #"{"type":"result","subtype":"success","session_id":"abc-1","result":"On it."}"#,
            #"{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Edit","input":{"file_path":"/lib/Algebra/01 Groups/index.html"}}]}}"#,
            #"{"type":"assistant","message":{"content":[{"type":"text","text":"The claim needs a fix."}]}}"#,
            #"{"type":"result","subtype":"success","session_id":"abc-1"}"#,
        ] { PanelChatStream.claude(line).forEach { turn.apply($0) } }
        check(!turn.finished, "a good result does not end the turn")
        turn.apply(.done(ok: true, error: nil))
        check(turn.session == "abc-1" && turn.finished, "session kept, turn finished on exit")
        check(turn.messages.map(\.text) == ["challenge this page", "On it.", "The claim needs a fix."], "bubbles: \(turn.messages.map(\.text))")
        check(turn.messages.last?.steps == ["Asking wiki-critic: Question the claim", "Writing 01 Groups"], "steps: \(turn.messages.last?.steps ?? [])")
        check(!turn.messages.contains { $0.live }, "nothing left live")

        var limited = PanelChatTurn(messages: [])
        PanelChatStream.claude(#"{"type":"result","subtype":"success","is_error":true,"result":"Usage limit reached"}"#).forEach { limited.apply($0) }
        check(limited.finished && limited.messages.map(\.text) == ["Usage limit reached"], "an error result ends the turn")

        var codex = PanelChatTurn(messages: [])
        for line in [
            #"{"type":"thread.started","thread_id":"01a-2"}"#,
            #"{"type":"item.started","item":{"type":"command_execution","command":"ls"}}"#,
            #"{"type":"item.completed","item":{"type":"agent_message","text":"Done."}}"#,
            #"{"type":"turn.completed"}"#,
        ] { PanelChatStream.codex(line).forEach { codex.apply($0) } }
        check(codex.finished && codex.session == "01a-2" && codex.messages.map(\.text) == ["Done."], "codex turn")
        check(codex.messages.first?.steps == ["Running: ls"], "codex step")

        check(PanelChatStream.stepLabel("Bash", ["command": "cd /x && ls", "description": "List topics"]) == "List topics", "command purpose")
        check(PanelChatStream.stepLabel("Bash", ["command": "/bin/zsh -lc \"ls -la\""]) == "Running: ls -la\"", "codex shell wrapper")

        let full = PanelChatStream.arguments(claude: true, access: .full, model: "claude-opus-5-5", effort: "high", session: "abc-1")
        check(full.contains("bypassPermissions") && full.suffix(6) == ["--model", "claude-opus-5-5", "--effort", "high", "--resume", "abc-1"], "claude arguments: \(full)")
        let ask = PanelChatStream.arguments(claude: true, access: .ask, model: "", session: "--evil")
        check(!ask.contains("bypassPermissions") && !ask.contains("--resume") && ask.contains("Read,Glob,Grep"), "ask only: \(ask)")
        let codexAsk = PanelChatStream.arguments(claude: false, access: .ask, model: "", session: nil)
        check(codexAsk.contains(#"sandbox_mode="read-only""#) && !codexAsk.contains { $0.hasPrefix("model=") }, "codex ask only")

        print(failures == 0 ? "All panel chat tests passed" : "\(failures) failed")
        exit(failures == 0 ? 0 : 1)
    }
}
