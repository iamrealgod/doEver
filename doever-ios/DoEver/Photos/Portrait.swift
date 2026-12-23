import UIKit

struct PortraitPose: Hashable {
    var turn = 0
    var zoom: CGFloat = 1
    var offset = CGSize.zero

    func scale(source: CGSize, target: CGSize) -> CGFloat {
        let span = turn.isMultiple(of: 2) ? source : CGSize(width: source.height, height: source.width)
        return max(target.width / span.width, target.height / span.height) * zoom
    }

    // Store the translation as a fraction of the frame so that a change of screen size keeps the crop.
    func fitted(source: CGSize, target: CGSize) -> Self {
        var pose = self
        pose.zoom = min(4, max(1, zoom))
        let scale = pose.scale(source: source, target: target)
        func clamp(_ offset: CGFloat, _ source: CGFloat, _ target: CGFloat) -> CGFloat {
            let room = max(0, source * scale / target - 1) / 2
            return max(-room, min(room, offset))
        }
        let upright = turn.isMultiple(of: 2)
        pose.offset = CGSize(width: clamp(offset.width, upright ? source.width : source.height, target.width),
                             height: clamp(offset.height, upright ? source.height : source.width, target.height))
        return pose
    }
}

struct Portrait: Hashable {
    static let presets: [(String, CGSize)] = [
        ("一寸 · 25 × 35 mm", CGSize(width: 295, height: 413)),
        ("二寸 · 35 × 49 mm", CGSize(width: 413, height: 579)),
        ("小一寸 · 22 × 32 mm", CGSize(width: 260, height: 378)),
        ("小二寸 · 35 × 45 mm", CGSize(width: 413, height: 531)),
        ("大一寸 · 33 × 48 mm", CGSize(width: 390, height: 567))
    ]
    static let colors: [(String, Int?)] = [
        ("原底", nil), ("白底", 0xffffff), ("蓝底", 0x438edb), ("红底", 0xd82930), ("浅蓝", 0xb5dbff)
    ]
    static let sheet = CGSize(width: 1800, height: 1200)

    var size = presets[0].1
    var pose = PortraitPose()
    var backdrop: Int?
    var tolerance = 38
    var printSheet = false

    static func customSize(_ width: String, _ height: String) -> CGSize? {
        guard let w = Int(width), let h = Int(height), width.allSatisfy(\.isNumber), height.allSatisfy(\.isNumber),
              (100...1200).contains(w), (100...1200).contains(h), w <= h * 2, h <= w * 2 else { return nil }
        return CGSize(width: w, height: h)
    }

    var layout: (rotated: Bool, rects: [CGRect]) {
        func grid(rotated: Bool) -> [CGRect] {
            let w = Int(rotated ? size.height : size.width)
            let h = Int(rotated ? size.width : size.height)
            let gap = 16
            let cols = Int(Self.sheet.width) / (w + gap)
            let rows = max(1, Int(Self.sheet.height) / (h + gap))
            let left = (Int(Self.sheet.width) - cols * (w + gap) + gap) / 2
            let top = (Int(Self.sheet.height) - rows * (h + gap) + gap) / 2
            return (0..<(rows * cols)).map { i in
                CGRect(x: left + (i % cols) * (w + gap), y: top + (i / cols) * (h + gap), width: w, height: h)
            }
        }
        let upright = grid(rotated: false)
        let sideways = grid(rotated: true)
        return upright.count >= sideways.count ? (false, upright) : (true, sideways)
    }

    private func paper(_ image: UIImage) -> UIImage {
        let (rotate, rects) = layout
        return PhotoCodec.render(size: Self.sheet) { context in
            context.setFillColor(UIColor(white: 0.45, alpha: 1).cgColor)
            for frame in rects {
                context.saveGState()
                context.translateBy(x: rotate ? frame.maxX : frame.minX, y: frame.minY)
                if rotate { context.rotate(by: .pi / 2) }
                image.draw(at: .zero)
                context.restoreGState()

                for x in [frame.minX, frame.maxX - 1] {
                    context.fill(CGRect(x: x, y: frame.minY - 7, width: 1, height: 5))
                    context.fill(CGRect(x: x, y: frame.maxY + 2, width: 1, height: 5))
                }
                for y in [frame.minY, frame.maxY - 1] {
                    context.fill(CGRect(x: frame.minX - 7, y: y, width: 5, height: 1))
                    context.fill(CGRect(x: frame.maxX + 2, y: y, width: 5, height: 1))
                }
            }
        }
    }

    func render(_ source: UIImage) throws -> (photo: UIImage, ratio: Double?) {
        let pose = self.pose.fitted(source: source.size, target: size)
        let factor = pose.scale(source: source.size, target: size)
        var image = PhotoCodec.render(size: size) { context in
            context.translateBy(x: size.width * (0.5 + pose.offset.width), y: size.height * (0.5 + pose.offset.height))
            context.rotate(by: CGFloat(pose.turn) * .pi / 2)
            context.scaleBy(x: factor, y: factor)
            source.draw(at: CGPoint(x: -source.size.width / 2, y: -source.size.height / 2))
        }
        var ratio: Double?
        if let backdrop {
            (image, ratio) = try replaceBackground(image, rgb: backdrop)
        }
        try Task.checkCancellation()
        return (printSheet ? paper(image) : image, ratio)
    }

    // Only replace matching colors connected to the upper and side edges, preserving isolated details.
    private func replaceBackground(_ image: UIImage, rgb: Int) throws -> (UIImage, Double) {
        let w = Int(size.width)
        let h = Int(size.height)
        guard let original = image.cgImage,
              let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 4 * w,
                                      space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
              let memory = context.data else { throw PhotoError("换底失败，请保留原底或更换照片") }
        context.draw(original, in: CGRect(origin: .zero, size: size))
        let pixels = memory.assumingMemoryBound(to: UInt8.self)
        func sample(_ channel: Int) -> Int {
            var values: [UInt8] = []
            let step = max(1, min(w, h) / 200)
            for y in stride(from: 0, to: h * 8 / 100, by: step) {
                for x in stride(from: 0, to: w / 10, by: step) {
                    values.append(pixels[(y * w + x) * 4 + channel])
                    values.append(pixels[((y + 1) * w - 1 - x) * 4 + channel])
                }
            }
            values.sort()
            return Int(values[values.count / 2])
        }

        let r = sample(0), g = sample(1), b = sample(2)
        let limit = Double(tolerance)
        let replacement = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255]
        var seen = [Bool](repeating: false, count: w * h)
        var queue = [Int]()
        let luminance = (0..<(w * h)).map { pixels[$0 * 4 + 1] }
        var replaced = 0
        func visit(_ i: Int) {
            if seen[i] { return }
            seen[i] = true
            let base = 4 * i
            let dr = Int(pixels[base]) - r, dg = Int(pixels[base + 1]) - g, db = Int(pixels[base + 2]) - b
            let hi = max(dr, dg, db), lo = min(dr, dg, db)
            let delta = max(Double(max(hi, -lo)) * 0.56, Double(hi - lo) * 2.3)
            guard delta < limit else { return }
            let alpha = min(1, 4 * (limit - delta) / limit)
            for c in 0..<3 {
                let value = Double(pixels[base + c]) * (1 - alpha) + Double(replacement[c]) * alpha
                pixels[base + c] = UInt8(value.rounded())
            }
            replaced += 1
            // Cross smooth gradients, but stop when adjacent fabric or hair has a similar color.
            let y = i / w, x = i % w
            var variation = 0.0
            for row in max(0, y - 1)...min(h - 1, y + 1) {
                for col in max(0, x - 1)...min(w - 1, x + 1) {
                    let diff = abs(Double(luminance[row * w + col]) - Double(luminance[i]))
                    if diff <= limit * 1.8 { variation += min(diff, limit * 0.48) }
                }
            }
            if variation > limit * 0.75 { return }
            queue.append(i)
        }
        for x in 0..<w { visit(x) }
        for y in 1..<(h / 2) {
            visit(y * w)
            visit((y + 1) * w - 1)
        }
        var index = 0
        while index < queue.count {
            if index.isMultiple(of: 8192) { try Task.checkCancellation() }
            let i = queue[index]
            index += 1
            if i % w > 0 { visit(i - 1) }
            if i % w < w - 1 { visit(i + 1) }
            if i >= w { visit(i - w) }
            if i + w < seen.count { visit(i + w) }
        }
        guard let cg = context.makeImage() else { throw PhotoError("换底失败，请保留原底或更换照片") }
        return (UIImage(cgImage: cg), Double(replaced) / Double(w * h))
    }
}
