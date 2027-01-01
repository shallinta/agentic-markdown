# F-024d 围栏着色区间传输实验

> 状态：2027-01-01，alpha.429 已由 Agent 代验，独立代码及最终交付复核通过。F-024、F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024c](F-024c-fence-worker.md)。让主窗实验收到每个合格 JavaScript 围栏的起止位置和样式编号，核对真实传输量和原文归属。仍只显示采样，不向普通窗口或实验正文添加装饰。

## 最小方案

每次沿用最多四块、单块 2,048 个 UTF-16 码元、合计 4,096 码元。按输入顺序每块独立返回三元组数组，样式使用本地固定表，空结果与失败分开。客户端核对任务、块数、长度、边界、样式和顺序，通过后从实际数组计算统计。OBL-014 承接取消和过期隔离，OBL-022 承接结果大小和释放。跨模块配额与调度仍开放。

## 最小验收

- 自动对照 Lezer 区间，覆盖中文与表情、两块密集输入、局部失败、错误回执、等长修改和取消。
- 真实 WK 用上一轮四份文档核对字节数和切换时的释放，普通窗口回归两种模式。

## 继承约束检查

- F-002 采用本地固定语法和合成夹具，保持联网。最终离线由用户集中验收。
- 中文与外观沿用实验采样区，普通窗口无新界面。
- 命令与键盘沿用采样按钮、翻页和模式切换。
- 安全与日志仅传当前请求内的本地文本和数字结果，不执行代码，不接受外部样式或输出文档内容。

## 实现和证据范围

- [后台入口](../../apps/desktop/src/client/fence-parser.worker.ts)使用 [区间编解码](../../apps/desktop/src/client/fence-spans.ts)。每一块用一个独立的 Uint16Array 表示，各区间依次写入块内起点、终点（不含）及本地样式编号。17 种样式来自当前锁定的独立 JavaScript 语法。未知样式或解析异常只使该块返回 null，成功但没有样式时传空数组。通过 postMessage 的转移列表交付缓冲区。
- [接收端](../../apps/desktop/src/client/fence-worker-client.ts)在请求期间保留至多 4,096 码元的输入以核对边界。先检查当前请求和视图代次，核对回执结构、数组类型、整块缓冲区、三元组长度、顺序、非空、样式编号以及是否切开 UTF-16 代理对。任一畸形结果均拒收整批并释放实例，不提交前缀。块顺序对应请求顺序，不重复解析来验证语法语义。
- [视图](../../apps/desktop/src/client/fence-language-lab.ts)在通过校验后只保留汇总数字。变化时清零，离开需求时终止实例。每视图单批至多 4,096 个区间，数组最多 24,576 字节。此限制不含消息结构、临时分配、语法树或运行时堆。未测峰值内存和帧耗时。
- [传输测试](../../apps/desktop/src/client/fence-spans.test.ts)用真实 Bun Worker 接收四块并对照 Lezer 的 highlightTree。另测密集区间、空白、局部失败和第二块畸形。主线额外以种子 7 生成 5,000 个短片段，比较往返的起止和样式，全部一致。独立代码复核使用 alpha.428 包内 Bun 执行当前源码，51 项、765 次断言通过。另对照 18,076 组样本、137 个代理对边界，实际 Worker 覆盖在途取消、双块和四块密集输入、调用方数组变更和实例销毁。
- 首次类型检查发现测试中预期值和实际值的数组类型不一致。统一为起点、终点、样式三元组后，相关文件 Prettier、`bun run typecheck` 及 `bun run lint` 均通过。

## 打包与自动验证

- macOS arm64、Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包配置、更新清单和解包版本均为 0.1.0-alpha.429，标识 `26d8ssf7lenv`，压缩包 SHA-256 为 `fa4c8fdec6833aa5b46889336f9dea0cfa2369aca153da6be49fd5e5b77aa97d`。保留分块体积、未读字段、重复链接库与 hdiutil 弃用等既有告警。解包的 `fence-parser.worker-D8Ll733k.js` 与 dist 一致，共 131,521 字节。入口 `index-Csf45EbI.js` 有一次动态导入，沿 HTML 追踪的六份静态依赖未含 JavaScript 语法表。
- 源码与包内 Bun 分别执行 `bun test apps/desktop/src/client/{fence-spans,fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 299 项通过、3,957 次断言。隔离目录包内执行 `bun test`，2,642 项通过、55 跳过、0 失败，50,630 次断言，用时 99.99 秒。
- 包内 Bun 启动源码 Worker，沿用 F-024c 三组双块样本，每组连续六次。声明、密集运算符、连续小于号分别返回 8,760、24,576、0 字节。收到消息后单独测量接收校验，每组分别为 0.034～1.986、0.047～1.176、0.006～0.009 毫秒。仅为本机观察，不含传输与绘制。

## 真实 WK 验收

2027-01-01，主线 Agent 通过系统选择器在隔离窗口加入 F-024c 原四份测试文档。使用 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-worker` 启动解包后的应用，每次操作后点击「采样缓存」。所有采样均无块失败和视图失败。区间数由回传数组计算。

| 操作 | 块 | 码元 | 区间 | 数组字节 | 实例 |
| --- | --- | --- | --- | --- | --- |
| a.md 未知语言首屏 | 0 | 0 | 0 | 未加载 | 未加载 |
| ⌘↓ 文末 | 1 | 17 | 4 | 24 | 1 |
| ⌘↑ 首屏 | 0 | 0 | 0 | 0 | 0 |
| b.md 两种围栏 | 2 | 18 | 5 | 30 | 1 |
| c.md 连续小于号 | 1 | 2048 | 0 | 0 | 1 |
| c.md 翻页 | 2 | 4096 | 0 | 0 | 1 |
| d.md 密集运算符 | 1 | 2048 | 2048 | 12288 | 1 |
| d.md 翻页 | 2 | 4096 | 4096 | 24576 | 1 |
| ⇧⌘M 切源码 | 0 | 0 | 0 | 0 | 0 |
| ⇧⌘M 切回编辑 | 2 | 4096 | 4096 | 24576 | 1 |
| ⌘W 关闭后回到 c.md | 2 | 4096 | 0 | 0 | 1 |

普通窗口关闭实验开关，独立打开 b.md。编辑模式显示语言与原文，源码模式显示反引号和波浪线两类原始标记，均为已保存，无实验按钮。关闭回欢迎页。两次 ⌘Q 退出后等待命令均返回 0，四份夹具 SHA-256 均未变。保留启动日志中的安装集成 FileNotFound、sandbox_extension_issue_file_to_process 和普通窗口中的 IMKCFRunLoopWakeUpReliable 提示。本轮未验安装和输入法。

未新增集中人工验收。下一片 F-024e 在实验窗口验证把区间映射回可见代码并实际着色，观察密集区间的显示成本。正式接入、其他语言、阅读窗口、调度配额与最终离线仍开放。
