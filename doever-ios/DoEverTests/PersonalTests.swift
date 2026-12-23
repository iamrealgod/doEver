import XCTest
@testable import DoEver

final class PersonalTests: XCTestCase {
    func testMoney() throws {
        XCTAssertEqual(Money.format(try Money.cents("0.10") + Money.cents("0.20")), "0.30")
        XCTAssertEqual(Money.format(try Money.cents("99999999.99")), "99999999.99")
        for invalid in ["-1", "0", "00.00", "100000000", "1.299", "2e3", "."] {
            XCTAssertThrowsError(try Money.cents(invalid))
        }
    }

    func testLedgerReplyAndUpdate() throws {
        let bytes = Data("""
            {"actions":[
                {"op":"add","amount":"10","kind":"expense","title":"早餐","category":"餐饮","date":"2024-01-02"},
                {"op":"add","amount":"6","kind":"expense","title":"牙膏","category":"日用","date":"2024-01-02"},
                {"op":"add","amount":"9.9","kind":"expense","title":"咖啡","category":"餐饮","date":"2024-01-02"},
                {"op":"add","amount":"16","kind":"expense","title":"香烟","category":"其他","date":"2023-12-31"}
            ]}
            """.utf8)
        let reply = try JSONDecoder().decode(LedgerEntry.Reply.self, from: bytes)
        let rows = try reply.applying(to: [])
        XCTAssertEqual(Money.Totals(rows).expense, 4190)
        XCTAssertEqual(rows.filter { $0.matches("餐饮") }.count, 2)
        let patch = LedgerEntry.Reply(actions: [.init(op: "updateLast", amount: "20")])
        let updated = try patch.applying(to: rows)
        XCTAssertEqual(updated.first?.title, "香烟")
        XCTAssertEqual(updated.first?.id, rows.first?.id)
        XCTAssertEqual(Money.Totals(updated).balance, -4590)
        XCTAssertThrowsError(try patch.applying(to: []))
        var bad = reply
        bad.actions[2].date = "2024-02-31"
        XCTAssertThrowsError(try bad.applying(to: rows))
    }

    func testSpokenLocation() throws {
        for (input, names, room, spot) in [
            ("在梳妆台抽屉存了身份证和护照；", "身份证、护照", "", "梳妆台抽屉"),
            ("主卧的一个抽屉存了钥匙。", "钥匙", "主卧", "抽屉"),
            ("在主卧的第一个抽屉里，我放了身份证。", "身份证", "主卧", "第一个抽屉"),
            ("客厅，电视柜左边第三层，有电池、充电器，还有U盘。", "电池、充电器、U盘", "客厅", "电视柜左边第三层"),
            ("书房的书架上放着一本词典。", "词典", "书房", "书架上"),
            ("我刚刚在书房书架，第三层，存放手机和平板", "手机、平板", "书房", "书架第三层"),
            ("书房抽屉里有有线耳机", "有线耳机", "书房", "抽屉"),
            ("把一张银行卡和一本护照一起收进书房保险箱。", "银行卡、护照", "书房", "保险箱"),
            ("和田玉手镯和和其正放在收纳箱。", "和田玉手镯、和其正", "", "收纳箱"),
            ("备用钥匙放到一楼客厅电视柜下面了", "备用钥匙", "一楼客厅", "电视柜下面")
        ] {
            let parsed = try InventorySentence.parse(input)
            XCTAssertEqual(parsed.name, names, input)
            XCTAssertEqual(parsed.room, room, input)
            XCTAssertEqual(parsed.spot, spot, input)
        }
        for invalid in ["钥匙在衣柜、床头柜", "钥匙在主卧抽屉里，护照在客厅茶几上", "身份证在哪里", "钥匙在主卧", "放在抽屉里"] {
            XCTAssertThrowsError(try InventorySentence.parse(invalid), invalid)
        }
        XCTAssertEqual(StoredItem.spokenQuery("帮我找一下我的护照在哪里？"), "护照")
    }

    func testInventorySearchMoveAndDuplicates() throws {
        let draft = InventoryDraft(item: StoredItem(name: "电池、U 盘", room: "书房", spot: "抽屉", note: "数码"))
        let rows = try draft.applying(to: [])
        XCTAssertEqual(StoredItem.search(rows, query: "数码 u", room: "书房").count, 1)
        let move = InventoryDraft(item: StoredItem(room: "客厅", spot: "柜子"), moving: rows)
        let moved = try move.applying(to: rows)
        XCTAssertEqual(moved.map(\.address), ["客厅 → 柜子", "客厅 → 柜子"])
        XCTAssertEqual(moved.map(\.id), rows.map(\.id))
        XCTAssertThrowsError(try move.applying(to: rows + [StoredItem(name: "u  盘", room: "客厅", spot: "柜子")]))
        XCTAssertThrowsError(try draft.applying(to: rows))
    }

    func testLocalRecordsUndoStaleWriteAndUnreadableData() throws {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        var records = LocalRecords<StoredItem>(directory: folder)
        records.load()
        var stale = records
        let id = UUID()
        let image = records.photoURL(id)
        let draft = InventoryDraft(item: StoredItem(name: "护照、钥匙", spot: "柜子", photo: id), photoData: Data([42]))
        try records.commit(draft, delete: false)
        XCTAssertEqual(records.rows.first?.room, "未分房间")
        XCTAssertThrowsError(try stale.save([], message: ""))
        let first = try XCTUnwrap(records.rows.first)
        try records.commit(InventoryDraft(item: first, editing: true), delete: true)
        try records.undo()
        records.removeUnusedPhotos()
        records.load()
        XCTAssertEqual(records.rows.count, 2)
        XCTAssertEqual(try Data(contentsOf: image), Data([42]))
        for row in records.rows {
            try records.commit(InventoryDraft(item: row, editing: true), delete: true)
            XCTAssertTrue(FileManager.default.fileExists(atPath: image.path))
        }
        try records.releaseUndo()
        records.removeUnusedPhotos()
        XCTAssertFalse(FileManager.default.fileExists(atPath: image.path))
        let url = folder.appending(path: StoredItem.filename)
        try Data("broken".utf8).write(to: url)
        records.load()
        XCTAssertTrue(records.blocked)
        XCTAssertThrowsError(try records.save([], message: ""))
        XCTAssertEqual(try Data(contentsOf: url), Data("broken".utf8))
    }
}
