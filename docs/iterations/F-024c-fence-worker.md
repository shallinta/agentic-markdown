# F-024c 可见围栏后台解析实验

> 状态：2027-01-01，alpha.428 已由 Agent 代验，独立代码与最终交付复核通过。F-024 和 F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024b](F-024b-visible-fence-parsing.md)。在单独的主窗实验中将 JavaScript 解析与可着色区间统计移入本地 Worker，避免上一轮连续小于号样本的同步解析占用编辑线程。保留原实验作对照。普通窗口不变。

## 最小方案

沿用已有可见范围、折叠判定、60 毫秒合并和每视图最多四块、每块 2,048 码元、总计 4,096 码元的限制。固定模块按需导入，Worker 接收合格块文本，仅返回数字摘要。视图每次最多一个在途请求，变更即取消旧任务，离开时释放。失败或超时保持纯文本，不转回同步解析。OBL-014 承接单视图取消与旧结果隔离，OBL-022 承接传输上限和实例释放，跨模块调度、配额与淘汰仍开放。

## 最小验收

- 受控测试验证消息边界、取消后迟到、异常及重试。复跑上一轮的声明、运算符和连续小于号样本。
- 同包 WK 用合成文档验证后台结果、切走归零、重新挂载与关闭，默认窗口回归。

## 继承约束检查

- F-002 使用本地固定模块和合成文件，保持联网，最终离线集中由用户确认。
- 中文与外观沿用现有实验采样区，普通窗口无新增界面。
- 命令与键盘沿用采样按钮和现有快捷键。
- 安全与日志不执行 Markdown 或 JavaScript 正文，不记录文本、路径或异常详情，不放宽现有内容安全策略。

## 实现与验证边界

- [主窗开关](../../apps/desktop/src/bun/app/window.ts)仅在本地正式资源入口、未启用性能实验台时接受 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-worker`。[解析实验](../../apps/desktop/src/client/parser-reuse-sample.ts)沿用 grace 的解析保留策略。原有 grace 等选项继续使用 LanguageDescription 作同步对照。默认窗口不启用任一实验。
- [可见范围插件](../../apps/desktop/src/client/fence-language-lab.ts)只在有 JavaScript 需求时动态导入本地 Worker 构造模块。既有 Blob Worker 策略不变。构造模块可用与 Worker 成功解析分开统计。已有树中的合格正文按 F-024b 规则抽取，消息只含请求号和最多四段文本。[后台入口](../../apps/desktop/src/client/fence-parser.worker.ts)内置已锁定的 Lezer JavaScript 语法，与同步路径复用[计量函数](../../apps/desktop/src/client/fence-measurement.ts)。仅解析，不执行内容。
- [请求管理](../../apps/desktop/src/client/fence-worker-client.ts)为每个挂载视图最多保留一个 Worker。输入和响应均检查上限，回执核对请求号、成功与失败块数、可达的成功块长度和区间数。修改时撤销计时器并终止在途实例，旧请求和旧视图各自校验代次。已经完成的实例在同视图仍有合格正文时复用。离开需求即释放，仍有语言标记但无合格正文时在下一次延迟检查后释放。启动、发送、接收失败或超时 5 秒后释放并标记失败，下一次需求变化可重试。
- [采样区](../../apps/desktop/src/components/editor-cache-probe.tsx)报告当前实例、在途、完成、失败及最近一批在 Worker 内的解析耗时。该耗时不含延迟合并、模块加载、实例创建和消息往返。失败视图与单块解析异常分别计数。观测实例释放指已调用 terminate 并清除引用，未测堆回收。

## 首包发现与调整

- alpha.427（`1w90baqgm1mh`）源码及包内定向各 294 项通过，包内全量 2,637 通过、55 跳过、0 失败。独立评审提醒只有不合格围栏时可能保留空闲实例，首包已在下一次合并检查时释放并补测试。
- 在真实 WK 实验窗中，a.md 从首屏未加载到文末一块，再回首屏释放。b.md 两块共 18 码元、5 个区间。c.md 从一块翻页到两块共 4,096 码元、0 个区间。d.md 两段分别为 `1+` 重复 1,024 次。首屏一块成功，Page Down 后同一批两块均报告失败，后台消息本身完成。切源码归零，切回编辑两块恢复，共 4,096 个区间，关闭后 c.md 也恢复。未捕获异常类型，不能归因为某一具体引擎错误。首包不交付。
- d.md 单块实测语法树深度 1,027。为降低调用栈风险，alpha.428 改用 Lezer 的 tree.iterate 和 getStyleTags，显式记录父级样式，按原顺序合并邻接区间。仅适用当前独立 JavaScript 语法，无挂载子语言和继承样式。同步与后台实验共用该实现。用含模板、转义、注释、错误节点和上下文样式的样本对照 highlightTree 的起止和样式。额外用种子 7 的 3,000 组短片段对照，结果一致。定向回归重复一块、两块交替。

## 自动验证与打包

- 相关文件 Prettier、`bun run typecheck`、`bun run lint` 通过。源码与 alpha.428 包内 Bun 分别执行 `bun test apps/desktop/src/client/{fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 296 项通过、3,920 次断言。隔离目录下包内执行 `bun test`，2,639 通过、55 跳过、0 失败，50,593 次断言，用时 102.05 秒。超时、消息异常、取消后晚到、等长改动和不合格正文释放由自动验证覆盖。
- macOS arm64 和 Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源配置、更新清单与解包版本均为 0.1.0-alpha.428，标识 `1wuif5fyil90l`，压缩包 SHA-256 为 `1dedcf74254a1c42b60c1d3d7cd18ff738b3c5b78d500cbd5355fb1ac8c5bf02`。沿用既有构建告警，包括分块体积、未读字段、重复链接库及 hdiutil 弃用。解包的 Worker 模块 `fence-parser.worker-CPs5B6l-.js` 为 131,054 字节，与 dist 一致。主入口 `index-D9-Tyo8h.js` 有一次动态导入。同步和后台实验各带一份语法表，增加磁盘占用，均未进入从 HTML 追踪的六份静态依赖。
- 独立代码复核用 alpha.426 包内 Bun 加载修正后源码，48 项、728 次断言通过。两种解析器入口各对照 2,539 份样本，5,078 组区间一致。另用真实 Bun Worker 复核取消、重建和单块双块交替，插件模拟验证无合格正文时释放。

## 后台样本

alpha.428 包内 Bun 加载源码 Worker。每批发两块相同文本，三组依次各做六次，共用一个实例。记录从发出请求到收回消息的用时，首轮包含启动等待。未测浏览器帧耗时，不能据此断言交互提速。

| 每块样本 | 总码元 | 区间 | 批次 | 后台解析毫秒 | 往返毫秒 |
| --- | --- | --- | --- | --- | --- |
| `const i = 42;` 加换行重复 146 次 | 4088 | 1460 | 6 | 6.53～32.70 | 6.61～57.88 |
| `1+` 重复 1024 次 | 4096 | 4096 | 6 | 4.06～16.03 | 4.21～16.15 |
| `<` 重复 2048 次 | 4096 | 0 | 6 | 26.06～76.40 | 26.14～76.59 |

## 真实 WK 验收

2027-01-01，主线 Agent 操作 alpha.428 解包后的系统 WebView。隔离主窗设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-worker`，通过系统选择器加入同一测试目录。a.md 首屏为 other 围栏，150 个占位段落后为 js title 围栏。b.md 为反引号 JavaScript 和波浪线 js 两块。c.md、d.md 分别使用上表的小于号与运算符双块。每次操作后重新点击「采样缓存」，下表为首次顺序采样。无在途任务，块失败和视图失败均为 0。

| 动作 | 模块加载/复用 | 实例 | 块/码元/区间 | 完成视图 | 后台解析毫秒 |
| --- | --- | --- | --- | --- | --- |
| a.md 首屏 | 0/0 | 未加载 | 0/0/0 | 未加载 | 未加载 |
| ⌘↓ 文末 | 1/0 | 1 | 1/17/4 | 1 | 2 |
| ⌘↑ 回首屏 | 1/0 | 0 | 0/0/0 | 0 | 0 |
| b.md | 1/1 | 1 | 2/18/5 | 1 | 2 |
| c.md 首屏 | 1/2 | 1 | 1/2048/0 | 1 | 16 |
| c.md 翻页 | 1/2 | 1 | 2/4096/0 | 1 | 33 |
| d.md 首屏 | 1/3 | 1 | 1/2048/2048 | 1 | 3 |
| d.md 翻页 | 1/3 | 1 | 2/4096/4096 | 1 | 4 |
| ⇧⌘M 切源码 | 1/3 | 0 | 0/0/0 | 0 | 0 |
| ⇧⌘M 切回编辑 | 1/4 | 1 | 2/4096/4096 | 1 | 13 |
| ⌘W 回到 c.md | 1/5 | 1 | 2/4096/0 | 1 | 45 |

又两次重开 d.md，均从 2,048 个区间翻页至 4,096 个，双块用时各 5、4 毫秒。关闭后 c.md 回到一块可见，0 个区间。最后核对活动标题与正文，文件树仍选中 d.md。三次均未复现首包的失败。

同包关闭实验开关，用普通窗口单独打开 b.md。编辑显示语言和两段正文，切源码可见两种原始围栏及语言名，均为已保存，无采样按钮。关闭回欢迎页。两个窗口分别 ⌘Q 正常退出，等待命令均返回 0。四份文档的 SHA-256 均不变。启动仍有安装集成 FileNotFound 和 sandbox_extension_issue_file_to_process 告警，未验安装。无新增人工验收。下一片 F-024d 先验证如何在上限内传递并校验实际区间。正式着色、其他语言、阅读窗、跨模块调度和最终离线继续跟踪。
