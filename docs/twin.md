# 刘飞的 AI 分身

## 当前访客问答

1. 从 `twin` 执行 `make setup`。设置 `TWIN_KB` 指向资料库根目录，未设置时读取 `twin/.local/kb-path` 中的绝对路径，默认相邻 personal-knowledge-base。仅从本人信任的原库执行维护代码。装好本机 Ollama 和 bge-m3，执行 `make export-public`。原库的 release.render() 会复核逐条授权、来源及关联来源指纹，校验内容与 99-maintenance/public.jsonl 字节一致。导出器只为公开标题、关键词及脱敏正文生成独立向量。索引和摘要保存在 .local。导出失败会移除校验摘要，避免继续读旧版。
2. 从 doever-server 目录启动 dev。配置百炼北京地域服务端密钥，默认 `TWIN_INTENT_MODEL=qwen-flash`、`TWIN_THINKING_BUDGET=192`、`TWIN_ANSWER_MODEL=qwen-plus` 和 `TWIN_TIMEOUT=25s`。意图和查询改写合并。启用[千问思考模式](https://help.aliyun.com/zh/model-studio/deep-thinking)，只解析最终 JSON，回答请求关闭思考并要求 JSON。上游使用 SSE。502、503、504 或读取中断最多重试一次，可能额外计费。调用失败返回业务错误。
3. 生产仅复制 public-index.json 和相邻 public-index.json.sha256 到服务账号只读的非静态目录，设置 `TWIN_PUBLIC_INDEX` 为 JSON 绝对路径。摘要用于完整性校验，写入权限需独立控制。生产按需设 `TWIN_EMBEDDING=bge-m3` 并准备本机推理。未启用或本机服务不可用时用 BM25、标题和关键词检索。无向量构建可执行 `TWIN_EMBEDDING= make export-public`。单实例最多 4 路并发，公网开放前在网关设置访问频率和费用限制，关闭正文日志、代理缓冲及缓存。
4. **源库更新和撤回**。原库按其 README 复核发布授权并刷新 public.jsonl，重新执行 `make export-public`，将索引及摘要同步到所有实例。应用不会监视原始知识库。需要即时缩小范围时，从 .local/public-candidates.tsv 复制允许的行到单独清单，设置 `TWIN_APPROVALS` 为清单绝对路径。每行是公开 ID 和该行 JSON 的 SHA-256，以制表符分隔。只可收窄权限。原子替换文件，撤回重复事实涉及的全部卡片。索引或权限版本变化后旧会话失效，已展示的内容无法远程擦除。

### 对话和证据

流式端点每行一个 JSON 响应。阶段 intent、search、compose 对应意图、检索和生成，补查时阶段可重复。answer 的 text 是整段校验通过后分发的正文片段，done 的 reply 是最终对象。非零 code 或缺少 done 表示失败。context 是不透明的 UUID，首次或没有有效对话时可以为空。浏览器只在本页内存保存历史。服务端最多缓存 500 个不可变会话快照，读取时淘汰超过 30 分钟的记录，每个最多 5 轮原始问答和 12 个话题。勿分享标识。停止会中断浏览器请求，已经提交的模型请求可能继续。

隐私规则先行拦截。千问按意图、受众和问题目标拆出至多四个查询，加上原问题逐路检索。双字 BM25、标题和关键词与 BGE-M3 结合，逐路交替去重。完整问题优先按原问排序。规划阶段用近期对话判断指代，只有依赖上下文的追问才优先使用改写查询，并在生成阶段带入历史和上轮话题。第一轮最多检索 10 条。证据不足可补查一次，若首稿未通过事实检查，则只用已引用的候选重写一次。

回答遵循 twin-persona.txt，引用需属于当轮候选。程序检查数字、部分职责、归属和敏感内容，生成前后重验授权。不能据此保证全部事实正确。站点不向访客提供内网资料、模型推理原文或调试日志。日志保留阶段、公开编号、调用耗时和用量，不写入用户问题和回答。

### 验证

在后端执行 `TWIN_RECALL=true mvn -Dtest=TwinIndexTest test` 会查询本机向量模型。启动 dev 后执行 `make -C twin live-chat` 会真实访问千问，按调用计费。只使用预置问题。若将该服务专用的控制台输出写入 twin/.local/twin-live.log，脚本可按 traceId 一并摘取模型耗时和用量。结果见 .local/live-chat-*.json。关键词与流协议检查只能用于冒烟验证。

## 旧版关于页模式

以下为历史对照。显式设置 `TWIN_LEGACY=true` 才使用这套规则与旧清单，当前千问流程不会自动切换到旧版。旧版的公开测试、授权编号与当前索引不通用。

本人本次只授权现有关于页。doever-server/src/main/resources/twin.tsv 由 Web 的 profile.ts 人工整理成 27 个话题。每行是稳定话题 ID、匹配表达式、公开答复、可选的跟进话题列表。twin-details.tsv 的 20 条细节按话题、关注点和原句组织。两份文件均用制表符分隔。首轮说明分身身份，日常用第一人称，保留「参与」「带队」「探索」的区别。团队规模、日调用量与个人愿景不能外推。

React Twin 在 Layout 中独立渲染，使用现有 request。浏览器仅在内存中保存当前对话。每次向后端传当前问题、上一话题及最近最多 12 个去掉连续重复的话题 ID。新对话会取消在途请求、清空问题和草稿。Spring 校验问题和话题白名单，在拆分前处理隐私、社交、无关、超出证据和错误前提。再拆分多问题，按匹配词、上下文和话题关系选出相应的概览或细节。编号追问从最近的列表还原指代。

多个候选可让本机 Qwen 选择编号。没有直接匹配的个人问题可用 BGE-M3 归一化点积取前三条，再用 Qwen 选编号。0.58 为 16 条口语正反例探索后的初值，仅用于公开语义候选，尚未独立校准。模型输出不会直接回显，异常或并发超过两路时走规则或保守拒答。未设置模型时只有规则和审核语句。用户问句可能送至本机 Ollama，程序会检查本机模型信息。部署机应禁用云转发，限制入口频率并关闭正文日志。

### 版本授权与撤回

未指定 TWIN_APPROVALS 时使用随包审核的关于页话题。需要热撤回时先在 twin 目录执行以下命令，清单只列版本，不能导入私人资料。

```sh
.local/env/bin/python approval_list.py > .local/candidates.tsv
```

对照公开原文、细节和本人授权，逐行把通过的版本写入专用清单。将每个实例的 TWIN_APPROVALS 设置为该清单的绝对路径后启动。每行包含话题和该话题主行及细节行的 SHA-256。权限文件只能由维护人写入，放在静态目录以外。删掉要撤回的行，先写临时文件再原子替换。实例在每次请求开始和返回前读取授权，版本不符、文件不可用或回答途中权限改变时不返回受影响内容。语义候选缓存按权限集合隔离。授权清单约束的是话题版本，一项事实若在多个话题出现，需要一起撤回。已显示的历史内容无法远程擦除。恢复时仅放回仍获授权的版本，回退应用也要复核清单。

## 本机工作区

在仓库根执行以下命令，需 Python 3.12、uv 和已运行的 Ollama。默认知识库位于同级 personal-knowledge-base，可以设置 TWIN_KB。私有工具与 Web、Maven 构建相互独立。所有命令都在本机执行，不要上传 .local、转发管理端口或将其纳入静态站点。

```sh
cd twin
uv venv --python 3.12 .local/env
uv pip install --python .local/env/bin/python -r requirements.txt
source .local/env/bin/activate
ollama pull bge-m3
ollama pull qwen3.5:9b-q4_K_M
python -m unittest
python knowledge.py
python evaluate.py
python compare_sizes.py
python check_answers.py
TWIN_PORT=18080 python public_test.py
python report.py
python admin.py
```

public_test.py 要求单体已运行，默认预览端口为 18081。report.py 读取各步骤的最新本机文件，数据变更后需按顺序全部重跑。管理端仅监听 127.0.0.1:7864，账号 owner，密码在 twin/.local/admin-password，每次重启重置。未认证访问 /config 应为 401。管理端的检索调试展示私有候选，不能用于访客接待。

## 私有索引与更新

knowledge.py 复用原库 YAML、entities.jsonl 和 relations.jsonl。只解析编号目录及根 README 的 Markdown，01 至 08 中证据 A/B/C 的资料才可进入内部候选。按标题栈、段落与完整行组织，目标 TWIN_SIZE 默认 500 字符，单行上限两倍，排除代码围栏、疑似敏感行、待确认和建议标记。不是完整的敏感信息识别器，所有输出仍按私有处理。文档 ID 关联版本、来源、标签、角色和公司等元数据，缺字段留空。块 ID 由文档 ID 和正文摘要组成。review.json 给出索引清单、未入库清单、重复位置、冲突文档入口及行号。原库与历史资料只读。

更新时重跑 knowledge.py 和 evaluate.py，或在审核台点更新。按文件内容、解析器版本和分块配置缓存解析结果，重新关联元数据。按模型名和文本摘要复用向量，整份替换索引，删除及撤回条目不再参与检索。模型同名换权重时勾选强制重算。updates.jsonl 保存统计。权限撤回需另外清理本机历史实验、审核记录和已导出的报告。保留旧版原始库由本人管理，回退时从受控版本重建并重新核对权限。没有自动恢复旧私有库的入口。

审核台选择文档和块，填写脱敏措辞并记录决定。review-decisions.json 绑定正文摘要和文档版本。发布前核对当前版本、本人授权和关于页范围，人工更新公开资源及测试。私有审核记录永远不由 Spring 读取。

## 检索及评测

BGE-M3 支持本地中英文混合检索。当前千级规模用 NumPy 直接算点积，在内存构建中文双字、英文词 BM25 倒排表。查询按上轮主题、别名和意图改写，向量权重 0.65，其余为归一化 BM25。前 60 个候选按标题、直接引用和职业或事故意图重排，首轮每篇文档保留一条。调试时在命中的同一文档内补充最多五条相关段落，职责类问题需明确分工，日期问题优先有日期的证据。默认由 Qwen 选择一至两条证据原句。实验性的生成模式检查引文、数字和部分职责词，不能自动对外发布。可设置 TWIN_EMBED 和 TWIN_GENERATOR。独立裁判默认使用本机 qwen3.6:35b-a3b，可通过 TWIN_JUDGE 设置。

evaluate.py 固定随机种子，按文档 ID 散列分组。每条有一个目标文档，Hit@K 即 Recall@K，MRR 为前十内排名倒数的均值，未命中计零。NDCG 使用单一相关文档的对数折扣。chunk_hit1 仅统计具备目标块的样本。先在调优集比较五组参数，验证集 MRR 和 Hit@5 不下降才接受，保留集只报告。每轮 run-*.json 包含排名与失败分类，best.json 保存参数。compare_sizes.py 固定同一批问题比较字符预算。check_answers.py 对本人确认问答检查原句出处。public_test.py 独立检查公开 HTTP 回答中的预期关键词和 traceId。所有评分都有适用边界，详见进度报告。


### 扩展评测与人工复核

在 twin 目录执行。先按上文准备环境和本机模型。默认服务端口 18080，当前独立预览使用 18081。

| 命令 | 作用 |
| --- | --- |
| make setup | 创建本机 Python 环境并安装离线工具依赖 |
| make test | 合成数据的增量、隐私、模型地址及职责校验测试 |
| make ingest / make update | 建索引 / 增量更新并对标题题执行回归 |
| make evaluate | 标题题、分块实验、本人确认问答 |
| make benchmark | 生成口语题、参数实验、逐题答复。首次运行需等待本机模型 |
| make optimize | 使用现有口语题重新比较参数 |
| make public TWIN_PORT=18081 | 公开 HTTP 规则题、连续对话和访谈题 |
| make admin | 打开本机管理服务 |
| make report | 将已执行的本机结果汇总到 docs/twin-results.json |

questions.py 按九类目标采样。每个关键事实必须是对应候选的连续原文，参考答案不进入检索。TWIN_BATCH_LIMIT 默认 75 批，TWIN_TRIALS 默认最多 11 次试验，TWIN_SECONDS 分别限制出题和调参的用时，均不调用付费 API。natural_eval.py 按文档划分调优、验证、保留集。对比混合权重、候选量、倒数排名融合、标题和意图、关系深度。候选不能降低文档命中、目标块或关键原句覆盖，也不能增加有可比标记的项目或公司错配。通过后保留 natural-best.json，配置在同版本口语模拟时生效。重建索引后发现来源不一致会要求重新出题。simulation.py 在问答完成后独立检查引用，原句未出现不等同于事实错误。不同文档可能支持同一经历，单文档标签会低估此类答案。

独立评分前执行 `.local/env/bin/python judge.py calibration`，用正反例检查裁判。将 calibration 换成 dialogues、answers、exceptions 或 composed 可复核公开连续对话、本人确认问答、来源差异或实验生成结果。执行 composed 前先运行 compose.py。裁判看得到题目、允许证据和回答，模型评分不参与公开授权。管理台「人工抽样」可单独保存本人满意度、风格分和意见，未评分时显示空值。评分绑定具体回答，改动后的回答需重新复核。
