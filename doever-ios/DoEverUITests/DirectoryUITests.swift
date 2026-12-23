import XCTest

@MainActor
final class DirectoryUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() {
        super.setUp()
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN", "-stars", ""]
        app.launch()
    }

    func testFavoriteAndSearch() {
        app.buttons["star.qr"].tap()
        app.buttons["收藏"].tap()
        XCTAssertTrue(app.buttons["tool.qr"].exists)
        XCTAssertFalse(app.buttons["tool.voice"].exists)
        app.buttons["star.qr"].tap()
        app.buttons["全部"].tap()
        app.buttons["搜索工具"].tap()
        app.textFields["搜索工具或用途"].typeText("wifi")
        XCTAssertTrue(app.buttons["tool.qr"].exists)
        XCTAssertFalse(app.buttons["tool.voice"].exists)
        app.buttons["取消"].tap()
        app.buttons["tool.qr"].tap()
        let field = app.descendants(matching: .any)["qr.input"]
        field.tap()
        field.typeText("DoEver")
        XCTAssertTrue(app.images["qr.output"].waitForExistence(timeout: 3))
    }

    func testUnitPicker() {
        app.buttons["tool.convert"].tap()
        let unit = app.buttons["输入单位"]
        unit.tap()
        app.buttons["取消"].tap()
        XCTAssertTrue((unit.value as? String)?.contains("厘米") == true)
        unit.tap()
        app.buttons["km · 千米"].tap()
        XCTAssertTrue((unit.value as? String)?.contains("千米") == true)
        app.buttons["32°F"].tap()
        XCTAssertTrue((unit.value as? String)?.contains("华氏度") == true)
    }

    func testWorldAndProfile() {
        app.buttons["tool.time"].tap()
        XCTAssertTrue(app.staticTexts["北京"].waitForExistence(timeout: 3))
        app.sliders.firstMatch.adjust(toNormalizedSliderPosition: 0.8)
        app.buttons["回到现在"].tap()
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["最近"].tap()
        XCTAssertTrue(app.buttons["tool.time"].exists)
        app.tabBars.buttons["我的"].tap()
        app.buttons["连接个人访问码"].tap()
        XCTAssertFalse(app.buttons["验证并连接"].isEnabled)
    }

    func testCloudAuthorizationSettings() {
        app.tabBars.buttons["我的"].tap()
        app.buttons["云端数据授权"].tap()
        let reading = app.switches["consent.reading"]
        let ledger = app.switches["consent.ledger"]
        XCTAssertTrue(reading.waitForExistence(timeout: 4))
        XCTAssertTrue(app.switches["consent.transcription"].exists)
        let previous = reading.value as? String
        let other = ledger.value as? String
        reading.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
        XCTAssertNotEqual(reading.value as? String, previous)
        XCTAssertEqual(ledger.value as? String, other)
        reading.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
        XCTAssertEqual(reading.value as? String, previous)
    }

    func testPhotoTools() {
        app.buttons["tool.compress"].tap()
        app.buttons["固定画质"].tap()
        XCTAssertTrue(app.sliders.firstMatch.waitForExistence(timeout: 3))
        app.buttons["体积上限"].tap()
        XCTAssertTrue(app.textFields["体积上限 KB"].exists)
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["tool.id-photo"].tap()
        XCTAssertTrue(app.staticTexts["295 × 413 px"].waitForExistence(timeout: 4))
        app.segmentedControls.buttons.element(boundBy: 1).tap()
        XCTAssertTrue(app.images["六寸排版预览"].waitForExistence(timeout: 6))
    }
}
