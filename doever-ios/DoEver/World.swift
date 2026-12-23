import SwiftUI

struct City: Decodable, Identifiable {
    let name, zone: String
    let alias: String?
    var id: String { name }
    static var all: [City] { Reference.shared.cities }
    static func restore(_ storage: String) -> [City] {
        var items: [City] = []
        for id in storage.split(separator: ",") where items.count < 8 {
            if let city = all.first(where: { $0.name == id }), !items.contains(where: { $0.name == id }) {
                items.append(city)
            }
        }
        return items.isEmpty ? Array(all.prefix(3)) : items
    }

    func clock(at date: Date, base: City) -> Clock {
        let timezone = TimeZone(identifier: zone) ?? .gmt
        let offset = timezone.secondsFromGMT(for: date) / 60
        let delta = offset - (TimeZone(identifier: base.zone) ?? .gmt).secondsFromGMT(for: date) / 60
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timezone
        let parts = calendar.dateComponents([.year, .month, .day, .weekday, .hour, .minute], from: date)
        let hour = parts.hour!, weekday = parts.weekday!
        let day = String(format: "%04d.%02d.%02d", parts.year!, parts.month!, parts.day!)
            + " 周" + String(Array("日一二三四五六")[weekday - 1])
        func label(_ m: Int) -> String {
            (m < 0 ? "−" : "+") + String(format: "%02d:%02d", abs(m) / 60, abs(m) % 60)
        }
        return Clock(name: name, time: String(format: "%02d:%02d", hour, parts.minute!), day: day,
                     offset: "UTC" + label(offset), delta: name == base.name ? "基准" : delta == 0 ? "无时差" : label(delta),
                     working: (2...6).contains(weekday) && (9..<18).contains(hour),
                     night: !(6..<19).contains(hour), dusk: !(9..<16).contains(hour))
    }
}

struct Clock: Identifiable {
    var id: String { name }
    let name, time, day, offset, delta: String
    let working, night, dusk: Bool
    var summary: String { "\(name) \(day) \(time) \(offset)" }
}

struct WorldView: View {
    @AppStorage("cities") private var names = ""
    @State private var shift = 0.0
    @State private var adding = false
    @State private var query = ""
    private var cities: [City] { City.restore(names) }

    var body: some View {
        TimelineView(.everyMinute) { tick in
            let now = tick.date.addingTimeInterval(shift * 60)
            let rows = cities.map { $0.clock(at: now, base: cities[0]) }
            ScrollView {
                VStack(spacing: 16) {
                    HStack {
                        Text(shift == 0 ? "此刻" : String(format: "预览  %+.2f 小时", shift))
                            .font(.headline.monospacedDigit())
                        Spacer()
                        Button("回到现在") { shift = 0 }.disabled(shift == 0)
                    }
                    Slider(value: $shift, in: -720...1440, step: 15)
                        .accessibilityLabel("预览时差（分钟）")
                    ForEach(rows) { row in
                        card(row)
                    }
                    Button("添加城市（\(rows.count)/8）", systemImage: "plus") {
                        query = ""
                        adding = true
                    }.disabled(rows.count == 8).frame(minHeight: 48)
                    Text("工作时段按当地周一至周五 09:00 至 18:00 计算，不含节假日调整。")
                        .font(.footnote).foregroundStyle(.secondary)
                }.padding().frame(maxWidth: 660).frame(maxWidth: .infinity)
            }
            .background(Color.canvas)
            .toolbar {
                ShareLink(item: rows.map(\.summary).joined(separator: "\n")) { Image(systemName: "square.and.arrow.up") }
            }
        }
        .navigationTitle("世界时间")
        .sheet(isPresented: $adding) {
            NavigationStack {
                let options = City.all.filter { city in
                    !cities.contains(where: { $0.id == city.id }) && (query.isEmpty ||
                        "\(city.name) \(city.alias ?? "") \(city.zone.replacingOccurrences(of: "_", with: " "))"
                            .localizedCaseInsensitiveContains(query))
                }
                List(options) { city in
                    Button {
                        names = (cities.map(\.name) + [city.name]).joined(separator: ",")
                        adding = false
                    } label: {
                        HStack { Text(city.name); Spacer(); Text(city.zone).font(.footnote).foregroundStyle(.secondary) }
                    }
                }
                .overlay { if options.isEmpty { ContentUnavailableView.search(text: query) } }
                .searchable(text: $query, prompt: "搜索城市或时区")
                .navigationTitle("添加城市").navigationBarTitleDisplayMode(.inline)
                .toolbar { Button("取消") { adding = false } }
            }
        }
    }

    private func card(_ row: Clock) -> some View {
        let rest = cities.map(\.name).filter { $0 != row.name }
        let colors: [Color] = row.night ? [Color(rgb: 0x12202d), Color(rgb: 0x3c5360)] :
            row.dusk ? [Color(rgb: 0xffc594), Color(rgb: 0xf6e1cb)] : [Color(rgb: 0xbcdde2), Color(rgb: 0xedf3de)]
        return VStack(alignment: .leading, spacing: 6) {
            HStack {
                Label(row.name, systemImage: row.night ? "moon.stars.fill" : row.dusk ? "sun.horizon.fill" : "sun.max.fill")
                    .font(.headline)
                Text(row.delta).font(.subheadline)
                Spacer()
                if !rest.isEmpty {
                    Menu {
                        if cities.first?.name != row.name {
                            Button("设为基准", systemImage: "arrow.up.to.line") {
                                names = ([row.name] + rest).joined(separator: ",")
                            }
                        }
                        Button("移除城市", systemImage: "minus.circle", role: .destructive) {
                            names = rest.joined(separator: ",")
                        }
                    } label: {
                        Image(systemName: "ellipsis").frame(width: 44, height: 44).contentShape(Rectangle())
                    }.accessibilityLabel(row.name + "选项")
                }
            }
            HStack(alignment: .firstTextBaseline) {
                Text(row.time).font(.system(.largeTitle, design: .rounded, weight: .bold)).monospacedDigit()
                Spacer()
                Text(row.working ? "工作时段" : "休息时段").font(.subheadline)
            }
            HStack { Text(row.day); Spacer(); Text(row.offset) }.font(.footnote)
        }
        .foregroundStyle(row.night ? .white : .black)
        .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 16)
        .background(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 16))
    }
}
