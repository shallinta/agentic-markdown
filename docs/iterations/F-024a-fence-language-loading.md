# F-024a 围栏语言解析模块按需加载实验

> 状态：2027-01-01，alpha.424 已由 Agent 代验，独立代码和最终交付复核通过。F-024 与 F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-039au](F-039au-source-highlight-lifetime.md)。验证 S-16 的 JavaScript 解析器能否独立打包，等到主窗口编辑视图出现对应围栏再从本地加载。只在主窗解析实验内观察，不改变普通窗口的着色或 Markdown 字节。

## 最小方案

从 CodeMirror 提供的可见范围和已有 Markdown 树判断需求。仅接受固定的 js 与 javascript 标记。模块加载后解析固定样本验证可用性，不运行围栏内容。单窗只容纳一种语言，合并在途请求，视图销毁或需求消失后不向旧视图交付。失败保持纯文本。用已有采样按钮观察。OBL-014 本轮仅验证单模块并发与失效隔离，OBL-022 仅验证单窗复用与计数。多语言调度、成本与淘汰、实际着色、阅读窗口另行承接。

## 最小验收

- 自动验证视口外、未知语言、别名、并发、失败及释放。核对生产包入口与动态资源的依赖关系。
- 同包 WK 打开合成文档，先看未知围栏，再滚至 JavaScript 围栏，切换文档并关闭，检查加载次数和当前需求。默认窗口回归打开与退出。

## 继承约束检查

- F-002 使用本地资源和合成文件，保持联网，最终离线由用户集中确认。
- 中文与外观沿用现有中文采样区和主题，检查普通窗口。
- 命令与键盘沿用采样按钮和键盘滚动，不增加快捷键。
- 安全与日志只采集汇总状态，模块路径固定，不记录路径、正文或错误详情。

## 实现与自动验证

- [实验插件](../../apps/desktop/src/client/fence-language-lab.ts)在编辑模式扫描 CodeMirror 可见范围内已有语法树的 CodeText 节点。读取原始 CodeInfo 最多 11 个字符，用完整首词判断 js 或 javascript，大小写均可。只有固定路径的动态导入，成功后解析常量 `const sample = 42`，核对变量声明下的数字节点。没有解析或执行用户代码。插件不持有解析结果，模块由窗口的模块系统保留。数值快照中，在途合并与成功后复用合并计数。失败不写编辑状态，下一次重新出现需求才重试。
- [主窗实验](../../apps/desktop/src/client/parser-reuse-sample.ts)经[文档控制器](../../apps/desktop/src/client/documents.ts)为挂载的编辑器注册插件。[采样区](../../apps/desktop/src/components/editor-cache-probe.tsx)仅展示按下按钮时的读数。独立复核复现了短折叠仍在可见范围内，以及未闭合围栏末尾换行留在折叠区外的问题。改为检查开头行尾的折叠归属，在折叠范围改变时重算。修正后独立复核的 216 组折叠对照、188 项测试和 2,031 次断言通过。
- 将锁文件中已有的 `@lezer/javascript` 1.5.5 声明为直接依赖。`bun install --frozen-lockfile --ignore-scripts`、`bun run check:lockfile`、`bun run typecheck` 和 `bun run lint` 通过。初次格式和 lint 检查发现测试换行、方法引用与多余 async，修正后相关文件 Prettier 通过。构建期间另一次 lint 扫到 Electrobun 的两个临时文件报错，构建结束后原命令通过，未修改检查范围。
- 源码和包内 Bun 各执行 `bun test apps/desktop/src/client/{fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 285 项通过，3,836 次断言。隔离目录用包内 Bun 执行 `bun test`，2,628 项通过、55 跳过、0 失败，50,510 次断言，99.87 秒。延迟导入、失效视图、异常重试及短折叠由[定向测试](../../apps/desktop/src/client/fence-language-lab.test.ts)覆盖。
- macOS arm64，Rust 1.90.0，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源配置、更新清单与解包版本均为 0.1.0-alpha.424，标识 `2zgwk3uumbmw`，压缩包 SHA-256 为 `04e9e5a399d7ffa26e238b8c9cdfed8ccb1e33693541f8f3114c79a03626378a`。保留既有浏览器数据库、资源路径、分块体积、未读字段、重复链接库及 hdiutil 弃用告警。
- 在 dist 和解包后的 mainview 中以 `JSXStartTag LineComment BlockComment Script` 定位到唯一语法表，位于 `index-lBuIM9xY.js`，两份均为 104,287 字节且内容相同。从各 HTML 的脚本和预加载项出发，用 `Bun.Transpiler.scanImports` 递归检查 6 个静态依赖文件，均未静态引入此模块。只有主入口 `index-E0J7Rth5.js` 的一次动态导入指向它。文件大小不代表运行时内存占用。

## 真实 WK 代验

2027-01-01，Agent 使用同一解包版本和两个隔离数据目录。实验启动设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace`。通过系统选择器加入 fixture24a。a.md 首屏为 other 围栏，150 段占位后是带 title 的 js 波浪线围栏。b.md 使用 JavaScript 反引号围栏。每步重新点击「采样缓存」读数。

| 动作 | 模式 | 状态 | 需求视图 | 加载 | 复用 |
| --- | --- | --- | --- | --- | --- |
| 双击 a.md，首屏 | 编辑 | 无需求 | 0 | 0 | 0 |
| ⌘↓ 至末尾，看到 const bottom = 42 | 编辑 | 可用 | 1 | 1 | 0 |
| ⇧⌘M，看到原始语言信息行 | 源码 | 无需求 | 0 | 1 | 0 |
| 双击 b.md，看到 const second = 7 | 编辑 | 可用 | 1 | 1 | 1 |
| ⌘W 返回 a.md 文末 | 源码 | 无需求 | 0 | 1 | 1 |
| ⇧⌘M 转回编辑 | 编辑 | 可用 | 1 | 1 | 2 |
| ⌘W 关闭末篇 | 空窗 | 无需求 | 0 | 1 | 2 |

默认窗口无采样按钮。通过系统选择器单独打开 b.md，编辑模式显示语言名和正文，切到源码可见原始反引号和语言名，两个模式均为已保存。⌘W 回到欢迎页。两次 ⌘Q 均正常退出，启动等待命令返回 0，两篇 SHA-256 均未变。启动仍有安装集成 FileNotFound、sandbox_extension_issue_file_to_process、IMKCFRunLoopWakeUpReliable 记录，未验证安装流程或输入法。

## 后续

实验只验证一种语言在编辑视图按需加载和复用。可见范围包含 CodeMirror 的视口缓冲区，加载次数为导入请求计数。没有测量物理磁盘读取、模块卸载或 WebKit 堆回收。本轮直接动态导入用于核对分包。F-024b 按 S-16a 用 CodeMirror 的 `LanguageDescription` 加载语言，接续可见代码块的有界解析和失效隔离实验。正式高亮、其他语言、阅读消费者和多模块调度仍待承接，围栏换行专项与最终离线安排不变。
