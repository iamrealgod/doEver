# DoEver. 设计资源

[跨端 UI 设计规范](design-system/README.md) · [交互样本](design-system/index.html)

[确认稿](brand/concepts/v01/preview.png) · [正式标志](brand/logo/) · [使用规范](brand/guidelines/README.md) · [导出清单](brand/exports/index.json)

## 按使用场景取用

| 场景 | 文件和接入方式 |
| --- | --- |
| 网站 | [Web](brand/exports/web/) 内有 favicon.ico（16、24、32、48、64）、SVG 和单尺寸 PNG。导航栏用 logos 下的 SVG 或 40px 高的 1×、2×、3× 透明 PNG。Apple Touch 选 120、152、167、180。 |
| PWA | [manifest.webmanifest](brand/exports/web/manifest.webmanifest) 与 pwa/ 保持相对位置，或将 icons 合入已有清单。默认启动目录为 ./。常规图标 96、128、192、256、384、512，可裁切版 192、512。 |
| 小程序 | [头像](brand/exports/miniprogram/) 有白底和深底，144、200、240、300、512、1024。页面内透明标志用商务目录中的 PNG。分享封面可用 social/share 下的 1000×800。 |
| iOS / iPadOS | [AppIcon.appiconset](brand/exports/ios/AppIcon.appiconset/) 按整组导入 Assets.xcassets。含 iPhone、iPad、商店图标。单尺寸模式选其中的 1024 图。 |
| Android | [Android](brand/exports/android/) 中 res 合入模块资源，清单引用 @mipmap/ic_launcher。已有同名文件时先合并或重命名。含五档传统图标、API 26 自适应层和 API 33 主题单色层，构建完整资源需 compileSdk ≥ 33。Google Play 用独立 512 PNG。 |
| HarmonyOS | 将 [base/media](brand/exports/harmonyos/base/media/) 下三项一起放进 AppScope/resources/base/media，应用图标引用 $media:doever_layered。两层均为 1024，另有 512、1024 合成预览。 |
| 头像与第三方登录 | [social](brand/exports/social/) 下 avatar 提供 200、400、512、640、800、1024，oauth 提供 64、100、120、128、256、512。share 提供 1200×630、1200×1200、1000×800 浅深两版。小程序及第三方尺寸为通用备选，上传时按目标后台选择。 |
| 商务与印刷 | [business](brand/exports/business/) 按图形、字标、横版、竖版分类，提供透明 SVG、矢量 PDF 和长边 512、1024、2048、4096 的透明 PNG。PDF 为 RGB，印刷前由印厂按纸张和色彩配置打样。 |

## 维护

在项目根目录运行 `uv run design/scripts/export.py`。依赖写在脚本头部。读取 brand/logo/source/ 下三份 SVG，竖版由图形和字标组合。脚本会覆盖同名派生文件并重建 index.json，保留其他文件。调整标志时需同步维护横版母版，勿直接修改派生图。清单路径均相对 brand/exports/。

| 目录 | 用途 |
| --- | --- |
| brand/concepts、logo、guidelines、exports | 提案归档、正式标志、规范、平台成品 |
| design-system/{colors,typography,tokens,components} | 跨端设计系统 |
| icons/{common,navigation,business} | 通用、导航、业务图标 |
| pages/{miniprogram,web,app,admin} | 各端页面 |
| illustrations、marketing | 插画与营销物料 |
| scripts | 生成与校验工具 |

## 工具页面

[首期产品取舍](pages/tools/README.md) · [作品封面母版](pages/web/portfolio/README.md)。Web 工具沿用作品编号和品牌导航，主操作放在内容区。小程序列表缩略图与分享图复用对应封面，保留中心主体，检查方形和横向裁切。处理个人内容的页面需指定静态分享图，避免分享时截取输入。
