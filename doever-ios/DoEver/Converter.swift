import SwiftUI

struct Reference: Decodable {
    let units: [Measure]
    let cities: [City]
    static let shared: Reference = {
        guard let url = Bundle.main.url(forResource: "reference", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let value = try? JSONDecoder().decode(Reference.self, from: data)
        else { return Reference(units: [], cities: []) }
        return value
    }()
}

struct Measure: Identifiable, Decodable {
    let id, group, name, n, d, offset: String
    var title: String { id + " · " + name }
    private var numerator: Decimal { Decimal(string: n)! }
    private var denominator: Decimal { Decimal(string: d)! }
    private var shift: Decimal { Decimal(string: offset)! }
    static var all: [Measure] { Reference.shared.units }

    struct Result {
        let number: String
        let source: Measure
        let outputs: [(unit: Measure, text: String)]
    }

    static func calculate(_ raw: String, base: String) throws -> Result {
        let term = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard term.count <= 128, let range = term.range(
            of: #"^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?"#, options: .regularExpression
        ) else { throw ServiceError("输入数字和单位，例如 180cm") }
        let number = String(term[range])
        let suffix = term[range.upperBound...].trimmingCharacters(in: .whitespacesAndNewlines)
        let aliases = ["公斤":"kg", "公里":"km", "℃":"°C", "℉":"°F", "m2":"m²", "m3":"m³", "C":"°C", "F":"°F"]
        let id = suffix.isEmpty ? base : aliases[suffix] ?? suffix
        guard let unit = all.first(where: { $0.id == id || $0.name == id })
            ?? all.first(where: { $0.id.lowercased() == id.lowercased() }) else {
            throw ServiceError("没有找到这个单位")
        }
        let digits = number.lowercased().split(separator: "e")[0].filter(\.isNumber)
        let significant = digits.drop(while: { $0 == "0" }).reversed().drop(while: { $0 == "0" }).count
        guard significant <= 24, let input = Decimal(string: number, locale: Locale(identifier: "en_US_POSIX")),
              input.isZero ? significant == 0 : (-30...30).contains(input.exponent + input.significand.description.count - 1)
        else { throw ServiceError("最多 24 位有效数字，数量级限制为 10⁻³⁰ 至 10³⁰") }
        let shifted = input + unit.shift
        if unit.group == "温度" && shifted < 0 { throw ServiceError("温度不能低于绝对零度") }
        let rows = all.filter { $0.group == unit.group }.map { target -> (Measure, String) in
            let value = shifted * unit.numerator * target.denominator / (unit.denominator * target.numerator) - target.shift
            var x = unit.id == target.id ? input : value
            var rounded = Decimal()
            NSDecimalRound(&rounded, &x, 15 - x.significand.description.count - x.exponent, .plain)
            return (target, rounded.description)
        }
        return Result(number: number, source: unit, outputs: rows)
    }
}

struct ConverterView: View {
    @State private var raw = "180"
    @State private var base = "cm"
    @State private var copied = ""
    @FocusState private var editing: Bool
    private var groups: [String] {
        Measure.all.reduce(into: []) { names, item in
            if !names.contains(item.group) { names.append(item.group) }
        }
    }

    var body: some View {
        let result = Swift.Result { try Measure.calculate(raw, base: base) }
        let output = try? result.get()
        let group = output?.source.group ?? Measure.all.first { $0.id == base }?.group ?? "长度"
        let current = output?.source.id ?? base
        ScrollView {
            VStack(spacing: 16) {
                ScrollViewReader { proxy in
                    ScrollView(.horizontal) {
                        HStack {
                            ForEach(groups, id: \.self) { name in
                                Button(name) {
                                    if let unit = Measure.all.first(where: { $0.group == name }) {
                                        base = unit.id
                                        raw = output?.number ?? "1"
                                    }
                                }
                                .id(name).frame(minHeight: 48)
                                .buttonStyle(.bordered)
                                .tint(group == name ? Color.emphasis : Color.secondary)
                            }
                        }
                    }
                    .scrollIndicators(.hidden)
                    .onChange(of: group) { _, new in proxy.scrollTo(new, anchor: .center) }
                }
                VStack(spacing: 16) {
                    HStack {
                        TextField("180cm", text: $raw)
                            .font(.system(.largeTitle, design: .rounded, weight: .semibold))
                            .focused($editing).autocorrectionDisabled().textInputAutocapitalization(.never)
                            .accessibilityIdentifier("convert.input")
                        Button("清空", systemImage: "xmark.circle.fill") { raw = ""; editing = true }
                            .labelStyle(.iconOnly).foregroundStyle(.secondary)
                    }
                    ToolSelect("输入单位", selection: Binding(get: { current }, set: {
                        base = $0
                        raw = output?.number ?? ""
                    }), options: Measure.all.filter { $0.group == group }.map { ($0.id, $0.title) })
                }.padding().background(Color.paper, in: RoundedRectangle(cornerRadius: 16))
                ScrollView(.horizontal) {
                    HStack {
                        ForEach(["180cm", "32°F", "1亩", "1TB", "100Mbps"], id: \.self) { example in
                            Button(example) { raw = example; editing = false }.padding(.horizontal, 6).frame(minHeight: 44)
                        }
                    }
                }.scrollIndicators(.hidden)
                if case let .failure(error) = result, !raw.isEmpty {
                    Text(error.localizedDescription).foregroundStyle(.red)
                }
                ForEach(output?.outputs ?? [], id: \.unit.id) { unit, text in
                    if unit.id != current {
                        HStack {
                            Button {
                                raw = text
                                base = unit.id
                                editing = false
                            } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(unit.title).foregroundStyle(.secondary).font(.subheadline)
                                    Text(text).font(.title2.monospacedDigit()).textSelection(.disabled)
                                }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                            }.buttonStyle(.plain).accessibilityHint("设为输入单位")
                            Button("复制", systemImage: copied == unit.id ? "checkmark" : "doc.on.doc") {
                                UIPasteboard.general.string = text
                                copied = unit.id
                            }.labelStyle(.iconOnly).frame(width: 48, height: 48)
                        }
                        Divider()
                    }
                }
            }.padding().frame(maxWidth: 600).frame(maxWidth: .infinity)
        }
        .task(id: copied) {
            if !copied.isEmpty {
                try? await Task.sleep(for: .seconds(2))
                if !Task.isCancelled { copied = "" }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.canvas).navigationTitle("单位换算")
    }
}
