# DoEver 开发约定

- 使用中文说明变更。先阅读 README 和相关代码，保留用户已有修改。设计资源遵循 design/README.md，不直接改生成文件。
- 三端独立构建。保持 Spring Boot 单体和单个 Maven 模块。优先使用框架能力，有具体需求才添加依赖、目录、服务层或基础设施。
- Java 使用四空格、类名 PascalCase、方法 camelCase。控制器用 Validation 校验输入，返回 ApiResponse，业务错误登记到 ErrorCode 并抛出 BusinessException。外部 HTTP 调用注入 RestClient。日志不记录密钥、请求正文或敏感信息。
- React 使用函数组件和严格 TypeScript，组件名 PascalCase，Hook 以 use 开头，使用 Prettier 默认格式。公共代码放入 components、hooks、utils，类型集中在 types.ts。Web 使用 @/ 别名，路由页面按需加载。小程序按实际页面划分分包。
- 所有工具页的下拉选择均使用各端公共 ToolSelect，触发器和展开列表都要适配页面主题。禁止 Web 原生 select、datalist 及小程序原生枚举 Picker。按 [工具下拉选择规范](design/design-system/components/README.md#工具下拉选择) 验证窄屏、长选项和取消操作。
- 请求走各自 utils/request，保持两端 code、message、data、traceId 和空值语义一致。Long 使用字符串，避免转换为 JS number。修改协议时同步两端、测试和 README。
- API 地址由环境配置提供。禁止提交密钥、本地环境文件、依赖目录和构建产物。依赖变更同步 package-lock.json。
- 提交前按影响范围执行后端 mvn test 或 package、Web lint 和 build、小程序 typecheck 和 build。接口变更验证正常、业务异常、参数错误及 traceId。说明真实运行结果和未验证项。
- 工具清单和共享计算以 Web 为源，维护范围见根目录 sync-tools.mjs。改动后运行 node sync-tools.mjs，提交前执行 node sync-tools.mjs --check 和 Web 的 npm test。保持各端独立安装与构建。分享参数不含朗读原文、访问码或二维码内容。
