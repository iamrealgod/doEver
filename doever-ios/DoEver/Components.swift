import SwiftUI

extension Color {
    init(rgb: Int) {
        self.init(red: Double(rgb >> 16 & 255) / 255, green: Double(rgb >> 8 & 255) / 255,
                  blue: Double(rgb & 255) / 255)
    }

    static func themed(_ light: Int, _ dark: Int) -> Color {
        Color(uiColor: UIColor { traits in
            UIColor(Color(rgb: traits.userInterfaceStyle == .dark ? dark : light))
        })
    }

    static let brand = Color(rgb: 0xff5c00)
    static let canvas = themed(0xf6f6f4, 0x101010)
    static let paper = themed(0xffffff, 0x1b1b1a)
    static let emphasis = themed(0xad3900, 0xff985f)
    static let line = themed(0xe3e3de, 0x393937)
}

struct Brand: View {
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        Image(uiImage: UIImage(named: scheme == .dark ? "doever-horizontal-reverse" : "doever-horizontal-color") ?? UIImage())
            .resizable().scaledToFit().frame(height: 34).accessibilityLabel("DoEver")
    }
}

struct ToolSelect<Value: Hashable>: View {
    let label: String
    @Binding var selection: Value
    let options: [(Value, String)]
    @State private var expanded = false
    @State private var search = ""

    init(_ label: String, selection: Binding<Value>, options: [(Value, String)]) {
        self.label = label
        self._selection = selection
        self.options = options
    }

    private var title: String {
        options.first(where: { $0.0 == selection })?.1 ?? label
    }

    var body: some View {
        Button {
            search = ""
            expanded = true
        } label: {
            HStack {
                Text(title).lineLimit(1)
                Spacer(minLength: 4)
                Image(systemName: "chevron.up.chevron.down").font(.footnote.bold())
            }
            .padding(.horizontal, 12).frame(minHeight: 48)
            .background(Color.paper, in: RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.secondary.opacity(0.5)))
        }
        .buttonStyle(.plain).disabled(options.isEmpty)
        .accessibilityLabel(label).accessibilityValue(title)
        .sheet(isPresented: $expanded) {
            NavigationStack {
                let items = options.filter { search.isEmpty || $0.1.localizedCaseInsensitiveContains(search) }
                List {
                    ForEach(items, id: \.0) { value, name in
                        Button {
                            selection = value
                            expanded = false
                        } label: {
                            HStack {
                                Text(name).fixedSize(horizontal: false, vertical: true)
                                Spacer()
                                if selection == value {
                                    Image(systemName: "checkmark").foregroundStyle(Color.emphasis)
                                }
                            }
                            .frame(minHeight: 48).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(selection == value ? .isSelected : [])
                        .listRowBackground(selection == value ? Color.brand.opacity(0.1) : Color.paper)
                    }
                }
                .overlay { if items.isEmpty { ContentUnavailableView.search(text: search) } }
                .modifier(SearchIfNeeded(show: options.count > 7, text: $search))
                .navigationTitle(label).navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("取消") { expanded = false }
                    }
                }
            }
            .presentationDetents([.medium, .large])
        }
    }
}

private struct SearchIfNeeded: ViewModifier {
    var show: Bool
    @Binding var text: String
    func body(content: Content) -> some View {
        if show {
            content.searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "搜索")
        } else {
            content
        }
    }
}
