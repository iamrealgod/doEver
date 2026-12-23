import XCTest
import CoreImage
@testable import DoEver

final class CoreTests: XCTestCase {
    func testCloudAuthorizationRoutes() {
        XCTAssertEqual(CloudPurpose.required(for: "tts/tasks"), .reading)
        XCTAssertEqual(CloudPurpose.required(for: "tts/web-tasks"), .reading)
        XCTAssertEqual(CloudPurpose.required(for: "tts/transcribe"), .transcription)
        XCTAssertEqual(CloudPurpose.required(for: "ledger/parse"), .ledger)
        XCTAssertNil(CloudPurpose.required(for: "agent/guest/session"))
        XCTAssertNil(CloudPurpose.required(for: "tts/tasks/12/playback"))
        XCTAssertEqual(Set(CloudPurpose.allCases.map(\.key)).count, 3)
        XCTAssertEqual(SupportSite.page("support", api: "https://example.com/api")?.absoluteString,
                       "https://example.com/ios/support/")
        XCTAssertNil(SupportSite.page("privacy", api: "http://127.0.0.1:18080/api"))
        XCTAssertNil(SupportSite.page("privacy", api: ""))
    }

    func testDirectory() {
        XCTAssertEqual(Set(Entry.catalog.map(\.slug)), Set(Tool.allCases.map(\.rawValue)))
        for item in Entry.catalog { XCTAssertNotNil(UIImage(named: item.icon)) }
        XCTAssertEqual(Entry.filtered("全部", query: "wifi", stars: [], recent: []).first?.id, "qr")
        XCTAssertEqual(Entry.filtered("收藏", query: "", stars: ["time"], recent: []).count, 1)
        XCTAssertEqual(Entry.filtered("最近", query: "", stars: [], recent: ["qr","voice"]).map(\.id), ["qr","voice"])
    }

    func testQR() throws {
        XCTAssertThrowsError(try QRMode.phone.payload("abc", password: ""))
        XCTAssertThrowsError(try QRMode.text.payload(String(repeating: "字", count: 201), password: ""))
        let payload = try QRMode.wifi.payload("Do;Ever", password: "abc,def")
        XCTAssertEqual(String(decoding: payload, as: UTF8.self), #"WIFI:T:WPA;S:Do\;Ever;P:abc\,def;;"#)
        for bytes in [payload, try QRMode.text.payload("杭州 2026", password: ""),
                      try QRMode.text.payload(String(repeating: "a", count: 600), password: "")] {
            let image = try XCTUnwrap(QRMode.image(bytes, ink: 0x104437).cgImage)
            XCTAssertEqual(image.width, 1200)
            let reader = try XCTUnwrap(CIDetector(ofType: CIDetectorTypeQRCode, context: nil,
                                                    options: [CIDetectorAccuracy: CIDetectorAccuracyHigh]))
            let code = reader.features(in: CIImage(cgImage: image)).first as? CIQRCodeFeature
            XCTAssertEqual(code?.messageString, String(decoding: bytes, as: UTF8.self))
        }
    }

    func testConversion() throws {
        XCTAssertEqual(Measure.all.count, 44)
        for (raw, id, expected) in [("32°F","°C","0"),("1亩","m²","666.666666666667"),("180cm","m","1.8"),
                                    ("1TB","GB","1000"),("100Mbps","MB/s","12.5"),("1公斤","斤","2"),
                                    ("-273.15℃","K","0"),("1e-3km","m","1")] {
            let value = try Measure.calculate(raw, base: "cm")
            XCTAssertEqual(value.outputs.first(where: { $0.unit.id == id })?.text, expected, raw)
        }
        for invalid in ["-459.68°F","-1K","1e31m","12m4","1e-31","1e200","1234567891234567891234567"] {
            XCTAssertThrowsError(try Measure.calculate(invalid, base: "cm"), invalid)
        }
    }

    func testCities() throws {
        let cities = City.restore("北京,纽约,纽约,不存在,加德满都,新德里")
        XCTAssertEqual(cities.map(\.name), ["北京","纽约","加德满都","新德里"])
        let winter = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-01-02T01:00:00Z"))
        let summer = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-07-02T01:00:00Z"))
        let clocks = cities.map { $0.clock(at: winter, base: cities[0]) }
        XCTAssertEqual(clocks[1].day, "2026.01.01 周四")
        XCTAssertEqual(clocks[1].delta, "−13:00")
        XCTAssertEqual(cities[1].clock(at: summer, base: cities[0]).delta, "−12:00")
        XCTAssertEqual(clocks[2].delta, "−02:15")
        XCTAssertEqual(clocks[3].delta, "−02:30")
        XCTAssertTrue(clocks[0].working)
        XCTAssertFalse(clocks[1].working)
    }

    func testResponse() throws {
        let empty = Data(#"{"code":0,"data":null,"message":"ok","traceId":"ios"}"#.utf8)
        let _: EmptyResponse = try API.decode(empty, status: 200)
        XCTAssertThrowsError(try API.decode(empty, status: 200) as String)
        for (status, code) in [(200, 12001), (400, 40000)] {
            let bytes = Data(#"{"code":\#(code),"message":"fail","traceId":"test","data":null}"#.utf8)
            XCTAssertThrowsError(try API.decode(bytes, status: status) as String) { error in
                XCTAssertEqual((error as? ServiceError)?.code, code)
                XCTAssertEqual((error as? ServiceError)?.traceId, "test")
            }
        }
        XCTAssertThrowsError(try API.endpoint("tts/quota", base: "http://example.com/api"))
        XCTAssertEqual(try API.endpoint("/tts/audio/abc", base: "https://example.com/api/").absoluteString,
                       "https://example.com/api/tts/audio/abc")
    }
}
