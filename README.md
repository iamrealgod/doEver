# DoEver · 天上地下，无所不能

三端独立安装、启动和发布。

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
