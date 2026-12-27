#if os(macOS)
import AppKit
import SwiftUI

/// Speaking to the agent with LahLah Voice, the Mac dictation app (like Wispr Flow).
///
/// LahLah Voice works in any app on its own: hold Fn, speak, and it pastes into the focused
/// field, which here is the chat's message box. The mic button is a visible way to do the same:
/// it focuses the box, then asks LahLah Voice to start or stop hands-free dictation over a
/// distributed notification. LahLah Voice only accepts it while this app is in front, and tells
/// us when it's listening so the button can show it.
@MainActor
final class LahLahVoiceLink: ObservableObject {
    static let shared = LahLahVoiceLink()

    enum State: String { case idle, listening, working }

    @Published private(set) var state: State = .idle

    /// Why nothing happened, when LahLah Voice stays silent.
    @Published private(set) var notice: String?

    private static let bundleID = "com.tertiaryinfotech.novavoice.mac"
    private static let toggle = Notification.Name("com.tertiaryinfotech.lahlahvoice.toggleDictation")
    private static let stateChanged = Notification.Name("com.tertiaryinfotech.lahlahvoice.state")
    private static let website = URL(string: "https://alfredang.github.io/lahlahvoiceapp/")!

    private init() {
        DistributedNotificationCenter.default().addObserver(
            forName: Self.stateChanged, object: nil, queue: .main
        ) { note in
            let state = (note.object as? String).flatMap(State.init(rawValue:)) ?? .idle
            MainActor.assumeIsolated { LahLahVoiceLink.shared.heard(state) }
        }
    }

    private func heard(_ state: State) {
        self.state = state
        if state != .idle { notice = nil }
    }

    /// LahLah Voice answers a start with its state. Silence means it is too old to know this app,
    /// or it has no microphone or Accessibility permission.
    private func expectAnswer() {
        guard state == .idle else { return }        // Pressed to stop: going idle is the answer.
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
            guard let self, self.state == .idle else { return }
            self.notice = "LahLah Voice did not answer. Open it and check it has Microphone and Accessibility permission, or hold right ⌥ to talk."
            DispatchQueue.main.asyncAfter(deadline: .now() + 8) { self.notice = nil }
        }
    }

    var isInstalled: Bool { NSWorkspace.shared.urlForApplication(withBundleIdentifier: Self.bundleID) != nil }

    /// Starts dictation, or finishes it and pastes the text. Opens LahLah Voice in the
    /// background first if it isn't running, and its website if it isn't installed.
    func toggleDictation() {
        if !NSRunningApplication.runningApplications(withBundleIdentifier: Self.bundleID).isEmpty {
            expectAnswer()
            Self.postToggle()
            return
        }
        guard let app = NSWorkspace.shared.urlForApplication(withBundleIdentifier: Self.bundleID) else {
            NSWorkspace.shared.open(Self.website)
            return
        }
        let configuration = NSWorkspace.OpenConfiguration()
        configuration.activates = false  // Keep this app in front: that's where the text goes.
        NSWorkspace.shared.openApplication(at: app, configuration: configuration) { _, error in
            guard error == nil else { return }
            // Give it a moment to start listening for the toggle.
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                LahLahVoiceLink.shared.expectAnswer()
                Self.postToggle()
            }
        }
    }

    private static func postToggle() {
        DistributedNotificationCenter.default().postNotificationName(
            toggle, object: nil, userInfo: nil, deliverImmediately: true)
    }
}
#endif
