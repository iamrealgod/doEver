import UIKit
import UniformTypeIdentifiers

struct PhotoError: LocalizedError {
    let message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}

struct JPEGPhoto {
    let data: Data
    let size: CGSize
    let quality: Int
}

enum PhotoCodec {
    enum Mode: Equatable {
        case quality(Int)
        case limitKB(Int)
    }

    static func decode(_ data: Data, edge: Int = 4096) throws -> UIImage {
        guard data.count <= 20 * 1_048_576 else { throw PhotoError("请选择 20 MiB 以内的照片") }
        guard let file = CGImageSourceCreateWithData(data as CFData, nil),
              let type = CGImageSourceGetType(file) as String?,
              [UTType.jpeg, .png, .webP, .heic, .heif].contains(where: { $0.identifier == type }),
              let props = CGImageSourceCopyPropertiesAtIndex(file, 0, nil) as? [CFString: Any],
              let w = props[kCGImagePropertyPixelWidth] as? Int,
              let h = props[kCGImagePropertyPixelHeight] as? Int, w > 0, h > 0 else {
            throw PhotoError("请选择有效的 JPG、HEIC、PNG 或 WebP 照片")
        }
        guard w <= 50_000_000 / h else { throw PhotoError("超过 5000 万像素，请裁剪后重试") }

        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: min(edge, max(w, h))
        ]
        guard let cg = CGImageSourceCreateThumbnailAtIndex(file, 0, options as CFDictionary) else {
            throw PhotoError("无法读取照片，请更换图片")
        }
        return UIImage(cgImage: cg)
    }

    static func render(size: CGSize, draw: (CGContext) -> Void) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        format.preferredRange = .standard
        return UIGraphicsImageRenderer(size: size, format: format).image { output in
            UIColor.white.setFill()
            output.fill(CGRect(origin: .zero, size: size))
            output.cgContext.interpolationQuality = .high
            draw(output.cgContext)
        }
    }

    // Use the measured bytes for both the preview and export. Re-encoding could exceed the limit.
    static func encode(_ image: UIImage, quality: Int) throws -> JPEGPhoto {
        try Task.checkCancellation()
        guard (1...100).contains(quality),
              let data = autoreleasepool(invoking: { image.jpegData(compressionQuality: CGFloat(quality) / 100) }),
              !data.isEmpty else { throw PhotoError("无法生成 JPG，请检查画质或缩小尺寸") }
        return JPEGPhoto(data: data, size: image.size, quality: quality)
    }

    private static func refine(_ image: UIImage, best: JPEGPhoto, budget: Int) throws -> JPEGPhoto {
        var result = best
        var upper = 95
        while result.quality < upper {
            let quality = (result.quality + upper + 1) / 2
            let candidate = try encode(image, quality: quality)
            if candidate.data.count <= budget {
                result = candidate
            } else {
                upper = quality - 1
            }
        }
        return result
    }

    static func exactPixels(_ image: UIImage, limitKB: Int?) throws -> JPEGPhoto {
        guard let limitKB else { return try encode(image, quality: 95) }
        guard (10...500).contains(limitKB) else { throw PhotoError("体积上限为 10–500 KB") }
        let smallest = try encode(image, quality: 1)
        guard smallest.data.count <= limitKB * 1024 else {
            throw PhotoError("保留当前像素无法达到体积要求，请提高 KB 上限")
        }
        return try refine(image, best: smallest, budget: limitKB * 1024)
    }

    static func compress(_ data: Data, mode: Mode, maxEdge: Int) throws -> JPEGPhoto {
        guard (1...4096).contains(maxEdge) else { throw PhotoError("长边上限为 4096 像素") }
        let source = try decode(data, edge: maxEdge)
        let longest = max(source.size.width, source.size.height)
        var edge = min(CGFloat(maxEdge), longest)
        while true {
            try Task.checkCancellation()
            let size = CGSize(width: max(1, (source.size.width * edge / longest).rounded()),
                              height: max(1, (source.size.height * edge / longest).rounded()))
            let target = render(size: size) { _ in source.draw(in: CGRect(origin: .zero, size: size)) }
            switch mode {
            case .quality(let quality):
                return try encode(target, quality: quality)
            case .limitKB(let kb):
                guard (1...20480).contains(kb) else { throw PhotoError("体积上限为 1–20480 KB") }
                let low = try encode(target, quality: edge > 32 ? 46 : 1)
                let limit = kb * 1024
                if low.data.count <= limit {
                    let budget = min(limit, max(data.count, low.data.count))
                    return try refine(target, best: low, budget: budget)
                }
                guard edge > 1 else { throw PhotoError("无法达到指定体积，请提高 KB 上限") }
                let ratio = min(0.9, sqrt(CGFloat(limit) / CGFloat(low.data.count)) * 0.95)
                edge = max(1, floor(edge * ratio))
            }
        }
    }

    static func bytes(_ count: Int) -> String {
        if count < 1024 { return "\(count) B" }
        if count < 1_048_576 { return String(format: "%.1f KB", Double(count) / 1024) }
        return String(format: "%.2f MB", Double(count) / 1_048_576)
    }
}
