# DoEver. 界面设计规范 v1.0

打开 [交互样本](index.html) 查看深浅主题、复制色值、验证表单或下载图标。页面可离线使用，需保留相邻的 brand/logo 目录。示例不提交数据。

[配色](colors/README.md) · [字体](typography/README.md) · [组件与交互](components/README.md) · [图标](icons/README.md) · [品牌标志](../brand/guidelines/README.md)

## 布局

采用 4 单位网格。变量以逻辑像素记录，Web 与小程序用 px，iOS 布局用 pt，Android 布局用 dp、文字用 sp。数字表示设计基准，保留系统字体缩放。小程序在 375 宽设计稿上 1px 对应 2rpx，只有需要随屏幕等比变化的容器才使用 rpx，触控目标和正文不要随窄屏缩小。

| 可用宽度 | 布局 | 页面左右 | 列间 | 区块间 |
| --- | --- | --- | --- | --- |
| <600 | 4 列，表单通栏 | 16 | 12 | 24 |
| 600–1023 | 8 列，双栏可选 | 24 | 16 | 32 |
| ≥1024 | 12 列，内容居中且不超过 1200 | 32 起 | 24 | 48 |

- space 的键为基准倍数。0、4、8、12、16、20、24、32、40、48、64 分别对应 0、1、2、3、4、5、6、8、10、12、16。图标与文字隔 8，表单项隔 16，同一卡片内的内容比卡片之间更紧凑。
- radius 使用 none 0、sm 6、md 10、lg 16、xl 24、pill 999。依次用于全屏容器、小提示、控件、卡片、底部面板、短标签。嵌套圆角取外圆角减内距，最低为 0。
- 常规分隔线 1，优先用留白或分隔线；浮层才使用投影（Web 0 8px 32px rgba(0,0,0,.12)）。弹窗遮罩黑色 40%。深色面板用 line 描边，避免仅靠阴影区分。
- 移动端顶栏内容高 48、底栏 56，额外叠加系统安全区。输入法弹出后当前字段和主操作须可滚动到可视区。

## 接入与维护

[源数据](tokens/tokens.json) 是颜色、字体、间距、尺寸、圆角和动效时长的统一入口。修改后在本目录运行 `python3 tokens/build.py`，生成 CSS、WXSS、TypeScript 和预览数据，并检查主题键及常用配色对比度。新增 SVG 后也运行一次。不要单独改生成文件。

**Web** 先加载 [变量](tokens/doever.css)，再加载 [组件](components/doever.css)。默认浅色，在 html 或局部容器设置 de-dark 切换深色，de-light 可局部还原。页面自行设置背景与文字。

```html
<link rel="stylesheet" href="tokens/doever.css">
<link rel="stylesheet" href="components/doever.css">
<div class="de-card"><button type="button" class="de-btn de-lg">继续</button></div>
```

**小程序** 将 tokens、components 中的 WXSS 放进小程序源码包，在 app.wxss 顶部按序导入。把主题类加到页面根 view，使用样式隔离的组件需单独引入组件样式。焦点和错误类由页面状态控制。

```css
@import "./tokens/doever.wxss";
@import "./components/doever.wxss";
```
```xml
<view class="de-card"><button class="de-btn" hover-class="de-pressed">继续</button></view>
```

**App** JS/TS 项目直接导入 [doever.ts](tokens/doever.ts)。Swift、Kotlin、Flutter 等项目可在构建期解析 JSON，颜色为 sRGB，type 的三项分别是字号、行高、字重，duration 单位毫秒。原生端使用系统字体，按主题取值，组件按交互说明实现。

```ts
import { doever } from './tokens/doever'
const c = doever.colors.dark
const card = { backgroundColor: c.surface, padding: doever.space[4], borderRadius: doever.radius.lg }
```

发布前检查窄屏、长文案、系统大字、两套主题、触控命中范围、键盘焦点、读屏标签、加载失败及重试。跨端复用的是数值、图标和行为规则，平台组件保留原生语义。

## 工具交互

所有工具页的下拉框遵循[工具下拉选择规范](components/README.md#工具下拉选择)。两端统一使用各自的 ToolSelect，按工具主题适配收起和展开状态。

工具页延续品牌黑、橙色强调和正文语义色。主题色用于作品封面、功能预览与状态辅助。自由配色画面按相对亮度选择黑白文字，二维码保留实色深色点阵、白底和至少四模块静区。时钟以数字、日期、时区传达信息，天空色只作辅助。小程序首页与我的采用双入口底栏，分包工具使用原生返回。平台范围与接入方式见[根说明](../../README.md)。
