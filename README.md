# DoEver · 天上地下，无所不能

服务端、Web、微信小程序和原生 iOS 应用独立安装、启动和发布。后端连接本机 PostgreSQL 并自动建表，开发环境默认调用云端模型，朗读成品保存到本机。创作助手、云端语音和智能记账共用个人访问码。

| 目录 | 技术栈 | 入口与职责 |
| --- | --- | --- |
| doever-server | JDK 21、Spring Boot 3.5.16、Maven、springdoc 2.8.16 | com.doever 下的 controller、common、exception、config 分别负责接口、协议、异常和基础配置 |
| doever-web | React 18、TypeScript 5、Vite 7、React Router 7、Axios | src/main.tsx 管理布局、路由、懒加载、404 和错误边界。请求拦截器与 useFeedback 统一管理提示和并发加载状态 |
| doever-mini | Taro 4.3.3、React 18、TypeScript 5、Webpack 5 | src/app.config.ts 注册首页、我的和按需加载的工具分包。开发联调页保留在 check/test/index |
| doever-ios | SwiftUI、iOS / iPadOS 17+ | [DoEver.xcodeproj](doever-ios/DoEver.xcodeproj) 支持小程序对应的八个工具，含单元测试和界面测试 |
| design | 已有品牌资产和设计规范 | 各端保留所用资源副本，构建不依赖其他目录 |

## Web 作品集

首页 `/` 展示 18 个可用作品，支持分类、关键词搜索和列表切换。「AI 分身」默认排在「AI 创作助手」之后，点击直接打开当前页的对话弹窗。关于页 `/about` 自动统计已上线数量，个人资料、实验状态及联系方式由 `doever-web/src/profile.ts` 维护。联系方式填写完整链接（邮箱用 mailto:），留空隐藏。

导航「小程序」支持鼠标悬浮预览，手机点按或键盘打开大图。「关于我」联系方式处的小尺寸个人微信码可放大。两张码都可保存，资源位于 `doever-web/public/portfolio/` 下的 `mini-program.jpg` 和 `wechat.png`。更换个人码时只使用带白边的方形码区。

点击视图切换旁的「排序」，拖动作品左侧的手柄，或用按钮上移、下移、移到最前。排序面板始终列出全部作品。点「保存」后，网格、列表、分类和搜索结果沿用同一顺序，作品编号不变。「恢复默认」也需保存才生效，取消或按 Esc 会放弃本次修改。顺序只保存在当前浏览器，新增作品排在末尾。

原接口联调页移至 `/test`，旧地址 `/tts` 进入 `/voice/` 云端模式。生产构建为各工具生成带标题、简介、Open Graph 和 WebApplication 结构化数据的目录首页。部署时先匹配静态文件与目录 index.html，再将其他前端路由回退到根 index.html，API 独立处理。分享平台对相对路径和 SVG 封面的支持不同，部署后需检查抓取结果。

## 工具清单

| 工具 | Web 路径 | 微信小程序 | 使用提示 |
| --- | --- | --- | --- |
| AI 创作助手 | `/agent/` | 不提供 | 多模型对话、角色、文生图、图生图、文生视频、首尾帧视频、个人资产库 |
| 文字转语音 | `/voice/` | `tts/reader/index` | Web 本地中文朗读免码，点句试听、调速。两端可凭个人访问码选择千问角色、生成和保存 MP3 |
| 灵感配色 | `/palette/` | 不提供 | 空格换组、锁色、撤销、复制色值与 CSS、下载海报。拖入、选择或粘贴 JPG、PNG、WebP，本机取色，限 8 MiB |
| 二维码生成器 | `/qr/` | `qr/create/index` | 文本、网址、电话、WiFi，Q 级纠错，四模块静区，编码后上限 600 字节。Web 导出 1200 像素 PNG 和 SVG，小程序保存相册。内容不上传、不写历史，分享入口不传码值 |
| 单位换算 | `/convert/` | `convert/units/index` | 长度、质量、温度、面积、体积、速度、时间、存储、带宽。输入 180cm、32°F 或 100Mbps，点结果反算。Decimal.js 以 60 位精度运算，结果取 15 位有效数字，反算使用显示值。斤为中国市斤，gal 为美制液体加仑 |
| 世界时间 | `/time/` | `time/world/index` | 最多 8 城，以首城为基准。以 15 分钟步长预览过去 12 至未来 24 小时。按当地工作日 09–18 时提示，不计算假期。天空按当地钟点切换。城市记在本机，小程序仅分享城市列表 |
| 专注时钟 | `/focus/` | 不提供 | 拖动表圈选择 1 至 60 分钟，分设专注和休息时长。任务和进度保存在本机，返回时按截止时间补计，按完成日统计专注轮次和分钟。后台、刷新或关闭页面后不保证响铃 |
| 轻阅读 | `/reader/` | 不提供 | 粘贴文章或导入 UTF-8 TXT、Markdown，最多 400 KB、10 万字符、4000 行。章节目录、三种纸色、字体和字号。点段落右侧书签摘录，按原文顺序导出 TXT。文章和摘录仅保留在当前页面 |
| 天气明信片 | `/weather/` | 不提供 | 手动选天气、时段，填写日期、地点、气温和寄语，下载 1500×1000 PNG。无需定位，不请求实况数据 |
| 灵感便签 | `/notes/` | 不提供 | 五色便签，支持 #标签、置顶、搜索、复制及编辑。助手回复可直接存入 |
| 白噪音 | `/sound/` | 不提供 | 点击播放后用 Web Audio 合成雨、风、海浪、白噪声。四组场景，支持记住一组混音。定时结束前 10 秒渐弱，暂停后重新计时，离开页面停播 |
| 儿童创意乐园 | `/kids/` | 不提供 | 创作、解谜、探索三个海湾，共九款游戏。原像素画板 `/pixel/` 自动进入乐园中的画板 |
| 随机提问 | `/random/` | 不提供 | 四个主题 40 道题，同轮不重复，可回看上一题、检索答案并对照重答 |
| 图片压缩 | `/compress/` | `compress/edit/index` | 按每张 1–20480 KB 上限自动试压，或指定画质、长边。Web 支持拖动分界线对照、放大和 ZIP 下载，小程序按住看原图、批量存相册 |
| 证件照制作 | `/id-photo/` | `id-photo/edit/index` | 5 种常用规格或自定义像素。拖动、缩放、旋转、纯色换底。单张可限 10–500 KB，六寸相纸自动排版，附裁切标记 |
| 记账本 | `/ledger/` | `ledger/book/index` | 口述或输入多笔收支自动分笔入账，支持改上一笔金额、整批撤销、手动记账、复用记录和月度检索 |
| 家庭储物清单 | `/inventory/` | `inventory/home/index` | 拍照或选图，口述位置自动填表，支持物品、别名和位置检索、批量收纳与整处搬动 |

便签、随机提问的单条内容上限为 5 万字符，支持 Ctrl/⌘ + Enter 保存、撤销最近一次删除和导出 TXT。草稿保存在当前标签页，已保存数据保存在当前浏览器，不按访问码隔离。共用设备时留意隐私，清理站点数据前请导出重要内容。

AI 创作助手回复下方的「轻阅读」在原对话上方打开排版视图，「存便签」经确认后把该条回复写入本机。这两项操作不额外调用模型，不将正文写入链接。其他五项使用本机即时操作，随机提问的私人答案不传给模型。

小程序底栏保留首页和我的。收藏、最近 12 个工具仅保存标识。旧工作台和工具箱保留在 `pages/home/Workbench.tsx` 与 `pages/tools`。二维码使用 qrcode-generator，世界时间使用 moment-timezone 的十年范围 IANA 数据，发布前定期更新版本和锁文件，重测夏令时。仅支持当前时间附近的规划。

### 记账本与家庭储物清单

两端各自保存在当前浏览器站点或小程序本机存储中，不跨端同步，不按访问码或家庭成员隔离。换浏览器、换站点或清理存储后无法从服务器恢复。分享使用静态封面和工具路径。两个工具都不将个人记录接入创作助手，避免账单或家庭位置留在聊天历史中。

**记账本**　点手动记账即可离线录入。语音和智能文字记账使用个人访问码。Web 在 HTTPS 或本机地址使用支持 MediaRecorder 和 Web Audio 的浏览器。小程序需麦克风授权。每段最长 60 秒，点完成后录音交由 `POST /api/tts/transcribe` 转写，随即将本次文字与设备当地日期交给 `ai.provider` 配置的模型。dev 默认使用百炼转写和 DeepSeek 解析，需配置两项密钥，会产生调用费用。账本历史不随请求发送。不要口述或输入敏感资料。

例如说“早饭十块，牙膏六块，一杯咖啡九块九，烟十六”得到四笔共 41.90 元，再说“最近的一条记录价格改为20”会把最后录入的烟改为 20.00 元，合计 45.90 元。最近按录入先后确定，与查看的月份和消费日期无关。仅保存名称、收支、金额、分类、日期和本机标识。自动入账后请核对结果，可整批撤销上次操作，点一笔可编辑、删除或复用到今天。Web 可导出整月 CSV。

**家庭储物清单**　口述或输入“在梳妆台抽屉存了身份证和护照”，会填入两件物品和一个位置。没说房间可留空，保存时归到“未分房间”。“主卧的一个抽屉存了钥匙”会填入主卧、抽屉、钥匙。解析结果可以修改，确认保存后才写入清单。一次说一个位置，含糊或不常见的说法请手动核对。

语音使用个人码和现有 `/tts/transcribe`，最长 60 秒，完成后上传本次录音。转写后的文字在本机按常见中文句式拆分。打字填表和文字查找无需访问码，名称、别名、备注、房间、位置可用空格组合搜索。小程序还支持语音查找。请避免在录音中读出证件号码等敏感内容。

每条记录可附一张本机照片。Web 选取或拖入 20 MB 以内、至多 6400 万像素的 JPG、PNG、WebP，压缩至长边不超过 1600 像素后保存到当前站点的 IndexedDB。微信可拍摄或从相册选取，压缩至长边不超过 1280 像素后存入小程序用户目录。照片不发送到服务器。点缩略图查看大图，编辑时可替换或移除。清除站点数据或小程序数据可能同时删除照片和文字。Web 导出 TXT 仅含文字。

同处多件可用顿号、逗号、分号或换行隔开，共用一张照片、同样的数量和备注。最多 1000 条，每条 1 至 9999 件。可复制位置、整处搬动、撤销最近一次操作。微信发布前需登记相机、相册、录音和文件用途，真机检查授权、录音中断与重启后查看照片。

#### 智能记账接口

`POST /api/ledger/parse` 需要 `X-TTS-Code`，正文示例为 `{"text":"昨天一杯咖啡九块九","today":"2026-12-22"}`。输入 1 至 500 字，日期用 YYYY-MM-DD。沿用 `code/message/data/traceId`，成功时 data 内的 actions 按口述顺序包含 1 至 20 项，失败时 data 为 null。接口本身不存账。

| 操作 | 返回项示例 |
| --- | --- |
| 新增 | `{"op":"add","amount":"9.90","title":"咖啡","kind":"expense","category":"餐饮","date":"2026-12-21"}` |
| 修改最后录入的一笔 | `{"op":"updateLast","amount":"20.00"}` |

金额为 0.01 至 99999999.99 元的两位小数字符串，kind 为 expense 或 income。名称最多 16 字，日期从 1900-01-01 到 today。分类有餐饮、交通、购物、日用、住房、娱乐、医疗、学习、工资、其他。两端先校验整批数据再写入。40000 参数错误，12001 访问码无效，15001 语义或金额不明确，15002 模型结果不合规，15003 解析繁忙，11001 至 11004 为通用模型错误。转写错误码同下方语音接口。

后端常规测试使用模拟模型。单独运行 `mvn -Dtest=CloudLedgerIT test` 会使用合成语音验证真实转写和记账解析，会产生费用。共享账本及储物逻辑以 Web 源码为准，修改后在根目录运行 `node sync-tools.mjs` 和 `node sync-tools.mjs --check`。

### 儿童创意乐园

从 Web 首页的「儿童乐园」或「儿童创意乐园」作品卡片进入。地图下方切换创作、解谜与探索，点击岛屿开始游戏，左上角回到对应海湾。右上角可分别开关背景音乐、游戏音效与英语朗读。默认关闭背景音乐，首次操作后才能播放。切到后台暂停，回到页面后再操作即可恢复音频能力。音乐积木暂停乐园配乐，试听开关沿用游戏音效偏好，乐曲播放与停止由谱面控制。

| 游戏 | 玩法和进度 |
| --- | --- |
| [像素拼豆画板](/kids/pixel/) | 8、16、32 格画布，拼豆与像素切换。6 张图案可选自动或手动配色临摹，支持连续补线、镜像、吸色、填充、64 步撤销重做、上一张备份与 24 份收藏。透明 PNG 可按原尺寸或 1024 像素导出，SVG 图纸含行列、色号、色值和用量。色号仅用于对照本张图纸，实物颜色需按材料比对。 |
| [机器人指挥官](/kids/robot/) | 9 座岛屿和自由造岛。点按或拖动排列方向，先看预览航线，再单步、回退或连续执行。跳过海峡，收集星星后抵达红旗。自建地图会检查可达性。 |
| [魔法对称画板](/kids/symmetry/) | 镜像、旋转、万花筒可以重新排列已有笔迹。3 个连星挑战，支持自由画、旋转预览、8 份收藏和 2048 像素 PNG。每幅上限 512 笔、24000 个采样点。 |
| [英语寻宝记](/kids/treasure/) | 13 张地图、130 个词，包含水果、蔬菜、早餐、家居、衣物、洗漱、教室、农场、交通和玩具。看图、读词、猜谜每轮找 5 件物品，也能自由点读、按地图翻阅邮票册复听。保留旧地图的邮票和进度。单词和谜语使用预先合成的美式英语 MP3（Kokoro af_heart，24 kHz），从本站按需加载，无需设备英语音色或访问码。 |
| [色彩魔法实验室](/kids/color/) | 探索海湾。点按或拖动 7 种颜料，最多 16 滴，可逐色取回。9 个配色挑战、自由调色、24 份配方收藏与 PNG 色卡。通过 spectral.js 模拟颜料，实物效果取决于材料。 |
| [我的小小超市](/kids/market/) | 探索海湾。9 种商品、4 个任务与自由购物。按清单或预算选购，逐件扫码、付款、找零、核对小票。只使用游戏内的钱币。 |
| [小小水管工程师](/kids/pipes/) | 解谜海湾。9 关覆盖直管、转角、分支和环路。旋转管道时观察漏点与开花情况。自由画水路，再打乱成自己的关卡。 |
| [七巧板奇遇记](/kids/tangram/) | 解谜海湾。6 关从彩色提示逐步过渡到剪影，也可以自由拼画。支持拖放、点选、吸附、45° 旋转、翻面、16 份收藏和 2160 × 1560 PNG。 |
| [音乐积木](/kids/music/) | 创作海湾。点按或划过格子，叠加旋律、拍手和鼓点。3 种乐器、3 个搭旋律任务，A 段可复制或倒序接成 B 段。16 份收藏。下载为一遍完整乐曲的单声道 WAV，循环仅作用于播放。 |

游戏按需加载，无登录、对话入口或服务端存档。画板和关卡即时响应，语音只需固定词句，接入创作助手会增加操作和数据传输，因此保持独立。存档属于当前浏览器和站点，旧画板继续读取 `doever.pixel.v1`。两个画板各有一份自动草稿，同一画板在多个标签页同时创作以最后保存为准。重要作品请另存收藏并下载，清理站点数据会删除本机记录。

[设计取舍与验收清单](docs/kids.md)

### 本机图片处理

- 两端接受 JPG、PNG、WebP，导出静态 JPG，透明处铺白。Web 可选择、拖入或粘贴图片，单张最多 25 MiB、4000 万像素，压缩每批最多 10 张。小程序可拍照或从相册选择，单张最多 20 MiB、2400 万像素，压缩每批最多 9 张。原图和成品不上传，分享使用静态封面。微信可能暂存本地文件。
- 1 KB 按 1024 字节计算。压缩会先限制长边，达到画质下限仍超标时等比缩小。固定画质只限制长边，转码可能让小文件变大。Web 的「压缩」也可以直接读取创作助手对话和资产库里的可用图片，复用已有作品授权，原图只在浏览器中处理。对象存储需允许站点跨域 GET，读取失败可下载后手选。
- 证件照单张严格保留选定像素，无法满足体积时提示放宽上限。自定义宽高各 100–1200 像素，长短边比不超过 2。取景线仅作参考，不做官方合规检测。换底从上方两角估计背景，适合纯色墙面，复杂背景、阴影或相似颜色的衣服可能影响边缘，导出前检查发丝和肩线。整版 1800 × 1200 像素，冲印时选 6 × 4 英寸、无额外裁切或留白。证件照只在独立工具中编辑，不传给助手。
- 内置示例来自 Unsplash 的[湖畔风景](https://images.unsplash.com/photo-1470770841072-f978cf4d019e)和[正面人像](https://images.unsplash.com/photo-1500648767791-00dcc994a43e)，随项目本地加载。素材使用参见 [Unsplash License](https://unsplash.com/license)。

### 接入工具

1. 在 [工具清单](doever-web/src/catalog.json) 添加记录。slug 使用唯一小写英文、数字与短横线，path 固定为 `/slug/`。填写 title、category、description、keywords、order、color、cover、icon、platforms、mini、published、recommended、isNew。后两项预留给推荐位和新品标识。
2. Web 页面放入 `doever-web/src/pages/tools/<slug>.tsx`，默认导出函数组件，自动懒加载。封面放在 public/portfolio，文件名为 cover 加 .svg。小程序在 src/app.config.ts 注册分包，mini 填完整路径，src/icons 放 icon 对应的 PNG。仅对实现的平台设置 web 或 mini，确认上线后设置 published。
3. 在仓库根执行 `node sync-tools.mjs`，再执行 `node sync-tools.mjs --check`。清单与共享纯函数以 Web 为源，同步到小程序后两端独立构建。新增共享文件须在脚本登记，两端独立安装实际使用的依赖。运行下文检查，复核入口、分享及窄屏表现。

[产品取舍](design/pages/tools/README.md) · [验收记录](design-qa.md)

## ECS 云端部署

生产使用 [Docker Compose](deploy/compose.yaml)，Caddy 自动签发和续期 HTTPS，Nginx 托管 Web 并代理同源 `/api`，Spring Boot 使用 JRE 21 和 FFmpeg，PostgreSQL 16 使用持久卷。生产 Web 构建设置 `VITE_CLOUD_ONLY=true`，后端使用 `AGENT_CLOUD_ONLY=true`、`AI_PROVIDER=deepseek`、`DASHSCOPE_ENABLED=true`。分身挂载公开索引，使用关键词检索和千问，无需部署 Ollama、Python 或本机向量模型。小程序单独构建，发布时指定 `TARO_APP_API_URL=https://example.com/api` 并配置微信合法域名。

在项目根目录从 `.env.example` 创建权限为 600 的 `.env`，按实际环境填写每行一个 `KEY=value`，不加引号。已有环境变量优先。设置 SSH 目标 `DOEVER_HOST`、网站域名 `SITE_DOMAIN`、镜像仓库 `ACR_REGISTRY`（仅主机名，可带端口）、命名空间 `ACR_NAMESPACE`、登录账号 `ACR_USERNAME`、生产库名和用户 `DB_NAME`、`DB_USER` 以及 `OSS_REGION`、`OSS_BUCKET`。测试使用独立的 `TEST_DB_URL` 和 `TEST_DB_USER`。仓库密码只在登录时输入，不写进项目。

**日常发布** 在项目根目录使用 JDK 21、Maven、Node 22.12+、npm 10 和本地测试库。当前 Mac 可使用 Volta。省略版本号时自动生成 UTC 时间标签，每次发布请用新标签。

```sh
volta run --node 22.22.0 bash deploy/publish.sh
# 已使用 Node 22 时直接执行
bash deploy/publish.sh
```

两条命令任选其一。发布脚本检查工具同步、测试并编译后端，安装 Web 依赖、检查、测试和构建 Web。通过 SSH 将 JAR、dist 和构建文件发送到 ECS 临时目录，在 ECS 生成并推送 `doever-server` 和 `doever-web`，随后从 ACR 拉取并启动。日常发布保留原服务器的 Compose、Caddyfile、release.sh 和数据库。如旧部署依赖此前 JAR 中的 OSS 默认值，发布时会在服务器私有配置中补充缺失的桶和地域。更换仓库或手动升级 Compose 前，需同步服务器 `.env` 中的仓库、数据库与 OSS 配置，数据库名和用户须与既有卷一致，保留原密码。

**查看状态和回滚** 登录服务器后使用以下命令。回滚时选择已有的前后端同名标签，确认数据库结构兼容。镜像切换不恢复数据库，升级前可用下列命令导出备份并另存至安全位置，切勿执行 `docker compose down -v`。

```sh
cd /opt/doever
docker compose ps
docker compose logs --tail=80 server
umask 077
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "db-$(date +%Y%m%d-%H%M%S).dump"
bash release.sh 20261222-01
```

**仅新服务器初始化** 先安装 Docker 和 Compose v2 并启用开机启动。配置域名解析，部署账号需能创建 /opt/doever、设置文件归属和运行 Docker。在本地执行 `bash deploy/login.sh` 登录服务器端 ACR。备好本机 `doever-server/application-local.properties` 中 [init.sh](deploy/init.sh) 列出的七项配置和 `twin/.local/public-index.json` 及校验文件，然后运行 `bash deploy/init.sh` 和发布命令。初始化只适用于新目录和空数据库，会生成独立的随机数据库密码。已有服务器不要重复初始化。备份服务器的 `/opt/doever/.env`、`config/cloud.properties` 及数据库。更新云端配置或索引后运行 `docker compose restart server`。

**ECS 安全组** 建议使用专用普通安全组并检查网卡关联的所有组。公网入站仅开放 TCP 80、443，SSH 22 限管理端公网出口 /32。启用公网 IPv6 时分别设置 Web 的 ::/0 和 SSH 可信 /128。无需开放数据库、后端、Docker 管理和 Caddy 管理端口。普通组保留默认出站，没有组内互通需求时开启组内隔离。调整 SSH 前保持原会话，另开连接验证密钥和部署权限后再关闭全网 SSH 和密码登录。参见[阿里云安全组规则](https://help.aliyun.com/zh/ecs/user-guide/security-group-rules)。

## 本地运行

默认 dev 在本机运行 Spring Boot、PostgreSQL 和 FFmpeg，云端模型按调用计费。开发环境在被忽略的 `doever-server/application-local.properties` 中配置 `dashscope.api-key`（百炼北京地域）、`agent.admin-password`（管理发码）。`ai.deepseek.api-key` 用于网页讲稿和智能记账。也可使用对应环境变量，避免同名本地配置覆盖。不要提交密钥。

- 本地中文朗读只需要浏览器系统语音。云端纯文字合成在所有环境直接使用千问。dev 另使用百炼 qwen-vl-ocr 识图、fun-asr-flash-2026-06-15 转写、DeepSeek 生成网页讲稿。上传的图片、音频、链接及稿件可能传给对应服务商，请勿提交敏感内容。
- dev 默认将音频保存在 `~/.doever/dev-cloud/audio/`，不写入生产 OSS。端口 18080。小程序真机不能访问开发机的回环地址。其他环境可用 `DASHSCOPE_ENABLED` 切换识图、转写与讲稿服务，该开关不影响文字合成。
- 在后端目录运行 `mvn -Dtest=CloudSpeechIT#qwenOnly test` 用固定短句验证真实千问合成、MP3、复用及额度。运行整个 CloudSpeechIT 还会真实调用 OCR 和转写。都会产生少量费用。常规 `mvn test` 使用模拟服务。

使用 JDK 21、Maven 3.6.3 或更高版本、Node.js 22.12+ 和 npm 10。以下命令分别从根目录在三个终端执行。首次安装前确认 npm 和 Maven 仓库可用。

### 后端

开发环境默认连接 `jdbc:postgresql://localhost:5432/app_dev?currentSchema=doever`，用户名为 `app_user`。驱动从 `~/.pgpass` 读取密码，文件权限设为 `600`，主机名需匹配 `localhost`。也可用 `DB_URL`、`DB_USER` 和 `SPRING_DATASOURCE_PASSWORD` 覆盖开发连接。首次在已有的 app_dev 库中创建专用 schema，并创建测试库。已有时跳过对应命令。

```sh
psql -h localhost -U app_user -d app_dev -c 'CREATE SCHEMA IF NOT EXISTS doever'
createdb -h localhost -U app_user app_test
```

Maven 测试默认连接同一实例的 `app_test`，每个 Spring 测试上下文创建随机 schema，关闭时删除。可用 `TEST_DB_URL`、`TEST_DB_USER`、`TEST_DB_PASSWORD` 指定独立测试库。测试用户需要建 schema 权限。 本机可将测试库配置写入后端目录的 `.env.test.local`，按 Java properties 格式填写。

切换服务器时设置 `SPRING_PROFILES_ACTIVE=prod`、`DB_URL`（如 `jdbc:postgresql://db.example.com:5432/app_prod`）、`DB_USER` 和 `DB_PASSWORD`。提前创建目标库并授权应用用户在目标 schema 建表。启动后从空表开始，旧 SQLite 文件不会被读取或迁移。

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

### 每日游客码

在 Web `/agent/admin` 的「个人码与模型」中打开「每日游客码」，默认关闭。开启时立即生成当天的公开短码，在 Web 和微信小程序各个人访问码输入框下点按填入，仍需确认登录。按北京时间当日 23:59:59 到期，开启期间每日零点自动换码，重启后会补生成。关闭后停止展示和生成，已发凭证也无法继续访问。当日重新开启沿用原码和用量。

所有游客共享当天 **20 次对话、5 次图片、0 次视频**，授权当前模型清单中的所有模型，实际可用性仍取决于供应商配置。云端朗读当天累计 **5 次、10 分钟，单次最多 1 分钟**。每次使用短码登录获得独立凭证，角色、对话、作品和朗读历史按凭证隔离。退出、换日或丢失凭证后无法通过公开码恢复原记录，请及时保存成品。个人账号的用量与历史不受影响。

转写、识图、智能记账对游客分别设有每日共享 20 次的调用上限，校验通过后按请求计数，超限返回 13006，不占用对话、图片或朗读额度。接口沿用 `code/message/data/traceId`。短码和会话凭证均不进入 URL、日志或分享参数。

- `GET /api/agent/admin` 增加布尔字段 `guestEnabled`。`POST /api/agent/admin/guest` 使用 `X-Admin`，提交 `{"enabled":true}` 或 `{"enabled":false}`，成功 data 为 null。
- `GET /api/agent/guest` 无需登录，关闭时 data 为 null，开启时为 `{"code":"G-ABC234","expiresAt":"2026-12-22T23:59:59+08:00"}`。
- `POST /api/agent/guest/session` 提交 `{"code":"G-ABC234"}`，data 为会话凭证字符串，后续作为原有 `X-Agent` 或 `X-TTS-Code` 使用。参数不合法返回 40000，短码失效或管理未授权返回 13001，语音凭证失效返回 12001。

### AI 创作助手（仅 Web）

从首页打开 [AI 创作助手](http://localhost:5173/agent/)。访客可浏览预设角色，输入访问码后可查看自己的资产库。要实际使用，站主先登录 [管理后台](http://localhost:5173/agent/admin)，勾选授权模型、设置每日次数和有效期，生成并保存只显示一次的访问码。访问码是个人凭证，遗失后停用旧码并重新发放。不同访问码的账号、角色、对话和作品互相隔离。个人码同时用于云端语音、转写和智能记账。仅使用这些功能时，发码可不勾选创作模型。Web 同一标签页内切换工具共用已验证的个人码，刷新或退出后重新输入。小程序在本机缓存个人码，升级后清除旧语音码，退出时清除当前登录。管理员密码单独管理。

**后端环境配置**

| 变量 | 作用 |
| --- | --- |
| `AGENT_ADMIN_PASSWORD` | 独立管理员强密码，留空禁用登录。管理员令牌一小时有效，服务重启后失效。 |
| `DB_URL`、`DB_USER`、`DB_PASSWORD` | 生产环境 PostgreSQL JDBC 地址、用户名和密码。助手使用同库的 `agent_docs` 表。 |
| `DEEPSEEK_API_KEY`、`DASHSCOPE_API_KEY` | 复用现有 DeepSeek 和百炼配置。对话可选 DeepSeek、qwen-plus、qwen-flash。按实际地域和工作空间配置 `AGENT_DASH_URL`，默认 `https://dashscope.aliyuncs.com`，不带尾斜杠。 |
| `AI_OLLAMA_BASE_URL`、`AI_OLLAMA_MODEL` | 站主的 Ollama 地址和模型名，沿用下表配置。 |
| `AGENT_BUCKET`、`OSS_REGION`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET` | 媒体生成需显式启用私有 OSS 桶。凭证需具备 `agent/` 前缀读、写、设置私有 ACL 和删除权限，原有 `tts/` 权限不足。开发环境使用隔离桶，语音的 `oss.local` 开关不影响 Agent。 |
| `AGENT_CUSTOM_HOSTS`、`AGENT_ENCRYPTION_KEY` | 可选。前者列出信任的 HTTPS 域名，逗号分隔，不带端口或协议。后者使用独立随机 32 字节的 Base64 值，可在部署环境用 `openssl rand -base64 32` 生成并妥善备份。更换后需重新录入供应商密钥。 |

所有密钥只在服务端配置。自定义对话模型通过管理页填写显示名、模型名、根地址（例如 `https://example.org/v1`）和密钥，保存后再向指定用户授权。仅兼容 Chat Completions，密钥以 AES-GCM 加密保存。生产环境使用 HTTPS，限制管理入口和登录尝试频率，反向代理的读取超时要覆盖 180 秒的模型调用。

**对话与隐私**

- 选择八个预设角色或创建个人角色，设置头像符号、提示词和默认模型。对话逐段显示，支持停止、复制、Markdown 和代码块。向上翻阅时暂停自动滚动。上下文保留最近 28 条消息。单次输入最多 16000 字符，单个云端会话序列化上限 500000 字符，长会话可另开新对话。
- 在输入框的模型菜单中切换深度思考。默认关闭，各模型独立记忆当前页面的选择。DeepSeek Flash 使用 [thinking.type](https://api-docs.deepseek.com/guides/thinking_mode)，千问 Plus 和 Flash 使用 [enable_thinking](https://help.aliyun.com/zh/model-studio/deep-thinking)。两种 Ollama 连接依据 [模型能力](https://docs.ollama.com/api/show) 使用 [think 参数](https://docs.ollama.com/capabilities/thinking)。只显示思考状态，不展示或保存推理原文。自定义兼容接口需支持 SSE 流式回答，未声明思考协议时不显示开关。
- 用户电脑上的 Ollama 从网页直接连接回环地址。允许浏览器访问本地网络，按需将作品集源加入 Ollama 的 `OLLAMA_ORIGINS`，在设置中获取模型列表。离线时保留输入。选择本机模型时，服务器只收到额度检查占位消息，对话内容默认留在当前浏览器的 IndexedDB。清除站点数据会清除未同步的记录。
- 用户可将当前本机会话及后续消息主动同步到服务器。切换到站主或云端模型时，确认角色指令、本次输入和勾选的历史消息后另开会话。同步与发送历史分别授权。自定义角色由服务端保存。
- 普通对话根据输入推荐创作模式。切换至图片或视频后直接选择模型与画面设置，发送即提交，每次一张图片或一个视频，重新生成会消耗新的一次额度。按账号在浏览器记忆两种模式各自的模型与参数。素材发送前仅在本页预览。对话和资产库每 3 秒查询进行中的任务，显示实际阶段，作品保存后可直接查看、播放或下载。
- 资产库分图片和视频，按设备本地日期展示生成历史。可按状态和时间筛选，按生成时间正序或倒序排列。点击缩略图可连续预览、查看提示词与参数、下载或重新生成，图片还可直接压缩。
- 图片可用 Qwen Image 2.0 Pro（支持一张参考图）和万相 2.6。自动比例先识别明确比例或横竖方向，再采用参考图比例，无参考默认为方图。普通背景使用提示词控制，透明背景由服务端对生成的纯色底图去色并保存 PNG，适合边界清晰的主体。同色主体、细发和封闭孔洞可能残留底色，无法识别底色时任务会失败。
- 万相 2.6、2.7 支持文生视频。万相 2.7 图生视频要求首帧，可选尾帧，比例跟随首帧。清晰度 720P 或 1K（1080P），时长 3～15 秒。站主需要为访问码另行勾选 `wan2.7-t2v` 和 `wan2.7-i2v-2026-04-25`。使用前核对百炼工作空间、地域、计费和额度。
- 服务端内置 `creative-design`，通过中英文规则按题材、模型、参数和素材角色补充创意指令，不识别图片内容，不额外调用对话模型。原文留在作品记录中，优化提示词及约束只在服务端保存。仅向生成模型发送所需指令和素材临时地址，不发送聊天历史。

**接口与生命周期**

- 访客可通过 `GET /api/agent/generation/capabilities` 浏览内置媒体模型的公开规格。实际发送前以登录后的授权列表和可用状态为准。

- `GET /api/agent/state` 的媒体模型携带 `capability`。原 JSON `POST /api/agent/generate` 增加可选的 resolution、background、duration（秒）及 position（提交时的聊天消息数），ratio 兼容原有 wide、portrait、square。上传时使用相同路径的 multipart/form-data，job 为 application/json，reference 为参考图或首帧，lastFrame 为可选尾帧。图片为 JPG 或 PNG，每张不超过 5 MB，宽高 360～4096 像素，宽高比 1:4～4:1。反向代理请求体上限至少 11 MB。
- `POST /api/agent/generate/retry` 传新 id、原任务 retryOf、thread 和 position，按账号校验并复用指令、参数和素材。素材私有存储，OSS 需要允许桶内复制，随成品到期清理，失败任务从失败时按同类期限计算。素材到期需重新上传。错误 13006 表示素材不符合要求，13007 表示素材过期。

- `/api/agent` 沿用 `code/message/data/traceId`。个人请求带 `X-Agent`，管理请求带 `X-Admin`，凭证不放入 URL。管理员通过 `POST /admin/login` 获取令牌，`GET /admin` 查看用量，`POST /admin/account|model|retention` 管理访问码、模型和期限。
- `GET /state` 加载工作空间，`GET /usage` 查看当日用量，`POST /entry` 保存角色和会话，`DELETE /entry/{kind}/{id}` 删除，`POST /chat/stream` 流式对话，`POST /chat` 保留原接口和本机额度检查，`GET /ollama` 查询站主模型能力，`POST /generate` 按用户及请求 UUID 去重，`GET /works` 查询任务，`GET /works/{id}` 获取最长 10 分钟的私有签名地址。下载时带 `download=true`。签名链接有效期内可直接读取，请勿分享。
- 流式请求与原对话请求共用 model、messages，可附加布尔值 thinking。服务端按行输出 `application/x-ndjson`，每行使用标准响应，data 含 phase（connected、step、thinking、answer、done）和 text。仅 answer 追加正文，非零 code 或缺少 done 表示中断。反向代理应关闭此路由的响应缓冲，超时设置超过 195 秒。停止后保留已收到的部分正文，已经发出的请求可能仍会计费。
- Web 向 `/agent/chat/stream` 发起对话时固定传 `tools: true`，自动按需调用工具，可能联网查询。接口仍兼容省略该字段或传 false 的普通对话。step 的 text 为 JSON 字符串，包含 kind、label、value，供折叠记录、来源及工具卡片使用。当前问题会交由获授权且已配置的 DeepSeek 或千问 Plus / Flash 调度，优先当前模型。调度最多 8 轮、3 次搜索，150 秒后不再启动新一轮。没有可用调度模型时保留普通对话。用户本机 Ollama 默认不发出对话，开启云端协助并逐次确认后只发送本次输入。
- 搜索和天气需给访问码授权千问 Plus，通过百炼联网，复用 DASHSCOPE_API_KEY，可能产生额外费用。网页仅支持公开静态正文。二维码、配色和换算在浏览器执行。朗读卡片可直接打开编辑器，沿用卡片文字，默认本地模式，不自动播放或提交云端。聊天内容和卡片随会话保存，请勿输入密码或其他隐私信息。独立工具的本地处理规则不变。
- 站主在管理页为自己的访问码勾选“站主不限额”（unlimited），只允许一个，换码时先取消旧码标记。仍校验启用状态、期限和授权模型。每次对话计一次，调度和工具尝试按 planner-模型名、tool-工具名另行记录。
- 按北京时间每日重置额度。次数在请求通过校验并提交时计入，供应商失败也会占用次数。后台串行处理媒体，重启后恢复已记录任务号的视频查询，提交阶段中断的任务标记失败，避免重复计费。
- 会话长期保存。图片默认 90 天、视频 30 天，从成功时计算。管理页修改期限会影响现有文件。最后 7 天作品卡片提示到期，过期停止签发链接，后台每小时检查清理 OSS，保留提示词和参数。访问码自然到期后可读历史和下载有效作品，停用后禁止新的服务端访问。
- 普通 Maven 测试使用隔离数据库及模拟模型和 OSS。上线前用测试访问码分别验证对话、两种文生图、视频轮询、私有下载和短期清理。实际调用可能产生费用。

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

Web 进入 [文字转语音](http://localhost:5173/voice/)，小程序从首页进入。单次最多 2000 个 UTF-16 代码单元，替换术语后也受此限制。

- **本地生成**使用浏览器语音合成，支持调速和点句起播，仅列出系统报告的中文音色，优先本机。部分系统音色会联网，使用时请留意标识。免访问码，无云端记录，仅播放。小程序可分别复制 Web 地址和稿件到浏览器，地址中不带正文或凭证。
- **云端生成**由后端直接调用 [千问 qwen3-tts-flash](https://help.aliyun.com/zh/model-studio/qwen-tts-api)，不额外让对话模型分析或改写文字。可试听芊悦、晨煦、苏瑶、阿闻、墨讲师、晓东六个[声音角色](https://help.aliyun.com/zh/model-studio/qwen-tts-voice-list)。服务端按句和段落拆分，单次模型输入不超过 600 字符。输出 MP3，支持分段定位和历史复听。
- 在 [管理后台](http://localhost:5173/agent/admin) 签发个人访问码，语音页单独调整合成额度。默认累计 **20 次、60 分钟，单次最多 10 分钟**，三项均可设为正整数。合成额度不按日重置。个人访问码停用或过期后无法调用云端语音和智能记账。
- 成功生成一份成品记一次，按实际 24 kHz 单声道 PCM 样本数计时，含段落停顿。正在处理的任务占用可提交次数。超出累计或单次时长时中止，不交付截断成品。失败、预设试听、缓存复用、播放、下载均不扣用户额度，已发起的模型请求仍可能产生供应商费用。删除成品不返还用量。
- 每个个人账号的云端朗读历史、缓存、进度和收藏独立，同码设备共享。原语音码及 `TTS_ACCESS_CODE` 不再用于登录。旧历史及用量保留，管理员核对账号归属后可在语音页一次性关联至同一人的个人账号。目标须使用默认额度、无记录、无用量且从未关联。升级前请备份数据库与音频，停止旧实例后再启动新版。

#### 语音转文字

小程序「语音转文字」暂时隐藏入口。原功能在获得麦克风权限后开始录音，支持暂停、继续、结束和回听。也可从微信聊天选择 MP3、WAV 或 M4A 文件。单次最多 5 分钟、8 MiB，点「转成文字」才会上传。识别后可回听校对、复制、存到本机或送去朗读。手动保存的最近 20 份文字仅存在当前设备，可单独删除，退出访问码不会删除本机转写稿。Web 在文字模式加载音色后可导入音频，超过 2000 字时请复制后分段朗读。

旧方案使用 FFmpeg 将音频解码为 16 kHz 单声道，再用本机 SenseVoice 自动识别。长音频优先在低音量处切段。转写临时文件在请求结束时清理，不入 PostgreSQL 或 OSS。另行生成朗读计入个人账号的合成额度。微信发布前需在小程序隐私保护指引中如实说明录音及文件用途，并在真机检验麦克风授权和中断恢复。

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

小程序「图片转语音」暂时隐藏入口。原功能支持拍照或从相册选一张图，点预览可放大。选择音色后点「识别并朗读」，留在当前页等待识别，提交成功进入播放器，合成完成自动播放。打开「朗读前先校对」可先复制或修改文字。识别稿只保留在当前页，独立于文字草稿。Web 在文字模式加载音色后可从图片导入，校对后点生成。

仅识别图中文字，不描述场景。单张 JPEG / PNG 最多 3 MiB、1600 万像素，结果最多 2000 个 UTF-16 代码单元。请分段拍摄长文，重要数字、手写内容和多栏排版建议打开校对。开发环境使用百炼 OCR。旧方案中图片发送给后端配置的 Ollama 视觉模型（沿用 ai.ollama.*，即使对话选择 DeepSeek），应用不保存原图。生成后沿用文字任务的历史与额度规则。反向代理需允许含 Base64 的 JSON 请求（建议至少 5 MiB），读取超时建议 200 秒以上。

在后端目录运行 `mvn -Dtest=ImageRecognitionIT test`，使用本机中文字体、Ollama、千问和 FFmpeg 验证 JPEG 识别到 MP3 生成，使用测试库与本地存储。真实千问调用需设置 DASHSCOPE_API_KEY，会计费。

#### 网页转语音

Web 在朗读页选择「网页链接」，小程序暂时隐藏网页转语音入口。粘贴公开文章链接、选择音色后直接生成。服务端读取静态 HTML，清理导航和广告，将长文分段提炼后生成最多 2000 个 UTF-16 代码单元的中文精简讲稿。开发环境使用 DeepSeek 提炼网页。旧方案通过 `ai.ollama.*` 指定的本地模型生成讲稿。讲稿可能遗漏细节，请对照原文核实。

仅接受最长 2048 个 UTF-16 单元的 HTTP/HTTPS 域名链接，使用默认端口和公网 IPv4，最多跟随 3 次重定向，每次连接检查目标地址。页面上限 2 MiB，提取正文长度为 60 至 24000 个 UTF-16 单元。登录、验证码和依赖脚本加载的页面请手动复制正文。链接和讲稿随历史记录保存，不保存 HTML，请勿提交带私密令牌的链接。

在后端目录执行 `mvn -Dtest=WebSpeechIT test` 可用 IANA 英文公开文章验证本地 Ollama、千问和 FFmpeg，使用独立 PostgreSQL 测试库及临时音频，不上传 OSS。真实千问调用需设置 DASHSCOPE_API_KEY，会计费。普通测试不请求公网。

#### 配置与存储

- 后端只需 PostgreSQL、FFmpeg、`DASHSCOPE_API_KEY`、个人访问码及成品存储。启动时执行 `schema.sql`。单实例串行合成，重启时中断的任务标记为失败。数据库与音频文件需分别备份。
- 生产配置 `OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`，同时指定 `OSS_REGION` 和 `OSS_BUCKET`。使用只允许该桶 `tts/` 前缀读写、删除及设置私有权限的 RAM 身份。
- 新成品按任务创建时的北京时间存为私有 `tts/yyyy/MM/dd/{任务ID}.mp3`，无 oss_key 的旧成品从 `tts/{任务ID}.mp3` 读取和删除。原文、章节、进度和收藏保存在 PostgreSQL。原文与成品默认长期保留，注意备份及桶生命周期。
- 公开服务使用 HTTPS，反向代理透传 Range，限制访问频率和请求体大小，避免记录访问码、请求体和播放链接。已签发的播放地址等同临时凭证，不应分享。小程序需配置对应 HTTPS 合法域名。

#### 接口与生命周期

语音与智能记账接口通过 X-TTS-Code 请求头传递同一个人访问码，创作助手用 X-Agent，沿用 code、message、data、traceId。地址相对于两端 API 基址（默认 /api）。

| 方法和路径 | 输入或输出 |
| --- | --- |
| GET、POST /agent/admin/tts | 使用 X-Admin。GET 返回 `{accounts:[{id,name,quota,canLink}],legacy:[{id,name,quota}]}`。POST 提交 id、maxUses、maxMinutes、maxMinutesPerTask 更新个人账号合成额度，成功 data 为 null |
| POST /agent/admin/tts/link | 使用 X-Admin。提交 `{id,legacyId}` 关联旧语音历史和额度，成功 data 为 null，冲突返回 12029 |
| GET /tts/quota | 返回 maxUses、usedUses、maxMinutes、usedSeconds、maxMinutesPerTask，时长上限为分钟，已用时长为秒 |
| GET /tts/voices | 音色数组，每项含 id、name、description、previewUrl |
| POST /tts/tasks | 提交 `{"text":"为什么？","voiceId":"male_calm"}`，返回任务。可选 terms 对象按最长原词优先替换读音，最多 40 对，原词 60 字、读音 80 字 |
| POST /tts/transcribe | 使用 X-TTS-Code，提交 `{"audio":"不含 data URL 前缀的 Base64"}`，成功 data 为转写字符串。空值或超过 11184812 字符返回 40000。12019 音频无效，12020 超过 5 分钟，12021 未识别到人声，12022 服务不可用或超过 120 秒，12023 另一段正在转写。一次处理一段 |
| POST /tts/recognize | 提交 `{"image":"不含 data URL 前缀的 Base64"}`，成功 data 为原文字符串。12002 识别繁忙，12015 图片不合规，12016 未读到文字，12017 内容过长，12018 视觉模型失败。空值或编码超过 4194304 字符返回 40000 |
| POST /tts/web-tasks | 提交 `{"url":"https://www.iana.org/help/example-domains","voiceId":"male_calm"}`，可选 terms 同文字任务，返回排队任务 |
| GET /tts/tasks/{id} | 每 2 秒查询 id、status、progress、fallback、audioUrl、error |
| GET /tts/tasks?offset=0 | 按创建时间倒序，最多 30 条，列表不返回播放地址。resume=true 时仅返回最近未听完的一条 |
| POST /tts/tasks/{id}/playback | 提交 `{"position":3.2,"bookmarked":true}`，单位为秒，成功 data 为 null |
| DELETE /tts/tasks/{id} | 需个人访问码。仅已完成或失败可删除，成功返回 data 为 null，清除记录、成品音频和播放令牌。排队、分析、合成中返回 12007 |
| GET /tts/audio/{token} | 以随机 URL 授权，支持 Range，试听返回 WAV，成品返回 MP3 |

网页每次提交都会重新读取。文字按个人账号、原文、模型、声音角色和排序后的术语去重，同一请求可返回进行中或已完成的任务。已完成的任务沿用原 ID、播放进度和收藏。失败或缺失成品的任务不复用。

网页任务在 PENDING 后增加 FETCHING（读取网页）、READING（分析文章）、WRITING（生成讲稿），之后复用语音流程。sourceUrl 为提交链接，文字任务为 null。网页任务的 text 在讲稿生成前为空字符串，之后为讲稿。12008 表示链接不合规，异步失败通过 FAILED 的 error 展示原因，包括读取失败（12009）、正文不足（12010）、正文过长（12011）、模型生成失败（12012）、网站要求安全验证（12013）及网站拒绝访问（12014）。

文字任务从 PENDING 经 SYNTHESIZING 进入 COMPLETED 或 FAILED。progress 为分段进度百分比，未生成时 audioUrl 为 null，无错误时 error 为 null。兼容旧请求的 semanticEnabled 字段，新任务忽略该选项，semanticEnabled 和 fallback 均为 false。12001 为个人码无效、过期或停用，12002 为队列已满，12003 为任务或音频不可访问，12005 为存储错误，12006 为数据库错误，12024 为百炼合成失败，12025 为次数不足，12026 为累计时长不足，12027 为超过单次时长，12028 为替换读音后过长。参数校验失败为 40000。异步失败通过任务 error 返回原因。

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

在 doever-mini/.env.local 填写 `TARO_APP_ID`，在 doever-mini/.env.production.local 填写 `TARO_APP_WEB_URL` 和 `TARO_APP_API_URL`。示例见 doever-mini/.env.example。构建后用微信开发者工具导入 doever-mini/dist。可在记账本、朗读页或「我的」填写个人访问码。提交后进入播放器等待生成。浏览器朗读入口由 TARO_APP_WEB_URL 指定网站根地址，开发默认 http://127.0.0.1:5173，生产默认 https://example.com。最近任务和历史列表均可确认删除已结束任务。首页提供搜索、分类、最近和收藏，我的保留访问码、历史任务与术语管理。朗读支持粘贴、导入 UTF-8 TXT/Markdown、术语读音、试听、分段定位、原文、收藏、倍速、定时关闭与保存 MP3。选择保存时仅打开微信文件选择界面，发送由用户确认。后台音频能力和文件分享需用实际 AppID 真机验证。

开发构建默认连接 http://127.0.0.1:18080/api 。若使用后端默认 18080 端口，可执行 `TARO_APP_API_URL=http://127.0.0.1:18080/api npm run dev`。仅本机模拟器可连接回环地址。微信开发者工具需允许本项目本地调试 HTTP。生产构建默认 `https://example.com/api`，使用 `TARO_APP_API_URL` 可覆盖。部署后配置 DNS、证书和微信 request、downloadFile 合法域名。域名未解析前请勿发布。

### 原生 iOS

上架材料 `doever-ios/AppStore/` 和网站支持资料 `doever-web/public/ios/` 仅在本机维护，不入库。Web 构建会复制本机存在的静态页面，发布前需确认 HTTPS API 同域的 `/ios/support/` 和 `/ios/privacy/` 均显示对应正文。未配置 HTTPS 地址或客服邮箱时，App 隐藏相应链接。首次提交云端朗读、转写、智能记账时分别说明数据和接收方并征求同意，用户可在「我的 → 云端数据授权」撤回。

用 Xcode 打开 `doever-ios/DoEver.xcodeproj`，选 DoEver 和 iPhone 或 iPad 模拟器，按 ⌘R。工程已包含所有资源，使用系统框架，无需安装 Node、CocoaPods 或启动其他端。⌘U 运行测试。命令行示例在 `doever-ios` 下执行，可按本机已安装的模拟器调整目标。

```sh
xcodebuild -scheme DoEver -destination 'platform=iOS Simulator,name=iPhone 17' -parallel-testing-enabled NO test
xcodebuild -scheme DoEver -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

首页可搜索、收藏，切换网格和列表，最近只记录工具标识。二维码、9 类单位换算、世界时间、图片压缩、证件照、本机语音、手动记账和储物清单均可离线使用。单位换算使用 Foundation Decimal，显示至多 15 位有效数字。世界时间使用系统时区。证件照自带示例，换底适合背景简单、颜色均匀的照片。二维码和照片操作按需申请相册添加权限。

账本、储物及其照片只存在本机，排除在设备备份之外，卸载会丢失。二维码原文不进历史。个人记录不接入 Web 创作助手。云端朗读、智能记账和语音转写复用现有接口，访问码验证后存入本机钥匙串。录音限 60 秒，确认后上传。退出访问码不会删除本机工具数据或服务端任务。

模拟器默认使用 `http://127.0.0.1:18080/api`。真机默认不连接云端。在 `doever-ios/Local.xcconfig` 中覆盖下列配置，使用实际 HTTPS 域名、已授权的开发团队和唯一应用标识。此文件不入库。`/$()/` 用于避免 xcconfig 将双斜线当作注释。不要把访问码或密钥写入配置。

```xcconfig
DOEVER_API_URL = https:/$()/example.com/api
DOEVER_API_URL[sdk=iphonesimulator*] = $(DOEVER_API_URL_REMOTE)
DOEVER_API_URL_REMOTE = https:/$()/example.com/api
DOEVER_BUNDLE_ID = com.example.doever
DOEVER_SUPPORT_EMAIL = support@example.com
DEVELOPMENT_TEAM = YOUR_TEAM_ID
```

日常直接用 Xcode 构建。项目结构和 Info.plist 由 `doever-ios/project.yml` 维护，增删文件后在该目录用 XcodeGen 2.44.1 执行 `xcodegen generate`，一并保留生成的工程。工具清单与封面随根目录 `node sync-tools.mjs` 同步。更新单位或城市后，在 Web 安装好依赖的环境中用 Node 22.12+ 运行 `node --experimental-strip-types sync-tools.mjs --ios-data`，再加 `--check` 复核。发布前需在真机验证签名、相机、麦克风、相册写入、后台播放和云端服务。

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

## 刘飞的 AI 分身

Web 首页的「AI 分身」卡片和右下角的「分身」共用当前对话与输入草稿。可停止、复制、重新生成、追问和切换本页历史。刷新或清空会删除浏览器里的分身对话。小程序没有分身入口。分身独立于创作助手的访问码和历史。

先在 twin 目录执行 `make setup`，在本机 Ollama 安装 bge-m3 后运行 `make export-public`。从 doever-server 启动时 dev 默认加载导出的独立公开索引。在已有的服务端本地配置中填写 `dashscope.api-key` 或使用 `DASHSCOPE_API_KEY`。默认千问 Flash 开启思考做意图分析，Plus 根据公开证据生成。问题、近期对话和公开候选可能发往百炼并产生费用，请勿输入敏感信息。本机私有索引用 `make update` 单独更新，不发往云端。

`POST /api/twin/chat` 接受 JSON `{"question":"做过哪些项目？"}`。问题非空、最多 500 字符。成功 data 为 `{answer,topic,context,suggestions}`，追问传回 topic、context，可传最近 12 个非空话题编号 trail。`POST /api/twin/chat/stream` 使用相同输入，逐行返回标准 `code/message/data/traceId` 响应，data 含 phase、text、reply。14001 为话题或会话已失效，14002 模型不可用，14003 公开索引不可用，14004 并发已满，40000 参数不合法。部署和授权撤回见下方运行说明。

[分身架构、运行和审核](docs/twin.md) · [阶段验收与进度](docs/progress.md) · [评测摘要](docs/twin-results.json)
