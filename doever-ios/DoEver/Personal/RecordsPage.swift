import SwiftUI

struct RecordsPage<Row: PersonalRecord, Contents: View>: View {
    @Binding var book: LocalRecords<Row>
    var afterUndo: () -> Void
    @ViewBuilder var contents: () -> Contents
    @State private var error: String?

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 16) {
                if book.blocked {
                    ContentUnavailableView {
                        Label("需要重新读取", systemImage: "lock.doc")
                    } description: {
                        Text("原记录已保留，请检查本机存储。")
                    } actions: {
                        Button("重新读取") { book.load() }
                    }
                } else {
                    if let message = book.message {
                        HStack {
                            Label(message, systemImage: "checkmark.circle")
                            Spacer()
                            if book.previous != nil {
                                Button("撤销", systemImage: "arrow.uturn.backward") {
                                    do {
                                        try book.undo()
                                        afterUndo()
                                    } catch { self.error = error.localizedDescription }
                                }
                                .frame(minHeight: 44)
                            }
                        }
                        .font(.subheadline)
                    }
                    contents()
                }
            }
            .frame(maxWidth: 700)
            .padding(16)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .scrollDismissesKeyboard(.interactively)
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { if book.blocked { book.load() } }
        .alert("撤销失败", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
            Button("好") {}
        } message: { Text(error ?? "") }
    }
}

struct RecordsSearch: View {
    let label: String
    @Binding var query: String

    var body: some View {
        HStack {
            Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
            TextField(label, text: $query).submitLabel(.search)
            if !query.isEmpty {
                Button("清空", systemImage: "xmark.circle.fill") { query = "" }
                    .labelStyle(.iconOnly)
                    .foregroundStyle(.secondary)
                    .frame(width: 44, height: 44)
            }
        }
        .padding(.horizontal, 12)
        .frame(minHeight: 48)
        .background(Color.paper, in: RoundedRectangle(cornerRadius: 10))
    }
}
