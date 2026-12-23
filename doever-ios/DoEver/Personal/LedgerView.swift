import SwiftUI

struct LedgerView: View {
    @State private var book = LocalRecords<LedgerEntry>()
    @State private var selected = Date()
    @State private var previousMonth = Date()
    @State private var query = ""
    @State private var editor: LedgerDraft?
    @State private var smart = false

    private var month: String { String(LedgerEntry.day(selected).prefix(7)) }

    var body: some View {
        let rows = book.rows.filter { $0.date.hasPrefix(month) }
        let days = Dictionary(grouping: rows.filter { $0.matches(query) }, by: \.date)
        RecordsPage(book: $book, afterUndo: {
            selected = previousMonth
            query = ""
        }) {
            Receipt(selected: $selected, rows: rows)
            HStack {
                Button { editor = LedgerDraft() } label: {
                    Label("手动记账", systemImage: "plus").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(Color.primary)
                .foregroundStyle(Color.paper)

                Button { smart = true } label: {
                    Label("智能记账", systemImage: "waveform").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
                .tint(.primary)
            }
            .controlSize(.large)
            .font(.headline)
            RecordsSearch(label: "搜本月名称、分类或金额", query: $query)
            if days.isEmpty {
                ContentUnavailableView(query.isEmpty ? "这个月还没有流水" : "没找到相关记录",
                                       systemImage: "list.bullet.rectangle",
                                       description: Text("账本仅保存在当前设备"))
            }
            ForEach(days.keys.sorted(by: >), id: \.self) { date in
                Text(date == LedgerEntry.day(.now) ? "今天" : date)
                    .font(.subheadline.bold()).foregroundStyle(.secondary)
                ForEach(days[date] ?? []) { row in
                    Button { editor = LedgerDraft(row) } label: {
                        HStack(spacing: 12) {
                            Text(row.category)
                                .font(.caption.bold()).foregroundStyle(.secondary)
                            Text(row.title)
                            Spacer()
                            Text((row.kind == .income ? "+" : "−") + Money.format(row.cents))
                                .monospacedDigit().bold()
                                .foregroundStyle(row.kind == .income ? Color.green : .primary)
                            Image(systemName: "chevron.right").font(.caption).foregroundStyle(.secondary)
                        }
                        .padding(.horizontal)
                        .frame(minHeight: 56)
                        .background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .navigationTitle("记账本")
        .onChange(of: month) { query = "" }
        .sheet(item: $editor) { draft in
            LedgerEditor(draft: draft) { draft, delete in
                var next = book.rows
                if delete {
                    next.removeAll { $0.id == draft.id }
                    try commit(next, "已删除 1 笔", nil)
                } else {
                    let row = try draft.entry()
                    if let index = next.firstIndex(where: { $0.id == row.id }) {
                        next[index] = row
                        try commit(next, "已保存修改", row.dayValue)
                    } else {
                        try commit([row] + next, "已入账 1 笔", row.dayValue)
                    }
                }
            }
        }
        .sheet(isPresented: $smart) {
            SmartLedger { reply in
                let next = try reply.applying(to: book.rows)
                let count = next.count - book.rows.count
                try commit(next, count == 0 ? "已修改上一笔" : "已入账 \(count) 笔", next.first?.dayValue)
            }
        }
    }

    private func commit(_ next: [LedgerEntry], _ label: String, _ date: Date?) throws {
        try book.save(next, message: label)
        previousMonth = selected
        if let date { selected = date }
        query = ""
    }
}

private struct Receipt: View {
    @Binding var selected: Date
    let rows: [LedgerEntry]
    @State private var picking = false

    private func shift(_ offset: Int) -> Date {
        let calendar = LedgerEntry.calendar
        let month = calendar.dateInterval(of: .month, for: selected)!.start
        return calendar.date(byAdding: .month, value: offset, to: month)!
    }

    var body: some View {
        let totals = Money.Totals(rows)
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Button("上个月", systemImage: "chevron.left") { selected = shift(-1) }
                    .labelStyle(.iconOnly).frame(width: 44, height: 44)
                    .disabled(shift(-1) < LedgerEntry.start)
                Spacer()
                Button { picking = true } label: {
                    Label(String(LedgerEntry.day(selected).prefix(7)), systemImage: "calendar")
                        .font(.headline).frame(minHeight: 44)
                }
                Spacer()
                Button("下个月", systemImage: "chevron.right") { selected = shift(1) }
                    .labelStyle(.iconOnly).frame(width: 44, height: 44)
                    .disabled(shift(1) > Date())
            }
            HStack {
                Text("月支出（元）")
                Spacer()
                Text("\(rows.count) 笔")
            }
            Text(Money.format(totals.expense))
                .font(.system(.largeTitle, design: .rounded, weight: .heavy))
                .lineLimit(1).minimumScaleFactor(0.55)
            Divider().overlay(Color.black.opacity(0.3))
            HStack(alignment: .top) {
                ForEach([true, false], id: \.self) { income in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(income ? "收入" : "结余").font(.caption)
                        Text(Money.format(income ? totals.income : totals.balance))
                            .font(.headline).lineLimit(1).minimumScaleFactor(0.6)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
        .monospacedDigit()
        .buttonStyle(.plain)
        .foregroundStyle(.black)
        .padding([.horizontal, .bottom], 20)
        .padding(.top, 8)
        .background(Color(red: 1, green: 0.92, blue: 0.53), in: RoundedRectangle(cornerRadius: 16))
        .sheet(isPresented: $picking) {
            NavigationStack {
                DatePicker("选择月份中的一天", selection: $selected,
                           in: LedgerEntry.start...Date(), displayedComponents: .date)
                    .datePickerStyle(.wheel)
                    .labelsHidden()
                    .navigationTitle("查看所在月份")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) {
                            Button("完成") { picking = false }
                        }
                        ToolbarItem(placement: .topBarLeading) {
                            Button("本月") { selected = Date(); picking = false }
                        }
                    }
            }
            .presentationDetents([.medium])
        }
    }
}

private struct LedgerDraft: Identifiable {
    var id: UUID
    var editing: Bool
    var title: String
    var amount: String
    var kind: LedgerEntry.Kind
    var category: String
    var date: Date

    init(_ row: LedgerEntry? = nil) {
        id = row?.id ?? UUID()
        editing = row != nil
        title = row?.title ?? ""
        amount = row.map { Money.format($0.cents) } ?? ""
        kind = row?.kind ?? .expense
        category = row?.category ?? "餐饮"
        date = row?.dayValue ?? .now
    }

    func entry() throws -> LedgerEntry {
        LedgerEntry(id: id, title: title.trimmingCharacters(in: .whitespacesAndNewlines),
                    kind: kind, category: category, cents: try Money.cents(amount), date: LedgerEntry.day(date))
    }
}

private struct LedgerEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State var draft: LedgerDraft
    let save: (LedgerDraft, Bool) throws -> Void
    @State private var warning = ""
    @State private var confirm = false

    var body: some View {
        NavigationStack {
            Form {
                Picker("收支", selection: $draft.kind) {
                    Text("支出").tag(LedgerEntry.Kind.expense)
                    Text("收入").tag(LedgerEntry.Kind.income)
                }
                .pickerStyle(.segmented)
                .onChange(of: draft.kind) { draft.category = draft.kind == .income ? "工资" : "餐饮" }
                Section("记录") {
                    TextField("名称，如早餐", text: $draft.title)
                    LabeledContent("金额（元）") {
                        TextField("0.00", text: $draft.amount)
                            .multilineTextAlignment(.trailing).keyboardType(.decimalPad)
                    }
                    ToolSelect("分类", selection: $draft.category, options: LedgerEntry.categories.map { ($0, $0) })
                    DatePicker("日期", selection: $draft.date, in: LedgerEntry.start...Date(), displayedComponents: .date)
                }
                if !warning.isEmpty { Text(warning).foregroundStyle(.red) }
                if draft.editing {
                    Button("再记一笔", systemImage: "doc.on.doc") {
                        draft.id = UUID()
                        draft.editing = false
                        draft.date = Date()
                        warning = ""
                    }
                    Button("删除记录", role: .destructive) { confirm = true }
                        .confirmationDialog("删除这笔记录？", isPresented: $confirm, titleVisibility: .visible) {
                            Button("删除", role: .destructive) { submit(delete: true) }
                        }
                }
            }
            .navigationTitle(draft.editing ? "编辑记录" : "手动记账")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("取消") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("保存") { submit(delete: false) } }
            }
        }
    }

    private func submit(delete: Bool) {
        do {
            try save(draft, delete)
            dismiss()
        } catch { warning = error.localizedDescription }
    }
}

private struct SmartLedger: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var access: AccessStore
    let commit: (LedgerEntry.Reply) throws -> Void
    @State private var text = ""
    @State private var warning = ""
    @State private var request: Task<Void, Never>?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("早餐 10，牙膏 6，咖啡 9.9", text: $text, axis: .vertical)
                        .lineLimit(3...10).disabled(request != nil)
                    DictationButton { text = $0 }.disabled(request != nil)
                } footer: {
                    Text("可输入多笔收支，或说“上一笔改成 20”。识别时会发送本次文字和日期，不会发送账本历史。")
                }
                if access.code.isEmpty {
                    NavigationLink("设置个人访问码") { AccessView() }
                } else if request != nil {
                    ProgressView("正在识别收支…")
                } else {
                    CloudButton(purpose: .ledger, action: parse) {
                        Label("识别并记账", systemImage: "checkmark.circle")
                    }.disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
                if !warning.isEmpty { Text(warning).foregroundStyle(.red) }
            }
            .navigationTitle("智能记账")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { request?.cancel(); dismiss() }
                }
            }
            .onDisappear { request?.cancel() }
        }
    }

    private func parse() {
        let input = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard input.utf16.count <= 500 else { warning = "每次最多 500 字，请分开记账"; return }
        warning = ""
        request = Task {
            defer { request = nil }
            do {
                let reply: LedgerEntry.Reply = try await API.post(
                    "ledger/parse", body: LedgerEntry.Request(text: input), code: access.code)
                try Task.checkCancellation()
                try commit(reply)
                dismiss()
            } catch {
                if !Task.isCancelled { warning = error.localizedDescription }
            }
        }
    }
}
