# F-048g 独立阅读窗 JavaScript 围栏高亮

> 状态：2027-01-01，alpha.436 按连续迭代授权由 Agent 代验通过，独立代码与最终交付复核通过。F-048、F-024 仍开放。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-048f](F-048f-editing-javascript-fences.md)，让独立阅读窗口的可见 JavaScript 代码按语法显示颜色。沿用主窗的语言别名和短围栏范围。复制仍取完整代码，查找结果优先显示，未知语言保留原文。

## 最小方案

按 S-16、S-16a 使用已有规范解析结果，核对顶层闭合围栏及受控文本节点。沿用本地 Lezer 后台模块和密度保护，按可见范围加载，用 CSS 自定义高亮在原节点上标色。保留原 DOM 审计规则。折叠、离开视口和关闭窗口时撤销失效工作，失败回退原文。

## 最小验收

- 自动核对原始语言、正文偏移、密集行、不合格输入、过期回执、清理及产物动态依赖。
- 普通 WK 从主窗进入独立阅读窗，核对着色、主题、查找、折叠与复制。对照缺少语法分包的副本。

## 继承约束检查

- F-002 仅本地资源，不改原文件，离线由用户最终集中确认。
- 中文与外观检查中文代码及纸页、墨夜。
- 命令与键盘沿用阅读查找、复制和退出。
- 安全与日志不执行代码，不创建来自 Markdown 的元素、样式或模块路径，不记录正文。

## 实现与自动验证

- [独立阅读入口](../../apps/desktop/src/mainview/reader.tsx)只在正文和折叠结构通过审计后挂载[代码颜色](../../apps/desktop/src/client/reader-fences.ts)。规范树中的根节点、原始语言、完整起止标记和正文必须一致。按已登记的块、代码容器、折叠正文及唯一文本节点核对归属。保持 UTF-16 偏移，不拆分文本节点，不增加 HTML，不变更内容安全策略。
- 两个窗口共用[别名与后台入口](../../apps/desktop/src/client/fence-language.ts)、[着色类别和逐行保护](../../apps/desktop/src/client/fence-presentation.ts)。阅读窗不创建编辑器。只处理可见、未折叠的顶层短围栏，每批按文档顺序最多 4 块、合计 4,096 码元，单块最多 2,048 码元，每行超过 256 个区间略过该行。各窗独立管理 Worker，查找高亮优先于语法颜色。
- 源码 `bun test apps/desktop/src/client/{reader-fences,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，27 个文件，144 项通过，4,727 次断言。真实语法配合模拟视口、Worker 回执和高亮注册表，覆盖 BOM、CRLF、CR、中文与 emoji、实体转义别名拒绝、过期归属和正文、折叠及卸载、加载失败后重新进入、查找条目保留和批量限制。
- 初次 Lint 指出接口定义、字符串前缀判断及可选链三处规范问题，调整后定向检查通过。
- 6 个相关客户端文件 Prettier、`bun run typecheck`、`bun run lint`、`bun run check:feature-docs` 通过。独立代码复核通过。复核者使用 alpha.435 包内 Bun 验证当前工作区 13 个文件，86 项通过、1,245 次断言。另核对 1,080 组换行、边界、语言和 Unicode 的原文偏移。在模拟 DOM 与视口接入真实折叠注册、查找和 Bun Worker，导入期间折叠第一块只为其余块着色，展开复用实例，查找优先且原文不变，pagehide 清理后保留查找条目。
- macOS arm64、本机 Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 未签名构建通过。包配置、更新清单及解包版本为 `0.1.0-alpha.436`，标识 `2gyuuca28hnf6`，zstd 文件 SHA-256 为 `cda7bf836ef711b8cca89e2ff4953ee09fd426e2fb7d172572fcd154248f3df0`。保留分包体积、Browserslist、CSS 的 evil 引用、Rust 未用字段 index、重复库及 hdiutil 弃用提示。
- 隔离 HOME、配置和临时目录，umask 022，alpha.436 包内 Bun 运行上述定向命令，144 项通过、4,727 次断言。全量 `bun test` 共 351 文件，2,662 项通过、55 跳过、0 失败、51,349 次断言。

## 普通 WK 代验

- 通过原生选择器打开 `fixture48g/read.md`，点击「在阅读窗口打开已保存版本」。纸页下首块 `~~~JavaScript 示例` 的 const 为紫色，count 为蓝色，42 为橙红色，中文与 emoji 注释为灰蓝色，第二行字符串为绿色。中间 javascriptX 原样单色，末块 js 的 let 与 23 有颜色。
- 切到墨夜，收起首块，⌘F 查找 count，折叠时计数 1 / 1。点「下一个匹配」自动展开，count 为浅色文字配棕橙底，周围关键字浅紫、数值橙、字符串绿，未知语言仍为单色。
- 关闭查找，再次折叠首块，点击「复制代码正文」显示「已复制」。⌘W 关闭子窗，主窗 ⇧⌘M 切源码，⌘↓ 后 ⌘V 核对两行正文 `const count = 42; // 中文🙂` 和 `let label = "paper";`，没有语言和围栏标记。⌘Z 后回到已保存状态。
- 另打开 `fixture48g/h.md` 的阅读窗，标注 js · 3 行，首尾两行及中文注释有颜色，中间密集运算符整行单色，自然拆为五个显示行。
- 故障副本经 `diff -qr` 核对仅缺 `fence-parser.worker-D8Ll733k.js`。重走 read.md 路径，三块正文完整、单色，仍能收起和展开。日志出现两次该模块地址空响应。两份应用均由子窗 ⌘W、主窗 ⌘Q 正常退出，返回 0，两个夹具的 SHA-256 均未变。启动日志保留 Bootstrap install failed / FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable，未验安装流程。

## 包体观察与接续

- 从解包的 index.html、reader-snapshot.html 递归追踪脚本依赖。两窗按需使用同一份 131,521 字节的语法 Worker 分包，与 dist 一致。104,183 字节的 index-DHKvCGeh.js 仅见于主窗动态依赖。初查尝试按 languageDataAt 排除静态依赖失败，前后两版 reader 脚本各有两处该字符串。未据此认定阅读脚本不含编辑器状态库。
- 按阅读 HTML 引用的四个静态脚本未压缩字节求和，alpha.435 为 515,888，alpha.436 为 551,693。reader 增加 3,334，source-search-protocol 增加 32,471，另两份无变化。共享脚本出现树遍历方法与更多着色标记。初步判断传输校验与 Lezer 着色实现共用导入值得拆分，未测启动耗时或逐模块字节归属。
- 普通阅读窗有限范围代验通过，独立最终复核已核对包版本、摘要、测试日志、故障副本差异与夹具，实窗依据主线记录。下一片 F-024j 分离传输校验、样式编号和额度与解析依赖，对比静态体积，回归普通主窗与阅读窗。F-024、F-048 及 OBL-014、OBL-022 继续开放。长围栏、嵌套、其他语言、行号、调度与配额另行承接，换行保留专项。未实测未保存快照着色、大范围滚动和内存。本轮无新增人工项，离线留最终集中验收。
