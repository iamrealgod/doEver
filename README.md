# DoEver · 天上地下，无所不能

三端独立安装、启动和发布。

| 目录 | 技术栈 | 入口与职责 |
| --- | --- | --- |
| doever-server | JDK 21、Spring Boot 3.5.16、Maven、springdoc 2.8.16 | com.doever 下的 controller、common、exception、config 分别负责接口、协议、异常和基础配置 |
| doever-web | React 18、TypeScript 5、Vite 7、React Router 7、Axios | src/main.tsx 管理布局、路由、懒加载、404 和错误边界。请求拦截器与 useFeedback 统一管理提示和并发加载状态 |
| doever-mini | Taro 4.3.3、React 18、TypeScript 5、Webpack 5 | src/app.config.ts 注册首页、我的和按需加载的工具分包。开发联调页保留在 check/test/index |
| design | 已有品牌资产和设计规范 | 两端保留所用资源副本，构建不依赖其他目录 |

## 本地运行

使用 JDK 21、Maven 3.6.3 或更高版本、Node.js 22.12+ 和 npm 10。以下命令分别从根目录在三个终端执行。首次安装前确认 npm 和 Maven 仓库可用。

### 后端

```sh
cd doever-server
export JAVA_HOME=$(/usr/libexec/java_home -v 21) # macOS，其他平台设置为 JDK 21 路径
mvn spring-boot:run
```

如果本机默认 Maven 镜像不可达，可对本次命令使用 Maven Central，不会修改全局设置。

```sh
mvn -gs central-settings.xml -s central-settings.xml package
"$JAVA_HOME/bin/java" -jar target/doever-server-0.0.1-SNAPSHOT.jar
```

默认 dev 端口 18080。[接口文档](http://localhost:18080/swagger-ui/index.html) 和 [OpenAPI JSON](http://localhost:18080/v3/api-docs) 可直接访问。通过环境变量切换 SPRING_PROFILES_ACTIVE，test 默认 8081，prod 关闭文档。PORT 可覆盖端口，CORS_ORIGINS 为逗号分隔的完整来源，仅 dev 默认允许本地 5173。后端 .env.example 供 shell 或 IDE 配置参考，Spring Boot 不自动读取 .env。

### Web

```sh
cd doever-web
npm ci
npm run dev
```

访问 [联调页](http://localhost:5173/test)。开发环境默认请求 http://localhost:18080/api 。可复制 .env.example 为 .env.development.local 修改 VITE_API_URL 后重启。生产默认请求同源 /api，部署时将 /api 转发至后端，其他前端路由回退至 index.html。

### 微信小程序

```sh
cd doever-mini
npm ci
npm run dev
```

开发构建默认连接 http://127.0.0.1:18080/api 。若使用后端默认 18080 端口，可执行 `TARO_APP_API_URL=http://127.0.0.1:18080/api npm run dev`。仅本机模拟器可连接回环地址。微信开发者工具需允许本项目本地调试 HTTP。生产构建默认 `https://example.com/api`，使用 `TARO_APP_API_URL` 可覆盖。部署后配置 DNS、证书和微信 request、downloadFile 合法域名。域名未解析前请勿发布。

## 联调约定

```sh
curl -i -H 'X-Trace-Id: demo-1' http://localhost:18080/api/test
curl -i 'http://localhost:18080/api/test?mode=error'
curl -i 'http://localhost:18080/api/test?mode=invalid'
```

| 场景 | HTTP | code | data |
| --- | --- | --- | --- |
| 默认或 success | 200 | 0 | name、time |
| error | 200 | 10001 | null |
| invalid | 400 | 40000 | null |

响应固定包含 code、message、data、traceId。先检查 HTTP 状态，再判断 code。系统异常返回 50000，堆栈只写入服务端日志。X-Trace-Id 接受 1 至 64 位字母、数字、下划线或短横线，缺失或非法时自动生成。响应头、响应体、访问耗时日志和注入的 RestClient 沿用同一 ID。Long 以字符串传输，LocalDateTime 格式为 yyyy-MM-dd HH:mm:ss。

## 检查与生产构建

分别在各目录运行。前端先执行 npm ci。不要同时运行小程序 watch 和生产构建，两者写入同一 dist。

```sh
# doever-server
mvn clean package
SPRING_PROFILES_ACTIVE=prod "$JAVA_HOME/bin/java" -jar target/doever-server-0.0.1-SNAPSHOT.jar

# doever-web
npm run lint && npm run typecheck && npm run build
# 将 dist 作为静态站点发布

# doever-mini
npm run typecheck && npm run build
# 使用微信开发者工具检查、预览并上传 dist
```
