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
