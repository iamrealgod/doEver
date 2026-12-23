import SwiftUI

struct TermsView: View {
    @Environment(\.dismiss) private var dismiss
    @AppStorage(VoiceTerm.key) private var data = Data()
    @State private var rows: [VoiceTerm] = []
    @State private var failure = ""
    @FocusState private var editing: UUID?

    var body: some View {
        Form {
            Section {
                ForEach($rows) { $row in
                    HStack {
                        TextField("原词", text: $row.word)
                            .focused($editing, equals: row.id)
                        Image(systemName: "arrow.right").foregroundStyle(.secondary)
                        TextField("读作", text: $row.reading)
                        Button(role: .destructive) {
                            rows.removeAll { $0.id == row.id }
                        } label: {
                            Image(systemName: "minus.circle").frame(width: 40, height: 44)
                        }
                        .accessibilityLabel("删除词条")
                        .buttonStyle(.borderless)
                    }
                    .autocorrectionDisabled()
                    .textInputAutocapitalization(.never)
                }
                Button("添加词条", systemImage: "plus") {
                    let row = VoiceTerm()
                    rows.append(row)
                    editing = row.id
                }.disabled(rows.count >= 40)
            } header: {
                Text("\(rows.count) / 40")
            } footer: {
                Text("例如 FutureTask 读作 Future Task。原文不变。词典保存在本机，提交云端朗读时会随稿件发送。")
            }
        }
        .onAppear {
            rows = VoiceTerm.decode(data).sorted { $0.key < $1.key }.map { VoiceTerm(word: $0.key, reading: $0.value) }
            if rows.isEmpty { rows.append(VoiceTerm()) }
        }
        .navigationTitle("术语读音")
        .toolbar {
            Button("保存") {
                do { data = try VoiceTerm.encode(rows); dismiss() }
                catch { failure = error.localizedDescription }
            }
        }
        .alert("无法保存", isPresented: Binding(get: { !failure.isEmpty }, set: { if !$0 { failure = "" } })) {
            Button("知道了", role: .cancel) {}
        } message: { Text(failure) }
    }
}

struct VoiceHistoryView: View {
    @EnvironmentObject private var access: AccessStore
    @State private var jobs: [VoiceJob] = []
    @State private var filter = false
    @State private var search = ""
    @State private var removing: VoiceJob?
    @State private var failure: String?
    @State private var loading = false
    @State private var more = false

    private var matches: [VoiceJob] {
        jobs.filter {
            (!filter || $0.bookmarked) && (search.isEmpty ||
                $0.title.localizedCaseInsensitiveContains(search) || $0.text.localizedCaseInsensitiveContains(search))
        }
    }

    var body: some View {
        List {
            if access.code.isEmpty {
                NavigationLink { AccessView() } label: { Label("连接个人访问码", systemImage: "key") }
            } else {
                Picker("筛选任务", selection: $filter) {
                    Text("全部任务").tag(false)
                    Text("我的收藏").tag(true)
                }.pickerStyle(.segmented).listRowBackground(Color.clear)
                ForEach(matches) { job in
                    NavigationLink {
                        VoicePlayerView(id: job.id)
                    } label: {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(job.title).lineLimit(2).font(.headline)
                            HStack {
                                if job.bookmarked { Image(systemName: "bookmark.fill").foregroundStyle(Color.emphasis) }
                                Text(job.statusText).lineLimit(2)
                                Spacer()
                                if job.duration > 0 { Text(VoiceJob.clock(job.duration)).monospacedDigit() }
                            }.font(.footnote).foregroundStyle(.secondary)
                        }
                        .padding(.vertical, 4)
                    }
                    .swipeActions(allowsFullSwipe: false) {
                        if !job.pending {
                            Button("删除", role: .destructive) { removing = job }
                        }
                    }
                }
                if matches.isEmpty && !loading && failure == nil {
                    ContentUnavailableView("暂无匹配任务", systemImage: "headphones")
                        .listRowBackground(Color.clear)
                }
                if loading { ProgressView().frame(maxWidth: .infinity) }
                else if let failure {
                    Text(failure)
                    Button("重新加载") { Task { await load() } }
                } else if more {
                    Button("加载更多") { Task { await load(next: true) } }
                }
            }
        }
        .navigationTitle("历史与收藏")
        .searchable(text: $search, prompt: "搜索已加载的朗读稿")
        .onChange(of: access.code) { jobs = [] }
        .task(id: access.code) { await load() }
        .refreshable { await load() }
        .confirmationDialog("删除这条朗读记录和音频？", isPresented: Binding(
            get: { removing != nil }, set: { if !$0 { removing = nil } }
        ), titleVisibility: .visible, presenting: removing) { job in
            Button("确认删除", role: .destructive) {
                Task {
                    do {
                        try await API.delete("tts/tasks/\(job.id)", code: access.code)
                        jobs.removeAll { $0.id == job.id }
                    } catch { failure = error.localizedDescription }
                }
            }
        }
    }

    private func load(next: Bool = false) async {
        guard !access.code.isEmpty, !loading else { return }
        loading = true
        defer { loading = false }
        let offset = next ? jobs.count : 0
        do {
            let result: [VoiceJob] = try await API.get("tts/tasks?offset=\(offset)", code: access.code)
            try Task.checkCancellation()
            let ids = Set(jobs.map(\.id))
            jobs = next ? jobs + result.filter { !ids.contains($0.id) } : result
            more = result.count == 30
            failure = nil
        } catch {
            if !Task.isCancelled { failure = error.localizedDescription }
        }
    }
}
