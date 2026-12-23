import XCTest

@MainActor
final class PersonalUITests: XCTestCase {
    private let app = XCUIApplication()

    private func open(_ slug: String) {
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN", "-useList", "NO"]
        app.launch()
        tap(app.buttons["tool." + slug])
    }

    private func tap(_ element: XCUIElement) {
        for _ in 0..<4 {
            if element.waitForExistence(timeout: 1), element.isHittable {
                element.tap()
                return
            }
            app.swipeUp()
        }
        XCTFail("未找到可点击的控件 \(element)")
    }

    private func enter(_ text: String, in field: XCUIElement) {
        tap(field)
        field.typeText(text)
    }

    private func row(_ title: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label CONTAINS %@ AND NOT label BEGINSWITH '复制'", title)).firstMatch
    }

    private func verifyPersistence(_ slug: String, title: String, delete: String) {
        tap(app.buttons["保存"])
        XCTAssertTrue(row(title).waitForExistence(timeout: 5))
        app.terminate()
        open(slug)
        tap(row(title))
        tap(app.buttons[delete])
        tap(app.buttons["删除"])
        XCTAssertTrue(row(title).waitForNonExistence(timeout: 5))
    }

    func testLedgerManualEntry() {
        let title = "TX" + String(UUID().uuidString.prefix(8))
        open("ledger")
        tap(app.buttons["手动记账"])
        enter(title, in: app.textFields["名称，如早餐"])
        enter("9.9", in: app.textFields["0.00"])
        verifyPersistence("ledger", title: title, delete: "删除记录")
    }

    func testInventoryManualEntry() {
        let title = "IT" + String(UUID().uuidString.prefix(8))
        open("inventory")
        tap(app.buttons["收纳"])
        let name = app.textViews.firstMatch
        enter(title, in: name.waitForExistence(timeout: 2) ? name : app.textFields.firstMatch)
        enter("Box11", in: app.textFields["具体位置，如文件柜第二层"])
        verifyPersistence("inventory", title: title, delete: "删除物品")
    }
}
