import XCTest
import UIKit
@testable import DoEver

final class PhotoTests: XCTestCase {
    private func sample() throws -> Data {
        let url = try XCTUnwrap(Bundle.main.url(forResource: "IDSample", withExtension: "jpg"))
        return try Data(contentsOf: url)
    }

    func testJPEGTargetAndQuality() throws {
        let data = try sample()
        let small = try PhotoCodec.compress(data, mode: .limitKB(5), maxEdge: 1080)
        XCTAssertLessThanOrEqual(small.data.count, 5 * 1024)
        XCTAssertLessThan(small.size.height, 1080)
        XCTAssertEqual(try PhotoCodec.decode(small.data).size, small.size)
        let fixed = try PhotoCodec.compress(data, mode: .quality(82), maxEdge: 600)
        XCTAssertEqual(fixed.size, CGSize(width: 400, height: 600))
        XCTAssertEqual(fixed.quality, 82)
        XCTAssertThrowsError(try PhotoCodec.compress(data, mode: .limitKB(0), maxEdge: 600))
        XCTAssertThrowsError(try PhotoCodec.decode(Data([0, 1, 2])))
    }

    func testExactPixelsAndCrop() throws {
        let source = try PhotoCodec.decode(sample())
        var portrait = Portrait()
        portrait.pose = PortraitPose(turn: 1, zoom: 2, offset: CGSize(width: 10, height: 10))
        let fitted = portrait.pose.fitted(source: source.size, target: portrait.size)
        XCTAssertEqual(fitted.offset.height, 0.5, accuracy: 0.001)
        let image = try portrait.render(source).photo
        let jpeg = try PhotoCodec.exactPixels(image, limitKB: 20)
        XCTAssertLessThanOrEqual(jpeg.data.count, 20 * 1024)
        XCTAssertEqual(try PhotoCodec.decode(jpeg.data).size, CGSize(width: 295, height: 413))
        XCTAssertThrowsError(try PhotoCodec.exactPixels(image, limitKB: 9))
        portrait.printSheet = true
        XCTAssertEqual(try portrait.render(source).photo.size, CGSize(width: 1800, height: 1200))
    }

    func testBackgroundReplacementOnlyTouchesConnectedAreas() throws {
        let size = CGSize(width: 120, height: 100)
        let image = PhotoCodec.render(size: size) { context in
            context.setFillColor(UIColor.black.cgColor)
            context.fill(CGRect(x: 30, y: 20, width: 60, height: 60))
            context.setFillColor(UIColor.white.cgColor)
            context.fill(CGRect(x: 40, y: 30, width: 40, height: 40))
        }
        let portrait = Portrait(size: size, backdrop: 0x438edb)
        let output = try portrait.render(image)
        XCTAssertEqual(try XCTUnwrap(output.ratio), 0.7, accuracy: 0.001)
        let colors = try XCTUnwrap(output.photo.cgImage?.dataProvider?.data)
        let bytes = try XCTUnwrap(CFDataGetBytePtr(colors))
        XCTAssertEqual(Array(UnsafeBufferPointer(start: bytes, count: 3)), [0x43, 0x8e, 0xdb])
        XCTAssertEqual(bytes[(50 * 120 + 60) * 4], 255)
    }

    func testPaperAndCustomBounds() {
        XCTAssertNil(Portrait.customSize("50", "105"))
        XCTAssertNil(Portrait.customSize("201", "100"))
        XCTAssertNil(Portrait.customSize("1201", "1200"))
        XCTAssertEqual(Portrait.customSize("1200", "600"), CGSize(width: 1200, height: 600))
        XCTAssertEqual(Portrait().layout.rects.count, 12)
        let page = CGRect(origin: .zero, size: Portrait.sheet)
        for size in Portrait.presets.map(\.1) + [CGSize(width: 1200, height: 1200), CGSize(width: 100, height: 100)] {
            let frames = Portrait(size: size).layout.rects
            XCTAssertFalse(frames.isEmpty)
            for (index, frame) in frames.enumerated() {
                XCTAssertTrue(page.contains(frame))
                XCTAssertFalse(frames.dropFirst(index + 1).contains { frame.intersects($0) })
            }
        }
    }
}
