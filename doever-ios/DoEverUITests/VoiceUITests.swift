import XCTest

final class VoiceUITests: XCTestCase {
    @MainActor
    func testLocalReading() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN"]
        app.launch()
        let tool = app.buttons["tool.voice"]
        XCTAssertTrue(tool.waitForExistence(timeout: 8))
        tool.tap()
        let play = app.buttons["voice.play"]
        XCTAssertTrue(play.waitForExistence(timeout: 6))
        XCTAssertFalse(play.isEnabled)
        app.buttons["填入示例"].tap()
        XCTAssertTrue(play.isEnabled)
        let second = app.buttons["voice.sentence.1"]
        if !second.isHittable { app.swipeUp() }
        XCTAssertTrue(second.waitForExistence(timeout: 3))
        XCTAssertTrue(second.label.contains("沿着小路"))
        second.tap()
        let stop = app.buttons["停止"]
        if app.alerts["朗读提示"].exists {
            XCTAssertTrue(app.alerts.staticTexts.containing(
                NSPredicate(format: "label CONTAINS %@", "未找到中文声音")
            ).firstMatch.exists)
            throw XCTSkip("模拟器未安装中文声音")
        }
        XCTAssertTrue(stop.waitForExistence(timeout: 3))
        stop.tap()
        XCTAssertEqual(play.label, "开始朗读")
    }
}
