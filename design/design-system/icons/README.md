# 功能图标

24 个独立 SVG，统一 24 × 24 网格、2 单位描边、圆头圆角、无填充。轮廓通常在 2–22 单位之间，曲线允许光学校正。标志圆点属于品牌资产，不给每个功能图标加橙点。

| 场景 | 显示尺寸 | 选用 |
| --- | --- | --- |
| 紧凑说明 | 16 | info、clock、chevron-right |
| 按钮内 | 20 | plus、check、download、arrow-right |
| 导航与工具 | 24 | home、search、user、grid、message、bell |
| 大型入口 | 32 | 放大同一 SVG，保持纵横比 |

- Web 内联 SVG 的 currentColor 继承文字色。外链 img 不继承页面颜色，深色模式可用对应 PNG。纯装饰图标隐藏读屏语义，独立按钮提供动作名称，如“关闭”，支持键盘操作。
- 小程序和 App 可取 [浅色界面](png/light/) 和 [深色界面](png/dark/) 的透明 PNG，分别为 24、48、72 像素。例：search@3x.png 显示为 24px。只复制实际使用的文件。点击区域至少 48 × 48，图标居中。
- 选中项同时改变字重或增加短划线，未读状态附带数量或读屏文案。底部导航保留文字标签。
- 新增图标放在此目录顶层，使用小写短横线命名。运行 `uv run icons/export.py`（从 design-system 目录）再运行 `python3 tokens/build.py`。修改主题正文颜色后也要重建 PNG。
