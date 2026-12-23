import XCTest
@testable import DoEver

final class VoiceTests: XCTestCase {
    func testSentenceNavigation() {
        XCTAssertEqual(VoiceScript.sentences("  已完成 91.2%。\n你好！\n 下一句"), ["已完成 91.2%。", "你好！", "下一句"])
        XCTAssertTrue(VoiceScript.sentences("\n  ").isEmpty)
    }

    func testReadingSubstitutionIsLongestFirstAndNotRecursive() throws {
        let rows = [
            VoiceTerm(word: " DoEver ", reading: "Do Ever"),
            VoiceTerm(word: "Do", reading: "读"),
            VoiceTerm()
        ]
        let terms = VoiceTerm.decode(try VoiceTerm.encode(rows))
        XCTAssertEqual(terms.count, 2)
        XCTAssertEqual(VoiceTerm.pronounce("DoEver，Do", with: terms), "Do Ever，读")
        XCTAssertThrowsError(try VoiceTerm.encode(rows + [VoiceTerm(word: "Do", reading: "多")]))
        XCTAssertThrowsError(try VoiceTerm.encode([VoiceTerm(word: "abc")]))
        XCTAssertThrowsError(try VoiceTerm.encode([VoiceTerm(word: String(repeating: "字", count: 61), reading: "词")]))
        XCTAssertThrowsError(try VoiceTerm.encode((0...40).map { VoiceTerm(word: "\($0)", reading: "数字") }))
    }

    func testTXTImport() throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: url) }
        try Data("\u{feff}# 第一章".utf8).write(to: url)
        XCTAssertEqual(try VoiceScript.read(url), "# 第一章")
        try Data([255, 254]).write(to: url)
        XCTAssertThrowsError(try VoiceScript.read(url))
        try Data(repeating: 65, count: 16001).write(to: url)
        XCTAssertThrowsError(try VoiceScript.read(url))
    }

    func testCloudPayloadRespectsServerUTF16LimitAndSeparatesURLs() throws {
        let exact = String(repeating: "𠮷", count: 1000)
        let request = try VoiceRequest(source: exact, web: false, voiceID: "male_calm", terms: [:])
        XCTAssertEqual(request.text, exact)
        XCTAssertNil(request.url)
        XCTAssertThrowsError(try VoiceRequest(source: exact + "字", web: false, voiceID: "male_calm", terms: [:]))
        XCTAssertThrowsError(try VoiceRequest(source: " ", web: false, voiceID: "male_calm", terms: [:]))
        for source in ["file:///tmp/b", "https://u:p@example.com", "无效地址", "https://"] {
            XCTAssertThrowsError(try VoiceRequest(source: source, web: true, voiceID: "male_calm", terms: [:]))
        }
        let web = try VoiceRequest(source: " https://example.org/article ", web: true, voiceID: "female_soft", terms: [:])
        let payload = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(web)) as? [String: Any])
        XCTAssertNil(payload["text"])
        XCTAssertEqual(payload["url"] as? String, "https://example.org/article")
        XCTAssertEqual(payload["voiceId"] as? String, "female_soft")
    }

    func testHistoryResponseWithoutAudioURL() throws {
        let json = """
        {"id":"9007199254740993","title":"目录","status":"COMPLETED","progress":100,
         "audioUrl":null,"error":null,"text":"你好","voiceId":"male_calm","position":62.5,"duration":96,
         "bookmarked":true,"chapters":[{"title":"你好","start":0,"text":"你好"}],"waveform":[8,62,96]}
        """
        let item = try JSONDecoder().decode(VoiceJob.self, from: Data(json.utf8))
        XCTAssertEqual(item.id, "9007199254740993")
        XCTAssertEqual(item.statusText, "已听 01:02")
        XCTAssertFalse(item.pending)
        XCTAssertNil(item.audioUrl)
        XCTAssertTrue(item.bookmarked)
        XCTAssertEqual(item.chapters.first?.start, 0)
    }
}
