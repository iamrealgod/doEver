export default defineAppConfig({
  pages: ["pages/home/index", "pages/tools/index", "pages/profile/index"],
  subPackages: [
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
