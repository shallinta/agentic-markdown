# F-048f 主窗口编辑 JavaScript 围栏高亮

> 状态：2027-01-01，alpha.435 按连续迭代授权由 Agent 代验通过，独立代码与最终交付复核通过。F-048 和 F-024 仍开放。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024i](F-024i-fence-language-registry.md)。普通主窗口编辑模式为可见的顶层闭合 JavaScript 围栏着色，支持 js 和 javascript 两种别名。保留原文、折叠、复制与撤销行为。源码模式、独立阅读窗和换行方式保持原状。

## 最小方案

按 S-16 和 S-16a 复用单窗注册表、本地 Worker 和 CodeMirror 装饰。在普通窗口只为满足解析条件的正文加载语法，沿用逐行密度保护，跳过不支持的结构。实验采样、暂留解析树与源码高亮均不随之启用。切换模式、折叠或编辑时取消旧请求。

## 最小验收

- 自动检查别名、不可解析或折叠时不加载、过期回执、密集行降级与包内动态依赖。
- 普通 WK 核对已知和未知语言、源码原文、折叠展开、编辑撤销及缺失 Worker 时仍可操作。

## 继承约束检查

- F-002 只使用本地资源，不回写 Markdown，离线留最终集中验收。
- 中文与外观沿用主题，检查中文注释。
- 命令与键盘沿用原有模式切换、折叠与撤销，不新增快捷键。
- 安全与日志沿用固定语法模块，不执行代码，不记录正文或路径。

## 实现与自动验证

- [普通主窗](../../apps/desktop/src/components/document-service-panel.tsx)只在没有解析实验时创建一套[围栏扩展](../../apps/desktop/src/client/fence-language-lab.ts)，同一窗口的打开、恢复和重读共用。沿用已有编辑器、注册表、Worker 和主题。正式入口关闭视图计时和实验面板，保留原有实验对照。
- 只为可见、未折叠且能完整映射的围栏请求模块。每批最多 4 块，每块最多 2,048 个 UTF-16 码元，合计最多 4,096。每行超过 256 个标记就略过该行的颜色。编辑时撤下旧装饰，纯视口变化仅保留仍入选的块。以上沿用现有实现保护，未设新性能目标。
- 初次静态检查发现测试空方法与导入顺序问题。补充无文档交易的断言并调整导入。初次义务检查缺少「命令与键盘」独立条目，补齐后检查通过。
- 源码执行 `bun test apps/desktop/src/client/{fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，23 个文件 315 项通过，4,645 次断言。包含模拟 Worker 和真实 Lezer 解析的密集行、切源码后迟到回复、别名复用及不合格围栏零加载。
- 独立代码复核通过。评审使用 alpha.434 包内 Bun 跑当前源码 11 个文件 210 项通过，3,486 次断言。另验 127 组视口、模式、折叠、迟到回执及模拟组合输入，真实控制器配模拟视图核对打开、重读和恢复，4 次 Worker 创建均已释放。
- 围栏相关文件 Prettier、`bun run typecheck`、`bun run lint` 和 `bun run check:feature-docs` 通过。alpha.435 包内 Bun 在隔离 HOME、应用数据区和临时目录以 umask 022 跑相同定向，315 项通过、4,645 次断言。全量 `bun test` 共 350 个文件，2,658 通过，55 跳过，0 失败，51,318 次断言。
- 本地 Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。未签名 macOS arm64 压缩包 SHA-256 为 `0cfeb8ca3c4d1fbbb2e9012e991f0a8253184c5ed18bfe155a0a73b64b9ed7fd`。源配置、更新清单和解包版本均为 alpha.435，清单和包内标识均为 `302ba7nmu3ys9`。保留大分块、Rust 未读字段、链接库重复和镜像工具弃用警告。
- 从主窗 HTML 用 TypeScript 语法树追踪静态与动态依赖。4 个静态脚本未包含两个动态分包。直接语法 `index-DdrXMuPs.js` 104,287 字节，后台 `fence-parser.worker-D8Ll733k.js` 131,521 字节，均与 dist 逐字节一致。未测堆占用或实际读盘次数。

## 真实 WK 代验

2027-01-01，Agent 在隔离数据区启动普通主窗，未开启解析实验。系统文件选择器逐个打开合成文档。以下颜色均由浅色窗口截图核对，编辑状态另用辅助功能树核实。

- a.md 的 `~~~JS 示例` 在未聚焦时右上角显示 JS。关键字为紫色、变量定义为蓝色、数字为橙红色、中文注释为灰蓝色。⇧⌘M 切到源码后显示完整围栏，代码行恢复原有单色。切回编辑，在代码行首输入 7，出现 `7const known` 和未保存。一次 ⌘Z 回到原文和已保存。
- ⇧⌘P 选「折叠/展开当前代码块」，显示「JS · 1行」。点击「展开代码块」恢复中文注释与多色代码，仍为已保存。
- b.md 的 JavaScript 加制表符和标题、js 块都着色，夹在两者间的 javascriptX 块保持单色。h.md 密集运算行自动拆成三行显示，均为单色，前后行的中文跨行注释、变量和数字保留各自颜色。连续 ⌘W 回到 b.md 和 a.md，后台 a.md 的「权限确认中」在重新激活后消失，正文与保存基线一致。
- 故障副本通过递归差异核对仅移出后台 Worker 分包。普通启动打开 a.md，日志显示该资源空响应，代码保持单色。仍可在代码行首输入 7，一次 ⌘Z 恢复原文和已保存，⇧⌘M 可见原始信息串。
- 两个窗口均用 ⌘Q 退出，等待命令返回 0。三个实测样本和备用 u.md 的 SHA-256 均未变化。两次启动均有安装集成 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。本次未验安装、深色外观及自然输入法。

## 结论与接续

普通主窗有限范围代验通过，独立最终复核已核对版本、包体、测试日志、故障副本差异和夹具摘要。下一片 F-048g 按 S-16a 推进独立阅读窗的 JavaScript 静态高亮，先核对代码正文与安全文本节点映射、复制和查找。其他语言、嵌套、行号、重模块调度和配额仍开放。换行专项待定。未增加集中人工项，离线仍留最终人工确认。
