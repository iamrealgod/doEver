import AVFoundation
import PhotosUI
import SwiftUI

struct CameraView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var permission = AVCaptureDevice.authorizationStatus(for: .video)
    let onImage: (UIImage) -> Void

    var body: some View {
        if permission == .authorized && UIImagePickerController.isSourceTypeAvailable(.camera) {
            CameraCapture { photo in
                dismiss()
                if let photo { onImage(photo) }
            }
            .ignoresSafeArea()
        } else if permission == .notDetermined {
            ProgressView("请求相机权限")
                .task {
                    _ = await AVCaptureDevice.requestAccess(for: .video)
                    permission = AVCaptureDevice.authorizationStatus(for: .video)
                }
        } else {
            ContentUnavailableView {
                Label("无法使用相机", systemImage: "camera")
            } description: {
                Text("请在系统设置中允许相机访问，或返回后从相册选择。")
            } actions: {
                Button("返回") { dismiss() }
            }
        }
    }
}

private struct CameraCapture: UIViewControllerRepresentable {
    let complete: (UIImage?) -> Void

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let complete: (UIImage?) -> Void

        init(complete: @escaping (UIImage?) -> Void) {
            self.complete = complete
        }

        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            complete(info[.originalImage] as? UIImage)
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            complete(nil)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(complete: complete) }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ controller: UIImagePickerController, context: Context) {}
}

enum LocalImage {
    case album(PhotosPickerItem)
    case camera(UIImage)
    case example

    func load() async throws -> Data {
        let data: Data?
        switch self {
        case .album(let item):
            data = try? await item.loadTransferable(type: Data.self)
        case .camera(let image):
            data = image.jpegData(compressionQuality: 0.98)
        case .example:
            data = Bundle.main.url(forResource: "IDSample", withExtension: "jpg")
                .flatMap { try? Data(contentsOf: $0) }
        }
        try Task.checkCancellation()
        guard let data else { throw PhotoError("未读到照片，请下载原图后重新选择") }
        return data
    }

    // Save JPEG bytes as-is. UIImageWriteToSavedPhotosAlbum would re-encode and break KB limits.
    static func save(_ photos: [Data]) async throws {
        let permission = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
        guard permission == .authorized || permission == .limited else {
            throw PhotoError("请在系统设置中允许 DoEver 向相册添加照片")
        }
        try Task.checkCancellation()
        do {
            try await PHPhotoLibrary.shared().performChanges {
                for jpeg in photos {
                    PHAssetCreationRequest.forAsset().addResource(with: .photo, data: jpeg, options: nil)
                }
            }
        } catch {
            throw PhotoError("未能保存到相册，请检查可用空间和权限")
        }
    }
}

struct PhotoInput: View {
    let title: String
    var count = 1
    var receive: ([LocalImage]) -> Void
    @State private var selection: [PhotosPickerItem] = []
    @State private var showCamera = false

    var body: some View {
        HStack(spacing: 12) {
            PhotosPicker(selection: $selection, maxSelectionCount: count, selectionBehavior: .ordered,
                         matching: .images, preferredItemEncoding: .current) {
                Label(title, systemImage: "photo.on.rectangle.angled").frame(minHeight: 44)
            }
            .onChange(of: selection) { _, picked in
                guard !picked.isEmpty else { return }
                selection = []
                receive(picked.map(LocalImage.album))
            }
            if UIImagePickerController.isSourceTypeAvailable(.camera) {
                Button {
                    showCamera = true
                } label: {
                    Image(systemName: "camera").frame(minWidth: 28, minHeight: 44)
                }
                .accessibilityLabel("拍照")
                .fullScreenCover(isPresented: $showCamera) {
                    CameraView { receive([.camera($0)]) }
                }
            }
        }
    }
}
