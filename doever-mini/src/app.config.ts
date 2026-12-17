export default defineAppConfig({
  pages: ["pages/home/index", "pages/profile/index"],
  subPackages: [
    { root: "ledger", pages: ["book/index"] },
    { root: "inventory", pages: ["home/index"] },
    { root: "compress", pages: ["edit/index"] },
    { root: "id-photo", pages: ["edit/index"] },
    { root: "qr", pages: ["create/index"] },
    { root: "convert", pages: ["units/index"] },
    { root: "time", pages: ["world/index"] },
    {
      root: "tts",
      pages: [
        "transcribe/index",
        "reader/index",
        "player/index",
        "history/index",
        "terms/index",
      ],
    },
    { root: "check", pages: ["test/index"] },
  ],
  requiredBackgroundModes: ["audio"],
  window: {
    navigationBarTitleText: "DoEver",
    navigationBarTextStyle: "black",
    navigationBarBackgroundColor: "#ffffff",
    backgroundColor: "#f6f6f4",
  },
});
