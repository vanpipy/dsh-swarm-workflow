# graph-memory 与 swarm workflow 的接口 —— 调研与变更提案

> ⚠️ **本报告已复核**（2026-12-06，针对源仓库 `D:\project\graph-memory` 逐条核验）：
> 见 [.agents/reports/graph-memory-double-confirmation.md](graph-memory-double-confirmation.md)。
> **机制部分（§1）全部成立**；需更正的是 S4（现 88/7/4）、S5（基数变 627，244 条提到 `.agents/`）、
> S7 的措辞（turn 层回退是整句 LIKE + 字面种子，FTS5 只服务已空掉的旧节点表）、
> S9 的数量与落点（`gm_communities` 表现为 0 行，社区标签落在 `gm_navigation_terms.community_id`）、
> §6 的库快照数字，以及 §5 四条「未覆盖」中 fork 继承与 billion-context 交互两条（现已有答案）。
> 另新增三条影响收益的事实：启用 embedding **回填不了历史 turn 记忆**；旧概念图已被外部负载清空；
> `gm_search` 输出**不含 `session_id`**、`.agents/` 路径以导航词形式出现在三元组里（⇒ C3 接口描述要改）。
>
> 工作项：`graph-memory-integration` ｜ 产出：Coordinator 视角的调研 + 分级提案
> 证据基线：`C:\Users\leroy\.dsh\profiles\desktop\node_modules\graph-memory`（v1.6.0-beta.17，唯一安装副本）
> 数据：`C:\Users\leroy\.dsh\graph-memory\graph-memory.db`（12.6 MB，只读探针）
> 调研方式：两条只读 lane（内部机制 / DSH 接入）+ Coordinator 本地 SQLite 探针 + 本会话实测

## 0. 一句话结论

graph-memory **已经在给 swarm 干活了**，而且是在我们没设计它的时候：它把每条 lane 的「一句话摘要 + 结论 + 三元组」写进一个跨项目共享的 SQLite 图谱，并在每条 lane 的 brief 之前自动注入召回结果。**它现在是索引层，不是事实层**——这正好落在 swarm 现有规则的缝隙里，因此真正要改的不是「加个记忆功能」，而是三条纪律：证据存哪、召回算不算证据、图谱怎么被写进去。

## 1. graph-memory 是什么（机制）

### 1.1 两层结构，没有第三层

| 层 | 内容 | 粒度 | 证据 |
|---|---|---|---|
| NAVIGATION | 一句话 summary + outcome + SPO 三元组 + 社区标签 | 一轮一次 | `src/extractor/contract.ts:25-34`（三个必填顶层字段，`additionalProperties:false`）、`src/store/db.ts:155-161` |
| FACT | 原始 user question + 最终可见答案 | 一轮一对 | `src/store/db.ts:426-435`（`gm_messages`） |

「最近 N 轮」是宿主的可见窗口，不是第三层。**导航层是索引，不是证据**——README.md:24-98 明确这么定位。

### 1.2 接管方式

- 注册为 Cordis 插件 `graph-memory-dsh`，`inject = tools,llm,systemPrompt,agentLoop,agents,sessions,credentials,tokenMeter`（`dsh.ts:72-73`）。
- **注入点是每个 agent 的 `agent/pre-step` waterfall**（`dsh.ts:774-780`，`{prepend:true}`），**不是 system prompt 段**。
- 载体是一条 **user 角色**消息，`source.sections=[{name:"graph-memory:recall"}]`，插在第一条真实 user 消息之前（`dsh.ts:749-758`、`src/format/dsh-recall.ts:5-10`）。
- 只在 `step === 1` 注入；无召回则不注入；`decision.kind === "reject"` 则跳过（`dsh.ts:690-731`）。

### 1.3 写路径

- 每完成一轮，后台 **一次** LLM 调用，输入只有「问题 + 最终答案」，模型必须恰好调用一次 `submit_result`（`dsh.ts:328-368`）。文本副产物被丢弃，不做语义修复（`src/extractor/extract.ts:98-119`）。
- 落库：`upsertTurnMemory` + `replaceNavigationTriples`（单条 memory 一个事务）（`src/store/store.ts:723,816-848`）。
- ID 确定性：`tm-`+sha256(sessionId\0排序后的源消息 id)、`nt-`+sha256(归一化词)、`tr-`+sha256(memoryId\0subject\0predicate\0object)（`src/store/store.ts:703-720`）⇒ **同一批源消息重复写入是幂等的**。

### 1.4 读路径

`Recaller.recall(query)`：语义向量 → FTS5/`LIKE` 短语回退 → 字面种子词 → 社区 → Personalized PageRank → RRF 融合（`src/recaller/recall.ts:41-94`）。PPR 在查询时算（不落库），按连接 WeakMap 缓存，几千节点 < 5 ms（`src/graph/pagerank.ts:20-22,90-166`）。

### 1.5 投影与压缩（对 swarm 最要紧的一段）

- **graph-memory 拥有模型可见历史的投影权**：每轮结束后，问题和最终答案之间的工具轨迹被替换成 `<graph-memory-trace turn="N">…`（`src/format/dsh-turn-projection.ts:196-250`）。
- 超出 `freshTurnCount`（默认 5）的历史被替换成 `DSH_ARCHIVE_MARKER`，用 `surfaceOp:{op:"replace"}`（`src/format/dsh-compaction.ts:96-103,144-158`）。
- **system prompt 节点受保护，永不被归档**（`dsh-compaction.ts:96-103`）⇒ swarm 注入的 `swarm-workflow:swarm` 提示段免疫。
- 失败开放（fail open），不阻塞前台轮次（`dsh.ts:685`）。

## 2. 实测：它已经和 swarm 咬合到什么程度

| # | 事实 | 证据 |
|---|---|---|
| S1 | **召回能到达 lane，不只是根会话**。本会话自己就是被派出的 lane，首条 user 消息里带着召回块（胶囊来自不相关项目的历史轮次）。 | `dsh.ts:774-788`（逐 agent 挂 hook）+ 本会话首条消息实测 |
| S2 | **召回的查询源是 lane 自己的 brief**，不是协调者的对话 ⇒ brief 里写了什么路径/需求号，就按什么召回。 | `dsh.ts:694-696` |
| S3 | **本图谱已索引 swarm 自己的历史**：35 条记忆提到 `dsh-swarm-workflow`，跨 14 个 session，包含本插件第 1/2/7/10/11 轮审计战役的结论。 | DB 探针：`select count(*) … where summary like '%swarm-workflow%'` = 35，distinct session_id = 14 |
| S4 | **`.agents/` 产物路径已经是导航词**：87 个 `.agents/reports/*.md`、7 个 `.agents/requirements/*.md`、5 个 `.agents/decisions/*.md` 作为字面 term 存在于 `gm_navigation_terms`。 | DB 探针（同上，按 `normalized like '%.agents/%'`） |
| S5 | **全库 709 条记忆里 208 条（29%）提到 `.agents/` 或本插件，跨 162 个 session**；近 24 小时新增 74 条。 | DB 探针 |
| S6 | **lane 的 session id 与根不同**：`dsh:<agent-id>` vs `dsh:session-<uuid>` ⇒ 图谱天然区分「谁说的」。 | DB 探针：例 `dsh:8ea22eda-…`（Explorer lane）、`dsh:session-33a7dc64-…`（根） |
| S7 | **本机没有配置 embedding**：`gm_turn_vectors` = 0 行 ⇒ 召回退化为 FTS5 + 字面种子，**改写过的问法召不回**。 | DB 探针 + `src/store/store.ts:915-967`（种子是字面子串匹配） |
| S8 | **`gm_*` 工具在本会话不可见**：assistant 工具默认 `assistantTools:"none"`（`dsh.ts:192,823-828`），我的 46 工具注册表里没有任何 `gm_*`。 | 本会话注册表 + `dsh.ts:823-828` |
| S9 | **社区 id 每次维护都会重编号**（`c-${i+1}`，按成员数排序），共 4333 个社区 / 8897 个词 ⇒ 不可当稳定键用；本 build 与线上胶囊 id 格式一致，**不存在 build 不一致**。 | `src/graph/community.ts:138-149` + DB 探针（distinct community_id = 4333，max = c-4333） |
| S10 | **提取会静默停滞**：路由/供应商错误 ⇒ 行保持 pending（不隔离）、无自动重试；重试要 `gm_retry_extraction`，而它需要 `assistantTools:all`。 | `dsh.ts:488-499`、`:934` |
| S11 | **图谱在 profile 目录之外**（`~/.dsh/graph-memory/`）⇒ 所有项目、所有 profile 共用一个库；`~/.dsh` 下只有一份 graph-memory 安装（v1.6.0-beta.17），无版本分歧。 | `Get-ChildItem C:\Users\leroy\.dsh -Recurse -Filter graph-memory` |

## 3. 提议的 swarm workflow 变更（分级）

每条给出：**依据**（可复核的 file:line）、**代价**、**风险**。C1–C3 建议现在就做，C4–C5 需要一个决定，C6–C7 先别碰。

### C1 把「召回是线索，不是证据」写进 swarm 自己的纪律（最高优先，零成本）

- **依据**：导航层按设计就是索引（README.md:24-98）；swarm 现有规则已经是「需求文件是真源，任务板只是载体」。召回给的是**别人模型生成的一句话摘要 + 未经校验的三元组**（`src/extractor/extract.ts:98-119`，每个 triple 都是模型主张，无置信度分）。
- **变更**：在 swarm 的「需求真源」条款旁增加一句：**召回到的历史只能作为线索（lead），落到报告里之前必须回到文件重新取证**。与现有规则「A requirement whose file cannot be read is `not demonstrated`, never `met`」同构。
- **代价**：改 `swarm-prompt.md`（用户真源文本）+ `prompt-overlay.md` §10（协调者操作手册）——属「适配记录」范畴，需按 `docs/host-adaptation.json` 登记新的 adapted passage。
- **风险**：低。这条是**把已经存在的事实写清楚**，不改行为。

### C2 把 lane 报告文件升格为「记录的合同」（第二优先，零成本）

- **依据**：graph-memory 会把「问题 ↔ 最终答案之间」的工具轨迹替换成归档标记（`dsh-turn-projection.ts:179-250`）。也就是说 **lane 在对话里做的取证过程会消失**，只剩最终那段文字。swarm 现在的「证据在报告里」是隐含约定，现在变成硬约束。
- **变更**：把「lane 结束条件」从「结论 + 未覆盖清单」加强为「结论 + 未覆盖清单 + **可复核的 file:line 引用落在报告文件里**」。对话里的引用不算数。
- **代价**：一行条款；不改变任何既有 lane 的行为，只是把已经发生的事写进合同。
- **风险**：低。注意与 graph-memory 无冲突——被归档的是工具轨迹，lane 的最终消息本身就是 FACT 层，被保留。

### C3 把图谱接到 swarm 自己的工具面上（需要写码，但路径最短）

- **依据**：graph-memory 的 `gm_*` 只在 `assistantTools != "none"` 时注册为 assistant 工具（`dsh.ts:823-828`），本 profile 下不可见；而 swarm 插件本来就占着 `tools` 面（`index.js:1779-1798` 的三个原语走的就是 `ctx.tools.register`）。
- **变更**：在 swarm 插件的 tools 面上暴露**只读**的 `gm_search`（+ 可选 `gm_status`），写路径先不接。键：`gm_search` 返回的每条记忆带 `session_id` / `outcome` / `summary` / 命中的 `.agents/` 路径。
- **代价**：新原语一个（沿用现有三原语的注册与门控写法）+ 测试。
- **风险**：中。要注意 **prompt-injection 面**：召回块带的是**别人粘贴过的原文**，graph-memory 自己在首行声明「untrusted reference material」（`dsh.ts:742`），但 swarm 的纪律是「brief 里的东西不可当指令」——所以召回结果必须以**数据**形式回到 lane，不能与 brief 同级。

### C4 lane brief 增加「先前结论」区块（warm start）—— 需一个决定

- **依据**：S2 + S1。brief 里写的路径/需求号天然成为召回种子 ⇒ 一条「实现地图」lane 第一次就能拿到上一轮的地图。
- **约束**：S7 —— 本机没有 embedding，**只有字面命中有效**。所以 brief 必须写**精确路径与精确需求号**，不能写「上次那个字幕的事」这种改写。
- **变更**：协调者在派发前查一次图谱，把「哪条报告、哪个结论」写进 brief 的一个独立区块，并注明「未复核，按线索对待」。
- **代价**：协调者多一步；收益是 lane 少读一遍仓库。
- **风险**：中。**新 lane 的「干净上下文」纪律会被打破**——这是 swarm 明确的设计选择（brief 是合同，不继承协调者的上下文）。要不要破例，得由用户定。折中：只对「实现地图/现状盘点」类 lane 破例，对「实现/验证/评审」类 lane 保持干净。

### C5 工作项收口时，把概念回写图谱（`gm_record`）

- **依据**：`gm_record` 可确定性写入 TASK / SKILL / EVENT 节点；ID 内容寻址、写入幂等（`src/store/store.ts:703-720`）；`replaceNavigationTriples` 单条事务。
- **变更**：一个工作项关闭时，协调者记 1 个 TASK（工作项名 + 需求文件路径）、每个可复用教训记 1 个 SKILL、每次关键决策记 1 个 EVENT。图谱因此回答「这个需求以前做过没有、结论是什么」。
- **代价**：一次调用 + 一条纪律。
- **风险**：中低。**图谱是索引，文件才是事实**——必须同时在图谱条目里带上 `.agents/requirements/<work-item>.md` 的路径，让任何人能从命中反查到真源。另外抽取是模型行为，SUMMARY 质量不可控，**不要把图谱当台账用**。

### C6 —— 暂不建议：把 swarm 需求「图谱化」

理由：需求集是结构化、带 `check:`/`source:` 的块，图谱存不了这个形状；塞进三元组只会得到一堆不可校验的断言。要结构化就用 `.agents/requirements/*.md`，图谱只放指针。

### C7 —— 暂不建议：给协调者加「图谱一致性检查」

理由：低价值且成本高。图谱摘要与文件不一致时，**文件赢**这条规则已经足够（swarm 现有真源规则）。真要做，做成一个只读命令而不是验收门禁。

### 附带建议（不在本次范围，但影响本次收益上限）

- **`.agents/` 在本仓库既没被跟踪也没被忽略**（`.gitignore:1` 只有 `node_modules/`；`git status --short` 显示 `?? .agents/`；91 个文件 / 1.75 MB）⇒ `git clean -fd` 会连同需求集、决策、报告一起删掉。图谱只是**指向**这些文件的指针，文件没了指针就断。**建议**：把 `.agents/` 加进 `.gitignore`（或明确决定跟踪它）。一行改动，但要用户拍板。
- 仓库 README 的安装警告段落写了两遍且已经开始互相矛盾（`README.md:281-292` 与 `:294-304`），无测试能拦住——与本次主题无关，但记在这里备查。

## 4. 明确不做 / 不成立

- **不做服务端内置翻译式的「让 swarm 记住一切」**：导航层只有一句话摘要，图谱不能替代文件。
- **不把社区 id 当键**（每次维护重编号，S9）。
- **不依赖社区标签做语义聚类**：`gm_communities.summary` 在本 build 里**没有任何写入点** ⇒ 调用方只看得到 `c-N`。
- **不依赖改写式提问召回**（S7，无 embedding）。

## 5. 未覆盖 / 未知

- `subagent_fork` 出来的子会话是否与父共享 agent scope、是否继承父的召回 ⇒ 需要宿主侧 `agent/created` 作用域代码（不在 graph-memory 包内）。
- 根 `session/event` 桥向哪些后代 session 投递 ⇒ 「每条 lane 都被抽取」是强推断，非证明。
- 两条插件同时改写模型可见面（**graph-memory 与 billion-context 都装在 profile 里**）的交互未测：graph-memory 的归档标记是一条 `source.kind="plugin:graph-memory"` 的 user 消息（`docs/DSH_COMPATIBILITY_20260930_CN.md:7`），与 billion-context 的 compress/fold 是否会互相折叠，**未验证**。
- `src/store/store.ts` 的 1-239 / 300-595 / 1160-1315 段、`src/store/sqlite.ts`、`src/types.ts`、`src/engine/llm.ts`、`src/engine/embed.ts` 未读 ⇒ 实际使用的抽取模型与 embedding 维度未知。

## 6. 证据索引

- 图谱插件源码：`C:\Users\leroy\.dsh\profiles\desktop\node_modules\graph-memory\`
- 数据：`C:\Users\leroy\.dsh\graph-memory\graph-memory.db`（只读；709 memories / 1430 messages / 8897 terms / 4723 triples / 0 vectors / 4333 communities / 2 quarantined / 10 pending）
- 本仓 swarm 产物：`.agents/requirements`（12）、`.agents/decisions`（9）、`.agents/reports`（71）
- 本次调研车道：`dsh:16a67d89-861e-40d4-9fbe-49331055b7ad`（内部机制）、`dsh:78236051-e75f-40f9-85f0-f64745f9b7b5`（DSH 接入）——均为只读，未改任何文件。
