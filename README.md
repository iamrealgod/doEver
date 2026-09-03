# DoEver · 天上地下，无所不能

三端独立安装、启动和发布。

| 目录 | 技术栈 | 入口与职责 |
| --- | --- | --- |
| doever-server | JDK 21、Spring Boot 3.5.16、Maven、springdoc 2.8.16 | com.doever 下的 controller、common、exception、config 分别负责接口、协议、异常和基础配置 |
| doever-web | React 18、TypeScript 5、Vite 7、React Router 7、Axios | src/main.tsx 管理布局、路由、懒加载、404 和错误边界。请求拦截器与 useFeedback 统一管理提示和并发加载状态 |
| doever-mini | Taro 4.3.3、React 18、TypeScript 5、Webpack 5 | src/app.config.ts 注册首页、我的和按需加载的工具分包。开发联调页保留在 check/test/index |
| design | 已有品牌资产和设计规范 | 两端保留所用资源副本，构建不依赖其他目录 |

## 工具清单

| 工具 | Web 路径 | 微信小程序 | 使用提示 |
| --- | --- | --- | --- |
| 文字转语音 | `/voice/` | `tts/reader/index` | Web 可直接选系统声音、调速、点句起播。系统音色可能联网，声波表示播放状态。小程序和 Web 的 `/tts` 使用原有服务，需访问码 |
| 灵感配色 | `/palette/` | 不提供 | 空格换组、锁色、撤销、复制色值与 CSS、下载海报。拖入、选择或粘贴 JPG、PNG、WebP，本机取色，限 8 MiB |
| 二维码生成器 | `/qr/` | `qr/create/index` | 文本、网址、电话、WiFi，Q 级纠错，四模块静区，编码后上限 600 字节。Web 导出 1200 像素 PNG 和 SVG，小程序保存相册。内容不上传、不写历史，分享入口不传码值 |
| 单位换算 | `/convert/` | `convert/units/index` | 长度、质量、温度、面积、体积、速度、时间、存储、带宽。输入 180cm、32°F 或 100Mbps，点结果反算。Decimal.js 以 60 位精度运算，结果取 15 位有效数字，反算使用显示值。斤为中国市斤，gal 为美制液体加仑 |
| 世界时间 | `/time/` | `time/world/index` | 最多 8 城，以首城为基准。以 15 分钟步长预览过去 12 至未来 24 小时。按当地工作日 09–18 时提示，不计算假期。天空按当地钟点切换。城市记在本机，小程序仅分享城市列表 |

小程序底栏保留首页和我的。收藏、最近 12 个工具仅保存标识。旧工作台和工具箱保留在 `pages/home/Workbench.tsx` 与 `pages/tools`。二维码使用 qrcode-generator，世界时间使用 moment-timezone 的十年范围 IANA 数据，发布前定期更新版本和锁文件，重测夏令时。仅支持当前时间附近的规划。

### 接入工具

1. 在 [工具清单](doever-web/src/catalog.json) 添加记录。slug 使用唯一小写英文、数字与短横线，path 固定为 `/slug/`。填写 title、category、description、keywords、order、color、cover、icon、platforms、mini、published、recommended、isNew。后两项预留给推荐位和新品标识。
2. Web 页面放入 `doever-web/src/pages/tools/<slug>.tsx`，默认导出函数组件，自动懒加载。封面放在 public/portfolio，文件名为 cover 加 .svg。小程序在 src/app.config.ts 注册分包，mini 填完整路径，src/icons 放 icon 对应的 PNG。仅对实现的平台设置 web 或 mini，确认上线后设置 published。
3. 在仓库根执行 `node sync-tools.mjs`，再执行 `node sync-tools.mjs --check`。清单与共享纯函数以 Web 为源，同步到小程序后两端独立构建。新增共享文件须在脚本登记，两端独立安装实际使用的依赖。运行下文检查，复核入口、分享及窄屏表现。

[产品取舍](design/pages/tools/README.md) · [验收记录](design-qa.md)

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

### 语音工具的后端 AI 对话

后端使用 Spring AI 1.1.8。在对应环境配置中修改 `ai.provider`，重启后端即可切换。也可用环境变量 `AI_PROVIDER` 覆盖，已打包的 JAR 无需重新构建。

| 配置 | 模型 | 对话端点 | 读取超时 |
| --- | --- | --- | --- |
| `ai.provider=deepseek` | `deepseek-flash` | `https://api.deepseek.com/chat/completions` | 10 秒 |
| `ai.provider=ollama`（旧方案） | `qwen3.5:9b-q4_K_M` | `http://127.0.0.1:11434/v1/chat/completions` | 180 秒 |

两个提供商分别使用 `ai.deepseek.*` 和 `ai.ollama.*` 下的 `base-url`、`completions-path`、`model`、`api-key`、`read-timeout`。启动时只初始化选中的模型，不自动切换到其他服务。

**DeepSeek** 从 `doever-server` 目录启动时，dev 读取该目录下的 `application-local.properties`。文件已加入忽略规则，不放进源码资源目录。示例如下。

```properties
ai.deepseek.api-key=<你的 API Key>
```

test 和 prod 可通过 `DEEPSEEK_API_KEY` 配置，兼容原有的 `SPRING_AI_OPENAI_API_KEY`。缺少 DeepSeek 密钥时仍可启动，选用 DeepSeek 后调用返回业务错误 11001。密钥只放在服务端。不要启用 HTTP 报文或提示词日志。

**Ollama** 首次使用前，在后端所在机器上启动 Ollama 并执行 `ollama pull qwen3.5:9b-q4_K_M`。本地请求使用占位密钥 `ollama`，无需修改或删除 DeepSeek 密钥。容器或远程部署时请将 `ai.ollama.base-url` 改为后端可达的 Ollama 地址。

在业务类中通过构造器注入 `com.doever.service.AiService`。每次调用独立，不保存历史。

```java
String answer = aiService.chat("你好，请介绍一下自己");
String summary = aiService.chat("用一句话概括输入", text);
```

空白消息对应 40000，超时、上游失败和空回复分别对应 11002、11003、11004。默认连接超时 3 秒，读取超时按上表配置，不自动重试。

日常 `mvn test` 和 `mvn clean package` 不调用真实模型。在后端目录执行 `mvn -Dtest=DeepSeekIT test` 会向 DeepSeek 发送一次固定短句，可能产生费用。该测试始终选择 DeepSeek，即使日常配置为 Ollama 也会访问云端。

### 文字转语音

Web 进入 [文字转语音](http://localhost:5173/tts)，小程序从首页进入。输入个人访问码加载四种音色。每次提交最多 2000 个 UTF-16 代码单元，适合单题和已有解析。开启 AI 时会将分段原文发给当前配置的大模型（dev 默认 DeepSeek），只接受提问、解释、答案、举例、总结标签。未配置密钥、超时或返回无效标签时使用默认语气。关闭 AI 后跳过语义分析，dev 仍调用百炼合成。系统不生成答案或润色原文。

#### 语音转文字

小程序从工作台或工具箱打开「语音转文字」，允许麦克风后开始录音，支持暂停、继续、结束和回听。也可从微信聊天选择 MP3、WAV 或 M4A 文件。单次最多 5 分钟、8 MiB，点「转成文字」才会上传。识别后可回听校对、复制、存到本机或送去朗读。手动保存的最近 20 份文字仅存在当前设备，可单独删除，退出访问码不会删除本机转写稿。Web 在文字模式加载音色后可导入音频，超过 2000 字时请复制后分段朗读。

旧方案使用 FFmpeg 将音频解码为 16 kHz 单声道，再用本机 SenseVoice 自动识别。长音频优先在低音量处切段。转写临时文件在请求结束时清理，不入 SQLite 或 OSS。另行生成朗读时沿用文字任务的存储及 AI 设置。微信发布前需在小程序隐私保护指引中如实说明录音及文件用途，并在真机检验麦克风授权和中断恢复。

在 doever-server 目录执行以下示例部署 Python 3.11 运行环境，确保 Java 服务账号可以读取目录并从 PATH 执行 FFmpeg。模型和脚本位于 `ASR_HOME`（默认 /opt/doever/asr），与 Spring Boot 同机，无需另开端口。反向代理 /api/tts/ 建议设置 `client_max_body_size 12m;` 和 `proxy_read_timeout 300s;`，容纳 Base64 请求。未安装时仅转写功能不可用。

```sh
export ASR_HOME=/opt/doever/asr
mkdir -p "$ASR_HOME"
cp transcribe.py "$ASR_HOME/"
python3.11 -m venv "$ASR_HOME/venv"
"$ASR_HOME/venv/bin/pip" install sherpa-onnx==2.0.4 numpy==2.4.6
base=https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main
curl -fLsS "$base/tokens.txt" -o "$ASR_HOME/tokens.txt"
curl -fLsS "$base/model.int8.onnx" -o "$ASR_HOME/model.int8.onnx"
echo "c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51  $ASR_HOME/model.int8.onnx" | sha256sum -c -
```

#### 图片转语音

小程序在工作台或工具箱打开「图片转语音」，拍照或从相册选一张图，点预览可放大。选择音色后点「识别并朗读」，留在当前页等待识别，提交成功进入播放器，合成完成自动播放。打开「朗读前先校对」可先复制或修改文字。识别稿只保留在当前页，独立于文字草稿。Web 在文字模式加载音色后可从图片导入，校对后点生成。

仅识别图中文字，不描述场景。单张 JPEG / PNG 最多 3 MiB、1600 万像素，结果最多 2000 个 UTF-16 代码单元。请分段拍摄长文，重要数字、手写内容和多栏排版建议打开校对。开发环境使用百炼 OCR。旧方案中图片发送给后端配置的 Ollama 视觉模型（沿用 ai.ollama.*，即使对话选择 DeepSeek），应用不保存原图。生成后沿用文字任务的历史、存储及语义分析配置，开启 AI 时识别文字可能发送给当前对话服务。反向代理需允许含 Base64 的 JSON 请求（建议至少 5 MiB），读取超时建议 200 秒以上。

在后端目录运行 `mvn -Dtest=ImageRecognitionIT test`，使用本机中文字体、Ollama、Breeze、参考音色和 FFmpeg 验证 JPEG 识别到 MP3 生成，使用测试库与本地存储。

#### 网页转语音

Web 在朗读页选择「网页链接」，小程序在朗读页点「网页转语音」。粘贴公开文章链接、选择音色后直接生成。服务端读取静态 HTML，清理导航和广告，将长文分段提炼后生成最多 2000 个 UTF-16 代码单元的中文精简讲稿。开发环境使用 DeepSeek 提炼网页。旧方案通过 `ai.ollama.*` 指定的本地模型生成讲稿。语义开关仅控制是否额外使用该模型调整语气，不会切换到 DeepSeek。讲稿可能遗漏细节，请对照原文核实。

仅接受最长 2048 个 UTF-16 单元的 HTTP/HTTPS 域名链接，使用默认端口和公网 IPv4，最多跟随 3 次重定向，每次连接检查目标地址。页面上限 2 MiB，提取正文长度为 60 至 24000 个 UTF-16 单元。登录、验证码和依赖脚本加载的页面请手动复制正文。链接和讲稿随历史记录保存，不保存 HTML，请勿提交带私密令牌的链接。

在后端目录执行 `mvn -Dtest=WebSpeechIT test` 可用 IANA 英文公开文章验证本地 Ollama、Breeze、参考音色和 FFmpeg，使用内存数据库及临时音频，不上传 OSS。普通测试不请求公网。

#### 配置与存储

- Ollama 默认使用 `qwen3.5:9b-q4_K_M`。按服务器 `ollama list` 的实际名称配置 `AI_OLLAMA_MODEL`。朗读分类请求使用原生 `/api/chat`，关闭思考并限制 JSON 标签。其他对话使用上表兼容端点。
- Java 通过 SQLite JDBC 内置驱动打开 `~/.doever/doever.db`，不需要安装数据库服务或命令行程序。可用 `TTS_DATABASE` 指定可写的持久路径。单后端实例独占此数据库。保护目录权限，备份时使用 SQLite 在线备份或先正常停机。
- 配置 `TTS_ACCESS_CODE`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`。区域默认 `OSS_REGION=cn-hangzhou`，桶默认 `OSS_BUCKET=example-private-bucket`。使用仅有该桶 `tts/` 前缀读写及设置私有对象权限的 RAM 身份。生产从服务端环境注入，开发可写入被忽略的 `doever-server/application-local.properties`，属性名依次为 `tts.access-code`、`oss.access-key-id`、`oss.access-key-secret`。不要放进小程序、Web 或 JAR。
- 新成品以私有 MP3 保存到 `tts/yyyy/MM/dd/{任务ID}.mp3`。按任务创建时的北京时间归档，例如 `tts/2026/12/16/{任务ID}.mp3`。启动时自动给 SQLite 的 speech 表增加可空 oss_key 列，跨日合成和重复使用不会改变路径。旧记录的 oss_key 为空，仍从 `tts/{任务ID}.mp3` 读取和删除，无需迁移。应用不自动清理 OSS 成品。原文、章节、语气降级标记、进度和收藏保存在 SQLite。后端通过随机播放地址代理 OSS，首次读取缓存到临时目录，支持 Range。原文和音频长期保留，注意存储费用、备份和桶生命周期。不要将该单用户服务用于多人隔离。
- Mac 开发时可从后端目录执行 `HF_HUB_OFFLINE=1 ../../breezeTTS2/.venv/bin/python breeze_mac.py`，依赖相邻的 Apple Silicon MLX 工程与已下载的 4bit 权重。可通过 `BREEZE_MLX_HOME` 和 `BREEZE_MLX_MODEL` 覆盖路径和模型。另一个终端执行 `./breeze.sh voices`。Mac 适配器只用于开发。服务器运行独立 Q8 进程，默认 `TTS_URL=http://127.0.0.1:8137`，需支持 multipart POST `/v1/audio/speech` 的 text、instruction、ref_audio、ref_text、cfg_scale 字段，返回 24 kHz 单声道 s16le PCM 和 X-Sample-Rate、X-Sample-Format。

#### CPU 部署

以下脚本针对带 AVX2 的 Linux x86_64，使用 [Breeze-TTS-2.cpp](https://github.com/HoppouAI/Breeze-TTS-2.cpp) 和固定版本的 [Q8_0 权重](https://huggingface.co/HoppouAI/Breeze-TTS-2.cpp)。自托管模型和输出限研究、非商业用途，部署前阅读[模型许可](https://huggingface.co/BreezeBlue/Breeze-TTS-2/blob/main/LICENSE)。仅供本人访问。使用非特权用户，在 doever-server 下运行。需要 Git、CMake 3.19+、C++17 编译器、Make、curl、sha256sum 和带 MP3 编码器的 FFmpeg。预留权重、编译和音频临时空间。已安装 Q8 服务时无需重新安装，确认兼容下方协议即可。

```sh
# 终端一，首次编译并校验模型。默认安装至 ~/.doever/breeze
./breeze.sh install
./breeze.sh start
# 终端二，等待预热完成
curl --noproxy '*' -fsS http://127.0.0.1:8137/health
./breeze.sh voices
# 在 Bash 中从终端读取个人访问码，建议使用密码管理器生成高强度随机值
read -rs -p '个人访问码 ' TTS_ACCESS_CODE
export TTS_ACCESS_CODE
mvn spring-boot:run
```

`start` 前台运行，Ctrl+C 停止。长期运行由进程管理器以同一用户启动该命令。默认只监听 127.0.0.1:8137，关闭 WebSocket。不要将模型端口暴露到公网。BREEZE_HOME 可覆盖安装目录。TTS_URL 可覆盖 Java 和音色脚本访问的推理地址。TTS_VOICE_DIR 默认 ~/.doever/voices，脚本和 Java 需指向同一目录。四个参考 WAV 依次为 male_calm、female_clear、male_young、female_soft。请试听确认音色及转写一致性，脚本会保留已有文件。若需重做，移走对应 WAV 并修改脚本中该音色的种子后重新生成。参考句为“你好，欢迎来到今天的学习时间。让我们一起梳理思路，找到问题的答案。”

公网只开放 HTTPS，反向代理保留 Range 请求头，不记录访问码、请求体或音频 URL，限制请求频率和正文大小。微信小程序配置对应 HTTPS 合法域名。未设置 TTS_ACCESS_CODE 时拒绝访问。Web 访问码仅在页面内存中，小程序保存在本机缓存，退出连接时清除。所有持码设备共享任务、进度和收藏。通过同一用户在空闲服务器执行 `python3 benchmark-tts.py`，需设置相同访问码、PORT（默认 18080），依次测试 100、500、2000 字和进程累计峰值内存，不调用云端模型。正式联调再打开 AI 对比同题语气及多段音色一致性。

#### 接口与生命周期

JSON 接口使用 X-TTS-Code 请求头，沿用 code、message、data、traceId。地址相对于两端 API 基址（默认 /api）。

| 方法和路径 | 输入或输出 |
| --- | --- |
| GET /tts/voices | 音色数组，每项含 id、name、previewUrl |
| POST /tts/tasks | 提交 `{"text":"为什么？","voiceId":"male_calm","semanticEnabled":true}`，返回任务。可选 terms 对象按最长原词优先替换读音，最多 40 对，原词 60 字、读音 80 字 |
| POST /tts/transcribe | 使用 X-TTS-Code，提交 `{"audio":"不含 data URL 前缀的 Base64"}`，成功 data 为转写字符串。空值或超过 11184812 字符返回 40000。12019 音频无效，12020 超过 5 分钟，12021 未识别到人声，12022 服务不可用或超过 120 秒，12023 另一段正在转写。一次处理一段 |
| POST /tts/recognize | 提交 `{"image":"不含 data URL 前缀的 Base64"}`，成功 data 为原文字符串。12002 识别繁忙，12015 图片不合规，12016 未读到文字，12017 内容过长，12018 视觉模型失败。空值或编码超过 4194304 字符返回 40000 |
| POST /tts/web-tasks | 提交 `{"url":"https://www.iana.org/help/example-domains","voiceId":"male_calm","semanticEnabled":true}`，可选 terms 同文字任务，返回排队任务 |
| GET /tts/tasks/{id} | 每 2 秒查询 id、status、progress、fallback、audioUrl、error |
| GET /tts/tasks?offset=0 | 按创建时间倒序，最多 30 条，列表不返回播放地址。resume=true 时仅返回最近未听完的一条 |
| POST /tts/tasks/{id}/playback | 提交 `{"position":3.2,"bookmarked":true}`，单位为秒，成功 data 为 null |
| DELETE /tts/tasks/{id} | 需个人访问码。仅已完成或失败可删除，成功返回 data 为 null，清除记录、成品音频和播放令牌。排队、分析、合成中返回 12007 |
| GET /tts/audio/{token} | 以随机 URL 授权，支持 Range，试听返回 WAV，成品返回 MP3 |

网页每次提交都会重新读取。文字提交可能返回已有任务（包括已完成并带 audioUrl 的任务）。单实例按原文、音色及参考 WAV、语义开关、排序后的术语、模型版本、CFG 和处理版本去重。命中后沿用原 ID、收藏和播放位置并移到最近任务顶部，删除会删除这一条共享记录。失败、语义降级成品、音频缺失及升级前无指纹的任务不会作为成品复用。更换模型权重时更新 TTS_MODEL_VERSION。TTS_CFG_SCALE 支持 1 和 3，默认 1，设置为 3 可恢复原有引导强度。

同语气连续短句合并至多 120 个 UTF-16 单元，保留疑问、标题和段落边界。日志按任务 ID 记录排队 queueMs、总计 totalMs、分阶段 stagesMs（语义分析及分段、合成、转码、上传、波形与持久化），不写原文。Linux 安装脚本会应用 breeze-threads.patch，启动 Breeze 前通过 BREEZE_CPU_THREADS 指定 GGML CPU 线程数，未设置时沿用上游默认。已有安装需重新构建后生效。

网页任务在 PENDING 后增加 FETCHING（读取网页）、READING（分析文章）、WRITING（生成讲稿），之后复用语音流程。sourceUrl 为提交链接，文字任务为 null。网页任务的 text 在讲稿生成前为空字符串，之后为讲稿。12008 表示链接不合规，异步失败通过 FAILED 的 error 展示原因，包括读取失败（12009）、正文不足（12010）、正文过长（12011）、模型生成失败（12012）、网站要求安全验证（12013）及网站拒绝访问（12014）。

文字任务从 PENDING 经可选 ANALYZING 和 SYNTHESIZING 进入 COMPLETED 或 FAILED。progress 为已完成分段的估算百分比，fallback 表示语义分析降级，未生成时 audioUrl 为 null，无错误时 error 为 null。错误码 12001 为访问码无效或未启用，12002 为队列已满，12003 为任务或音频失效，12004 为参考音色未安装，12005 为 OSS 存储错误，12006 为 SQLite 错误。参数错误 40000。

任务另含 title、text、voiceId、semanticEnabled、duration、position、bookmarked、waveform 和 chapters。时长与位置均为秒，章节为 title、start、text。新版波形按 PCM 分成 72 个采样区间。Markdown 标题和编号追问可生成章节，普通文本按朗读段落定位。

单实例串行推理，最多等待 5 个任务。重启保留已完成记录，未完成任务标记失败，可重新提交。成品播放令牌最长 24 小时，过期或重启后重新查询详情即可。试听地址在重启后更新。临时目录位于 java.io.tmpdir 下的 doever-tts-*，异常终止可能留有文件，需配合主机临时目录清理策略。常规测试使用模拟推理服务，未安装 FFmpeg 时跳过转码集成测试。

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

微信开发者工具导入 doever-mini，项目配置指向 dist。首次进入「我的」填写服务端个人访问码。提交朗读后进入任务列表，自动刷新进度，完成后点击播放。最近任务和历史列表均可确认删除已结束任务。首页提供搜索、分类、最近和收藏，我的保留访问码、历史任务与术语管理。朗读支持粘贴、导入 UTF-8 TXT/Markdown、术语读音、试听、分段定位、原文、收藏、倍速、定时关闭与保存 MP3。选择保存时仅打开微信文件选择界面，发送由用户确认。后台音频能力和文件分享需用实际 AppID 真机验证。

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
npm run lint && npm run typecheck && npm test && npm run build
# 将 dist 作为静态站点发布

# doever-mini
npm run typecheck && npm run build
# 使用微信开发者工具检查、预览并上传 dist
```
