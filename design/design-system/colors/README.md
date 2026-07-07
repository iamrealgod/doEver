# 配色

品牌黑 #101010、白 #FFFFFF、橙 #FF5C00 固定。界面使用语义色，避免在组件里写死品牌色。CSS 与 WXSS 使用 var(--de-角色)，App 使用 colors[主题][角色]。[完整色值](../tokens/tokens.json)

| 角色 | 浅色 | 深色 | 用法 |
| --- | --- | --- | --- |
| canvas / surface | #F6F6F4 / #FFFFFF | #101010 / #1B1B1A | 页面和卡片 |
| text / secondary / muted | #101010 / #565653 / #696965 | #FAFAF8 / #C7C7C3 / #ACACA6 | 标题、说明、辅助信息 |
| primary / on-primary | #101010 / #FFFFFF | #FAFAF8 / #101010 | 主操作及按钮文字 |
| accent / accent-soft | #AD3900 / #FFF0E6 | #FF985F / #402619 | 链接和强调标签 |
| line / border | #E3E3DE / #858580 | #393937 / #83837D | 装饰分隔线和控件边界 |
| success / warning | #12663F / #885000 | #7DDEAA / #FFD07A | 已完成、待确认 |
| danger / info | #B4232A / #2059A1 | #FF9999 / #95C6FF | 错误、处理中 |

状态标签使用同名 -soft 背景与明确文字，禁止只靠颜色传达状态。橙色用于橙点、插图和选中装饰，橙底配 ink，不配小白字。正文与背景对比度目标至少 4.5:1，交互边界和焦点至少 3:1。浅色背景上的橙点需搭配文字或形状。图标和正文在深色模式跟随 text，Logo 使用正式反白版。
