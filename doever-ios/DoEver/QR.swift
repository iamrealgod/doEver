import CoreImage.CIFilterBuiltins
import SwiftUI

enum QRMode: String, CaseIterable {
    case text = "文本 / 网址"
    case wifi = "Wi-Fi"
    case phone = "电话"

    func payload(_ input: String, password: String) throws -> Data {
        guard !input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw ServiceError("请先输入内容")
        }
        func escape(_ text: String) -> String {
            text.map { ("\\;,:\"".contains($0) ? "\\" : "") + String($0) }.joined()
        }
        let value: String
        switch self {
        case .wifi:
            let auth = password.isEmpty ? "nopass" : "WPA"
            value = "WIFI:T:\(auth);S:\(escape(input));P:\(escape(password));;"
        case .phone:
            let number = input.filter { !" -".contains($0) }
            guard number.range(of: #"^\+?[0-9]{3,24}$"#, options: .regularExpression) != nil else {
                throw ServiceError("请输入正确的电话号码")
            }
            value = "tel:" + number
        case .text:
            value = input
        }
        guard value.utf8.count <= 600 else { throw ServiceError("超过 600 字节，请缩短内容") }
        return Data(value.utf8)
    }

    private static let context = CIContext()
    static func image(_ data: Data, ink: Int) throws -> UIImage {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = data
        filter.correctionLevel = "Q"
        let colors = CIFilter.falseColor()
        colors.inputImage = filter.outputImage
        colors.color0 = CIColor(color: UIColor(Color(rgb: ink)))
        colors.color1 = CIColor.white
        guard let output = colors.outputImage, let code = context.createCGImage(output, from: output.extent) else {
            throw ServiceError("二维码生成失败，请检查输入。")
        }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let size = 1200
        let side = size / (code.width + 8) * code.width
        let margin = (size - side) / 2
        return UIGraphicsImageRenderer(size: CGSize(width: size, height: size), format: format).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))
            ctx.cgContext.interpolationQuality = .none
            UIImage(cgImage: code).draw(in: CGRect(x: margin, y: margin, width: side, height: side))
        }
    }
}

struct QRView: View {
    @State private var mode = QRMode.text
    @State private var fields: [QRMode: String] = [:]
    @State private var password = ""
    @State private var ink = 0x101010
    @State private var image: UIImage?
    @State private var error = ""
    @State private var saved = ""
    @FocusState private var editing: Bool
    private let inks = [(0x101010, "墨黑"), (0x104437, "松林"), (0x832411, "朱砂"), (0x12315a, "深海")]

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Picker("类型", selection: $mode) {
                    ForEach(QRMode.allCases, id: \.self) { Text($0.rawValue) }
                }.pickerStyle(.segmented)
                input
                choices
                preview
                Text("仅在本机生成，不保留输入内容。").font(.footnote).foregroundStyle(.secondary)
            }.padding().frame(maxWidth: 560).frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas).navigationTitle("二维码生成器")
        .task(id: [fields[mode] ?? "", mode.rawValue, password, String(ink)]) { await render() }
    }

    private var input: some View {
        VStack(alignment: .leading, spacing: 12) {
            TextField(
                mode == .wifi ? "网络名称" : mode == .phone ? "电话号码" : "输入文本或网址",
                text: Binding(get: { fields[mode] ?? "" }, set: { fields[mode] = $0 }), axis: .vertical
            )
            .lineLimit(1...5).focused($editing).autocorrectionDisabled().textInputAutocapitalization(.never)
            .keyboardType(mode == .phone ? .phonePad : .default)
            .frame(minHeight: 44).accessibilityIdentifier("qr.input")
            if mode == .wifi {
                Divider()
                SecureField("密码（开放网络留空）", text: $password)
                    .frame(minHeight: 44).privacySensitive()
            }
        }.padding(.horizontal, 16).background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
    }

    private var choices: some View {
        HStack(spacing: 8) {
            ForEach(inks, id: \.0) { color, name in
                Button {
                    ink = color
                } label: {
                    Circle().fill(Color(rgb: color)).frame(width: 32, height: 32)
                        .overlay { if color == ink { Image(systemName: "checkmark").foregroundStyle(.white) } }
                        .frame(width: 48, height: 48)
                }
                .accessibilityLabel(name).accessibilityAddTraits(ink == color ? .isSelected : [])
            }
            Spacer()
            if editing { Button("完成") { editing = false } }
        }
    }

    @ViewBuilder private var preview: some View {
        if let image {
            Image(uiImage: image).interpolation(.none).resizable().scaledToFit()
                .accessibilityLabel("生成的二维码").accessibilityIdentifier("qr.output")
                .frame(maxWidth: 360).clipShape(RoundedRectangle(cornerRadius: 16)).privacySensitive()
            Button("保存到相册", systemImage: "square.and.arrow.down") {
                Task {
                    do {
                        guard let png = image.pngData() else { throw ServiceError("导出失败") }
                        try await LocalImage.save([png])
                        saved = "已保存到相册"
                    } catch { saved = error.localizedDescription }
                }
            }.buttonStyle(.borderedProminent).controlSize(.large)
            if !saved.isEmpty { Text(saved) }
        } else if !error.isEmpty {
            Text(error).foregroundStyle(.red)
        } else {
            Image(systemName: "qrcode").font(.system(size: 112)).foregroundStyle(.quaternary)
                .padding(.top, 52).accessibilityHidden(true)
        }
    }

    private func render() async {
        image = nil
        error = ""
        saved = ""
        guard let text = fields[mode], !text.isEmpty else { return }
        do {
            let data = try mode.payload(text, password: password)
            let color = ink
            try await Task.sleep(for: .milliseconds(150))
            let result = try await Task.detached { try QRMode.image(data, ink: color) }.value
            if !Task.isCancelled { image = result }
        } catch is CancellationError {
        } catch { self.error = error.localizedDescription }
    }
}
