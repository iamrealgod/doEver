export default defineAppConfig({
  pages: ["pages/home/index", "pages/profile/index"],
  subPackages: [
    { root: "check", pages: ["test/index"] },
  ],
  window: {
    navigationBarTitleText: "DoEver",
    navigationBarTextStyle: "black",
    navigationBarBackgroundColor: "#ffffff",
    backgroundColor: "#f6f6f4",
  },
});
