# graph-memory 二次核验 —— 逐条判定（confirmed / corrected / unresolved）

> 工作项：`graph-memory-integration`（续）｜产出：对 `graph-memory-swarm-integration.md` 135 行报告的每条断言做独立复核
> 复核对象：源仓库 `D:\project\graph-memory`（HEAD `5841b1987c3967998818764c9d4238add5f3aa7c` = profile 里 pin 的 `github:adoresever/graph-memory#v1.6.0-beta.17`）
> 数据：`C:\Users\leroy\.dsh\graph-memory\graph-memory.db`（只读探针，node:sqlite）
> 复核方法：① 源仓库 vs profile 安装副本逐字节比对；② 直接读源码；③ 只读 SQLite 探针；④ 读宿主 `app.asar` 里的 agent 生命周期与 fork 后端

## 0. 结论

**早前报告的机制部分（§1）全部成立，无需重写。** 被推翻的是三类东西：**两个数字组（S4/S5 与 §6 的库快照）**、**一条降级路径的措辞（S7）**、**两条「未覆盖」（§5 的 fork 继承与 billion-context 交互）——这两条现在有答案了，而且答案和早前报告的推断方向一致。**

一个新增的、影响收益上限的事实：**embedding 现在开不起来——不是没配，是配了也回填不了历史。**（N1）

## 1. 基线可信度：源仓库 == 运行中的安装副本

| 项 | 结果 |
|---|---|
| 比对方式 | 全部 `*.ts/*.json/*.yml`（排除 `dist/`、`node_modules/`），UTF-8 精确读入后哈希比对 |
| 结果 | **same=35，realDiff=0，missingInInstalled=31** |
| 31 个差异是什么 | `test/`、`benchmarks/`、`pro/` 源码、`docs/` —— npm 打包未携带的文件，**不是内容差异** |

> 教训：第一轮比对显示「DIFFERS」，是 PowerShell 默认编码把中文注释读成 GBK 造成的假阳性。必须用 `[System.IO.File]::ReadAllText($p,[Text.Encoding]::UTF8)` 再哈希。

**结论：所有基于源仓库的结论，对当前 profile 的运行时同样成立。**

## 2. 逐条判定

### 2.1 §1 机制部分 —— 全部 confirmed

| 断言 | 判定 | 复核证据 |
|---|---|---|
| §1.1 只有 NAVIGATION / FACT 两层 | **confirmed** | 库结构印证：`gm_turn_memories(id, session_id, summary, outcome, created_at, updated_at)` 是导航层；`gm_messages(id, session_id, turn_index, role, content, extracted, …)` 存原始问答 = FACT 层 |
| §1.2 接管点是逐 agent 的 `agent/pre-step` waterfall | **confirmed** | `dsh.ts:774-780` `attachRollingCompaction(agent)` → `agent.ctx.on("agent/pre-step", compactBeforeStep, { prepend: true })`；`dsh.ts:785` 遍历 `ctx.agents.list()`，`dsh.ts:789` 监听 `agent/created` |
| §1.2 载体是 user 角色消息、插在第一条真实 user 消息前 | **confirmed** | `dsh.ts:728-777` 组装 `recalledMessage` → `insertDshRecallBeforeCurrentUser(decision.messages, recalledMessage)`；`src/format/dsh-recall.ts:5-10` |
| §1.2 只在 `step === 1` 注入 | **confirmed** | `dsh.ts:690` 的 `step !== 1` 早退；宿主 catalog 佐证 `step` 是轮内步号 |
| §1.3 写路径 = 每轮一次后台 LLM 调用，输入只有问题 + 最终答案 | **confirmed** | `dsh.ts:328-368`；`cordis.patch.yml:27-28` 注释原文「Tool traffic and reasoning are never sent to the extraction model」；`src/extractor/extract.ts` 契约要求恰好一次 `submit_result` |
| §1.3 ID 确定性 ⇒ 幂等 | **confirmed** | `src/store/store.ts:703-720`（`tm-`/`nt-`/`tr-` = sha256） |
| §1.4 读路径 vector → 字面/短语 → 字面种子 → 社区 → PPR → RRF | **confirmed** | `src/recaller/recall.ts:41-94`（`mergeTurnMemoryRanks` 用 1/(index+1) 做 RRF）、`:141-161`（`recallTurnMemories`） |
| §1.5 工具轨迹被替换成 `<graph-memory-trace turn="N">` | **confirmed（逐字节）** | `src/format/dsh-turn-projection.ts:236` 输出的字符串与本会话收到的完全一致；`:242` 用 `surfaceOp:{op:"replace", startSeq, endSeq}`（宿主确实叫 `startSeq/endSeq`，用 `start/end` 会被拒） |
| §1.5 超窗历史 → `DSH_ARCHIVE_MARKER` | **confirmed（逐字节）** | `src/format/dsh-compaction.ts:54-60` |
| §1.5 system prompt 节点受保护 | **confirmed** | `dsh-compaction.ts:102` `protectedHead = events[surface[0]]?.type === "system/message" ? 1 : 0` ⇒ swarm 的 `swarm-workflow:swarm` 段免疫 |
| §1.5 失败开放 | **confirmed** | `dsh.ts:685` |

### 2.2 §2 实测表 S1–S11

| # | 早前断言 | 判定 | 复核结果 |
|---|---|---|---|
| S1 | 召回能到达 lane | **confirmed，且已证明** | 库里有 434 个 lane session（`dsh:<uuid>`），每个恰好 1 条 turn memory；例 `dsh:8ea22eda-dc6a-41e0-9ff4-a7c5c03fc650`：1 条 user 消息 = Explorer brief，1 条 assistant 消息 = 报告，都 `extraction_state='succeeded'` |
| S2 | 召回查询源是 lane 自己的 brief | **confirmed** | `dsh.ts:694-696` 取 `source.kind === "user"` 的消息拼接为 query |
| S3 | 35 条记忆提到 dsh-swarm-workflow，跨 14 session | **confirmed（数字复现）** | 探针复跑同值 |
| S4 | 87 reports / 7 requirements / 5 decisions | **corrected** | 现为 **88 / 7 / 4**（库在这期间被别的负载动过，见 N2） |
| S5 | 709 条中 208 条（29%）提到 `.agents/`，跨 162 session，近 24h 新增 74 | **corrected** | 基数变了：总记忆 **627**，提到 `.agents/` 的 **244（38.9%）**。709→627 是今天 13:30–13:37 的一次外部清扫所致（N2）。「跨 162 session / 24h 新增 74」未复测，**标 unresolved** |
| S6 | lane 是 `dsh:<agent-id>`，根是 `dsh:session-<uuid>` | **confirmed** | 库中 434 个 `dsh:<uuid>`（各 1 条记忆）+ 13 个 `dsh:session-<uuid>`（共 193 条） |
| S7 | 没配 embedding ⇒ `gm_turn_vectors`=0 ⇒ 召回退化为 **FTS5** + 字面种子，改写问法召不回 | **confirmed（结论对，措辞要改）** | `gm_turn_vectors` 0 行、`gm_vectors` 0 行 ✓。但降级路径**不是 FTS5**：FTS5（`gm_nodes_fts`）只服务旧概念图节点表，而该表现在 0 行；turn 层回退是 `searchTurnMemories` 的**整句 LIKE**（`src/store/store.ts:1051`，注释明说「deliberately requires the complete phrase; OR-ing common words … turns a fallback into another source of unrelated prompt injection」）+ 字面导航种子（`store.ts:915+`）+ PPR + RRF |
| S8 | `gm_*` 工具不可见，`assistantTools` 默认 `"none"` | **confirmed，但性质是「配置闸门」不是「功能缺失」** | `dsh.ts:192` `input.assistantTools ?? "none"`；`dsh.ts:823-828` 注册 6 个工具（`gm_status`/`gm_search`/`gm_record`/`gm_stats`/`gm_maintain`/`gm_retry_extraction`），`"none"`→0 个、`"search"`→1 个、`"all"`→6 个；README_CN.md:115-126 有完整表；`cordis.patch.yml:16` 就是 `assistantTools: none`（源与安装副本一致） |
| S9 | 社区 id 每次维护重编号，共 4333 社区 / 8897 词 | **confirmed（重编号）/ corrected（数量与落点）** | `src/graph/community.ts:143` `renameMap.set(oldId, \`c-${i+1}\`)`（按成员数降序）⇒ 不稳定，结论成立。但 **`gm_communities` 表现在 0 行**；社区标签只落在 `gm_navigation_terms.community_id`（4719 个不同值，0 个 NULL）。4333/8897 已过期 |
| S10 | 提取静默停滞：pending 不隔离、无自动重试、重试要 `assistantTools:all` | **confirmed，并定位到根因** | 8 条 pending 的 `extraction_error` 是**上游网络/路由失败**：`502 {"error":"cannot resolve tunnel destination api.minimaxi.com (ENOTFOUND)","code":"tunnel_destination_denied"}` 与 `503 {"error":"acp-proxy failure: connect-timeout <private-host> (circuit open, next probe +23s)"}`。抽取模型 = 宿主当前路由（`dsh.ts:303-311`），本机没设任何 `GRAPH_MEMORY_*` 环境变量 ⇒ 抽取跟着会话模型一起断。恢复流程官方有写：`docs/DSH_COMPATIBILITY_20260930_CN.md`（置 `assistantTools: all` → 重启 → `gm_status` → `gm_retry_extraction` → 改回 `none`） |
| S11 | 图谱在 profile 之外 ⇒ 全项目共用 | **confirmed，并被再次印证** | 今天那条外部清扫脚本直接写了同一个库（N2） |

### 2.3 §4「明确不做 / 不成立」

| 断言 | 判定 | 依据 |
|---|---|---|
| 不把社区 id 当键 | **confirmed** | `community.ts:143` 每次维护重编号 |
| `gm_communities.summary` 本 build 无写入点 | **confirmed（且现在整表是空的）** | `community.ts` 只调 `updateNavigationCommunities(db, labels)` 写 term 的 `community_id`；`gm_communities` 属旧节点侧，现 0 行 |
| 不依赖改写式提问召回 | **confirmed** | S7 成立；且 query 是整条 brief 拼接，整句 LIKE 命中概率极低 |
| 不做「服务端记住一切」 | **confirmed** | 导航层只有一句话摘要 + 三元组，无置信度分（`src/extractor/extract.ts` 契约） |

### 2.4 §5 四条「未覆盖」—— 现在有答案

| 早前未知 | 结论 | 证据 |
|---|---|---|
| ① `subagent_fork` 子会话是否与父共享 agent scope、是否继承父的召回 | **不共享 scope，不继承父的「活」召回；但子会话会拿到父的「死」历史副本** | 宿主 `app.asar` → `node_modules/@deepseek-ai/dsh-subagent-fork-in-process/lib/index.js`：`completedTurnPrefix(parent)` 取父 `session.snapshotEvents()` 截至最后一个 `turn/end` 的前缀作为 seed；README 原文：「the child inherits the parent's completed conversation turns」「**the child still gets a fresh tool scope and none of the parent's authority**」「Parent agent-local restrictions are not copied」。⇒ fork 子代理是**新 agent**（新 id、新 session），graph-memory 的逐 agent hook（`dsh.ts:774-780` + `agent/created`）照样给它挂上 ⇒ 它在自己 `step===1` 得到**自己那条**召回注入，而不是父的胶囊。种子里的父历史若含召回文本，只是 inert 的消息内容 |
| ② 根 `session/event` 桥向哪些后代 session 投递（「每条 lane 都被抽取」当时只是强推断） | **已证明** | 库证据：434 个 lane session 每个恰好 1 条记忆，user=brief、assistant=最终报告；本轮 4 条 Explorer lane 全部有记忆（`dsh:2f9c1adb…`/`7084c61c…`/`80b23864…`/`8ea22eda…`），父根 `dsh:session-33a7dc64…` 有 2 条（partial + completed） |
| ③ graph-memory 与 billion-context 的交互未测 | **结论：分层，不打架；但有一处仍值得盯** | graph-memory 改的是 **DSH 会话面**（`session.append` + `surfaceOp` + pre-step waterfall）；billion-context 改的是**模型请求载荷**（`dist/agent/dsh-native.js`，无 `surfaceOp`/`session.append`，常量 `FORGED_SUMMARY_HEADER = "[Compressed conversation section]"`），并通过 `dist/agent/dsh-compaction-gate.js` + 策略键 `biliBasicCompactionPolicy` **关掉**宿主的 compaction 包（`@deepseek-ai/dsh-compaction-basic`、`@deepseek-ai/dsh-command-compact`）。两个插件互相 0 引用（billion-context dist 里 grep `graph-memory` = 0 命中）。本会话实测：两种标记同轮并存且互不破坏。**残留**：宿主自己还有一套压力型 compaction（宿主 `agent/pre-step` → `compactIfNeeded(agent,"pressure")`）与 graph-memory 的归档面改写是**两个独立的 surface 改写者**，长会话里谁先谁后未验证 |
| ④ 实际抽取模型与 embedding 维度未知 | **已定** | 抽取模型 = 宿主当前路由，除非显式设 `GRAPH_MEMORY_LLM_PROVIDER` **与** `GRAPH_MEMORY_LLM_MODEL`（两者必须同时给，`dsh.ts:216-217`；`dsh.ts:303-311` 解析顺序：本机两者皆未设 ⇒ 走宿主已记录路由）。本机 `GRAPH_MEMORY_*` 环境变量 **一个都没设**（已核对）⇒ 抽取跟会话模型同生共死（minimax-cn / MiniMax-M3.1-Flash）。embedding 维度来自 config `dimensions`（`GRAPH_MEMORY_EMBEDDING_DIMENSIONS`）；MiniMax 变体固定 1536；Ollama `bge-m3` = 1024 |

## 3. 新发现

### N1（最重要）embedding 现在开 —— 也回填不了历史

- 启动时的回填循环只覆盖**旧节点表**：`dsh.ts:281-300` → `for (const node of allActiveNodes(db)) { await recaller.syncEmbed(node); }`（`allActiveNodes` = `SELECT * FROM gm_nodes WHERE status='active'`，`store.ts:90`）。
- turn 记忆的向量**只在创建那一刻写**：`dsh.ts:438` `void embeddingReady.then(() => recaller.syncTurnMemoryEmbed(turnMemory));` → `src/recaller/recall.ts:216-226`（内容 = `${outcome}: ${summary}`，hash 去重后 `saveTurnVector`）。
- 全库 grep `backfill|reembed` 只有 `db.ts` 的 `m8_backfill_community_signatures`，**没有 turn 向量回填任务**。

⇒ **今天启用 embedding，只对今后的新轮次生效；现存 627 条 turn 记忆永远是词面检索。** 要么写一个回填脚本，要么接受这个落差。

### N2 旧概念图在这个库里已被清空（外部清扫所致）

- `gm_nodes` / `gm_edges` / `gm_communities` / `gm_nodes_fts` / `gm_vectors` / `gm_node_revisions` / `gm_node_sources` **全部 0 行**；存活的是导航图（`gm_navigation_terms` 8807 + `gm_navigation_triples` 4188）与 turn 层（`gm_turn_memories` 627、`gm_messages` 1266、`gm_turn_memory_sources` 1254、`gm_extraction_sessions` 502）。
- 原因：`C:\Users\leroy\.dsh\graph-memory\novel-sweep.log`（2026-12-06 13:30:54 / 13:34:54 / 13:37:55，"memories -2 dropped / 629 before"、"orphan terms -4"）+ 备份 `graph-memory.db.backup-20261206-131358` / `.bak-before-novel-wipe-20261206-132336` / `.bak-pass2-…` / `.bak-pass3-…` / `.bak-sweep-20261206-133054` + `novel-sweep.py`（5330 bytes）。那是**另一个负载**（小说工作项）的清扫，打在同一个共享库上。
- 后果：**Pro Lite 的 `gm_graph_snapshot` 读的是旧节点图 ⇒ 今天会是空的**。`pro/dsh.ts` 暴露 `gm_graph_snapshot` / `gm_graph_node`，要 `--patch cordis.pro-lite.patch.yml` 才启用（本 profile 未装）。

### N3 `gm_*` 的开启方式（未测）

`cordis.patch.yml:16` 的 `assistantTools: none` 是**插件 bundle 层**的配置；profile 自己的 `C:\Users\leroy\.dsh\profiles\desktop\cordis.patch.yml` 是「applied after every bundle layer」的 id 定向覆盖层，**目前没有任何 `graph-memory` 条目**。按该层语义，加一条 `- id: graph-memory / config: { assistantTools: search }` 是候选做法。**未测**：改完需重启宿主并验证工具是否真的出现在注册表里。

### N4 本机已有可用的本地 embedding 源

`http://localhost:11434/api/tags` → HTTP 200，模型 `bge-m3:latest`（Ollama 在跑）。`src/engine/embed.ts:84` 的 baseURL 会拼成 `${baseURL}/embeddings`，所以要填 `http://localhost:11434/v1`。无 key 可用（`embed.ts:81` 只要有 baseURL 就行）。**但受 N1 约束**：只对新轮次生效。

### N5 C3 的接口描述需要改

早前 C3 写「`gm_search` 返回的每条记忆带 `session_id` / `outcome` / `summary` / 命中的 `.agents/` 路径」。复核 `dsh.ts:864-880` 的实际输出格式：`[TURN ${outcome}] ${summary}` + `subject --[predicate]--> object` 三元组 + `[type] name\ndescription\ncontent\nTemporal: {...}` 节点块。

- `outcome` / `summary`：**有** ✓
- `session_id`：**没有** ✗（源 id 在库里有 `gm_turn_memory_sources`，但输出格式不暴露）
- `.agents/` 路径：**间接有** —— 路径以导航词身份出现在三元组对象里（例如 `subject --[写入位置]--> "d:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\policy-resync-review.md"`），不是结构化字段。调用方要自己从三元组里挑。

## 4. 仍未决（unresolved）

| 项 | 为什么还没定 | 影响 |
|---|---|---|
| S5 的「跨 162 session / 近 24h 新增 74」 | 库在核验期间被外部负载改动，时间窗统计需重跑 | 低：只是规模感 |
| §5③ 的残留：宿主压力型 compaction 与 graph-memory 归档面改写的先后 | 需要一场长会话 + 两边同时写 surface 的对照实验 | 中：长会话里可能出现重复或互相覆盖的 surface 操作 |
| `assistantTools` 的 profile 覆盖是否真能生效（N3） | 未实测，需重启宿主 | 中：这是 S8 的唯一解法 |
| 本机是否有别的负载会继续清扫这个共享库（N2） | 那是别的团队的东西，本工作项无权改动 | 中：任何基于库里的数字都是快照，不该当基线 |
| 早前报告未读的源码段（`src/store/sqlite.ts`、`src/engine/llm-guard.ts`、`src/engine/dsh-extraction-route.ts`、`src/extractor/contract.ts`、`src/graph/pagerank.ts`、`src/types.ts`、部分 `store.ts`） | 已读部分足以支撑上面全部判定；剩余部分不改变结论 | 低 |

## 5. 对早前提议 C1–C7 的影响

| 提议 | 影响 |
|---|---|
| C1 「召回是线索不是证据」 | **不变，仍是第一优先**。理由被加强：召回给的是别人模型的一句话 + 无置信度的三元组（S1/§1.3 复核通过） |
| C2 lane 报告必须带可复核 file:line | **不变**。工具轨迹确实被归档（`<graph-memory-trace>` 逐字节复核通过） |
| C3 暴露只读 `gm_search` | **接口描述要改**（N5：没有 `session_id`，路径是三元组里的词）。另外 `gm_search` 的召回源是整句 LIKE + 字面种子 ⇒ 它的强项是**路径/术语命中**，不是语义 |
| C4 brief 加「先前结论」区块 | **不变，仍需你拍板**。约束更明确：现在没有 embedding，只有字面命中有效（S7） |
| C5 收口时 `gm_record` 回写 | **不变**。注意 `gm_record` 写的是**旧节点表**（`dsh.ts:884-911` → `upsertNode`），而旧节点表刚被外部清扫清空（N2）⇒ 回写会重新长出一棵与导航图平行的树；价值下降，建议仍按「图谱=指针、文件=事实」用 |
| C6 / C7 | **仍不建议** |

## 6. 附带建议（新增）

1. **`.agents/` 仍未跟踪也未忽略**（复核确认）：`git check-ignore -v .agents` 退出码 1、`git ls-files .agents` 0 行、`.gitignore:1` 只有 `node_modules/`、`git status --short` 显示 `?? .agents/` ⇒ `git clean -fd` 会删掉需求集、决策、报告，而图谱只是**指向**这些文件的指针。**建议加一行 `.gitignore`**（需要你拍板）。
2. **graph-memory 与 swarm 是两个共享状态**：图谱库在 `~/.dsh/graph-memory/`，全项目全 profile 共用；今天已被另一负载清扫（N2）。swarm 的真源文件在仓库 `.agents/` 里，**别把图谱当台账**这条规则因此更重要。

## 7. 证据索引

- 源仓库：`D:\project\graph-memory`（HEAD `5841b1987c3967998818764c9d4238add5f3aa7c`，工作区干净）
- 安装副本：`C:\Users\leroy\.dsh\profiles\desktop\node_modules\graph-memory`（逐字节比对：same=35 / realDiff=0 / missingInInstalled=31）
- 宿主：`D:\software\dsh\resources\app.asar`（182,766,714 字节，18,234 文件）内 `node_modules/@deepseek-ai/dsh-subagent-fork-in-process/lib/index.js`、`dsh-agent/lib/index.js`（`agent/created` 作用域过滤）、`dsh-tool-cordis/lib/types/api-catalog.js`（`agent/pre-step` 签名与 waterfall 语义）
- billion-context：`C:\Users\leroy\.dsh\profiles\desktop\node_modules\billion-context\dist\agent\dsh-native.js`、`dist\agent\dsh-compaction-gate.js`
- 数据：`C:\Users\leroy\.dsh\graph-memory\graph-memory.db`（只读；**当前** 627 memories / 1266 messages / 8807 terms / 4188 triples / 0 turn_vectors / 0 旧节点 / 4719 个 term 侧 community_id / 0 quarantined / 8 pending）
- 外部清扫痕迹：`C:\Users\leroy\.dsh\graph-memory\novel-sweep.log`、`novel-sweep.py`、`*.bak-*` 备份
- 早前报告：`.agents/reports/graph-memory-swarm-integration.md`（135 行）
- 本报告：`.agents/reports/graph-memory-double-confirmation.md`
