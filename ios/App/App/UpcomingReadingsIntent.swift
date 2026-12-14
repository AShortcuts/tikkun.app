import AppIntents
import TikkunSystem

@available(iOS 16.0, *)
struct UpcomingReadingsIntent: AppIntent {
    static let title: LocalizedStringResource = "Get Upcoming Readings"
    static let description = IntentDescription("Return 1 to 5 upcoming Torah readings with dates and verse references, including today. Uses the app’s calendar and reading preferences.")
    static let openAppWhenRun = false

    @Parameter(title: "Number of Readings", default: 1, inclusiveRange: (1, 5))
    var count: Int

    static var parameterSummary: some ParameterSummary {
        Summary("Get \(\.$count) upcoming readings")
    }

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let store = try PracticeStore.shared()
        let text = try ReadingSchedule.summary(count: count, israel: store.israel, allReadings: store.allReadings)
        return .result(value: text, dialog: "\(text)")
    }
}

@available(iOS 16.0, *)
struct TikkunShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: UpcomingReadingsIntent(), phrases: [
            "Get upcoming readings in \(.applicationName)",
            "What's the next reading in \(.applicationName)"
        ], shortTitle: "Upcoming Readings", systemImageName: "book")
    }
}
