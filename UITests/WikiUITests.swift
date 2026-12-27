import XCTest

/// Uses the app the way a person does: taps topics, follows links in pages, opens each tab.
/// `scripts/ios_screenshots.sh` runs the screenshot test with the demo library.
final class WikiUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = false }

    private func tapTab(_ name: String) {
        // iPad shows its tabs at the top, outside `tabBars`.
        let button = app.buttons[name].firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 60), "\(name) tab")
        button.tap()
    }

    private func tapRow(_ name: String) {
        let row = app.staticTexts[name].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 90), "row \(name)")
        row.tap()
    }

    /// Text on the page on screen (a web view).
    private func page(_ text: String) -> XCUIElement {
        app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    private func followLink(_ text: String) {
        let link = app.webViews.links.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
        XCTAssertTrue(link.waitForExistence(timeout: 60), "link \(text)")
        link.tap()
    }

    func testReadsTheWelcomeTopicAndShowsLegalLinks() {
        app.launch()
        tapRow("Welcome to LahLah Wiki")
        XCTAssertTrue(page("A wiki you own").waitForExistence(timeout: 60))
        followLink("What is an LLM wiki")
        XCTAssertTrue(page("Knowledge compiled once").waitForExistence(timeout: 60))
        tapTab("About")
        XCTAssertTrue(app.staticTexts["LahLah Wiki"].firstMatch.waitForExistence(timeout: 30))
        for name in ["Privacy Policy", "Terms of Use"] {
            XCTAssertTrue(app.descendants(matching: .any)[name].firstMatch.waitForExistence(timeout: 30), name)
        }
        tapTab("Settings")
        XCTAssertTrue(app.staticTexts["Settings"].firstMatch.waitForExistence(timeout: 30))
        tapTab("Feedback")
        XCTAssertTrue(app.buttons["Send via WhatsApp"].waitForExistence(timeout: 30))
    }

    func testStoreScreenshots() throws {
        let environment = ProcessInfo.processInfo.environment
        guard let library = environment["DEMO_LIBRARY"], let output = environment["SHOTS"] else {
            throw XCTSkip("Run by scripts/ios_screenshots.sh")
        }
        func shot(_ number: Int) throws {
            Thread.sleep(forTimeInterval: 4)
            try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(output)-\(number).png"))
        }
        func start(_ appearance: String) {
            app.launchArguments = ["-debugLibrary", library, "-appearance.theme", appearance]
            app.launch()
            tapRow("Linear Algebra")
            XCTAssertTrue(page("Maps that respect addition").waitForExistence(timeout: 90))
        }
        start("light")
        try shot(2)
        followLink("Directions a map keeps")
        XCTAssertTrue(page("Most vectors turn").waitForExistence(timeout: 60))
        try shot(1)
        start("dark")
        followLink("The spectral theorem")
        XCTAssertTrue(page("A symmetric map is a sum").waitForExistence(timeout: 60))
        try shot(3)
        app.launchArguments = ["-debugLibrary", library, "-appearance.theme", "light"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Linear Algebra"].firstMatch.waitForExistence(timeout: 90))
        let search = app.textFields.firstMatch
        search.tap()
        search.typeText("eigen")
        XCTAssertEqual(search.value as? String, "eigen", "the search field keeps every letter")
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'results'")).firstMatch.waitForExistence(timeout: 30))
        try shot(4)
    }

    /// iPad: sections in the sidebar, links and next page under the page, the graph, and both ways up.
    func testIPadLayout() throws {
        let environment = ProcessInfo.processInfo.environment
        guard let library = environment["DEMO_LIBRARY"] else { throw XCTSkip("Run by scripts/ios_screenshots.sh") }
        try XCTSkipUnless(UIDevice.current.userInterfaceIdiom == .pad, "iPad only")
        defer { XCUIDevice.shared.orientation = .portrait }
        func shot(_ name: String) throws {
            guard let output = environment["LAYOUT_SHOTS"] else { return }
            Thread.sleep(forTimeInterval: 3)
            try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(output)-\(name).png"))
        }
        app.launchArguments = ["-debugLibrary", library, "-appearance.theme", "light"]
        app.launch()
        tapRow("Linear Algebra")
        XCTAssertTrue(app.staticTexts["Physics"].firstMatch.waitForExistence(timeout: 60), "Physics section")
        XCTAssertTrue(page("Maps that respect addition").waitForExistence(timeout: 60))
        for orientation in [UIDeviceOrientation.portrait, .landscapeLeft] {
            XCUIDevice.shared.orientation = orientation
            let next = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Next'")).firstMatch
            XCTAssertTrue(next.waitForExistence(timeout: 30) && next.isHittable, "next page")
            try shot(orientation == .portrait ? "portrait" : "landscape")
        }
        let links = app.buttons.matching(NSPredicate(format: "label CONTAINS 'outgoing'")).firstMatch
        links.tap()
        XCTAssertTrue(app.staticTexts["LINKS FROM THIS PAGE"].waitForExistence(timeout: 30))
        try shot("links")
        links.tap()
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Next'")).firstMatch.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Previous'")).firstMatch.waitForExistence(timeout: 30))
        app.buttons["Graph"].firstMatch.tap()
        XCTAssertTrue(app.webViews.staticTexts["Library graph"].waitForExistence(timeout: 60))
        try shot("graph")
        app.buttons["Done"].tap()
        XCTAssertTrue(app.buttons["Graph"].firstMatch.waitForExistence(timeout: 30))
    }
}
