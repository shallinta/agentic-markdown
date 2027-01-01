# F-024b 可见 JavaScript 围栏的有界解析

> 状态：2027-01-01，alpha.426 已由 Agent 代验，独立代码与最终交付复核通过。F-024 与 F-048 仍开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-024a](F-024a-fence-language-loading.md)。在主窗解析实验内，用实际可见围栏正文验证本地 JavaScript 解析。快速滚动、切换模式、折叠、修改与关闭后，采样不能显示旧块的结果。不向编辑器写入，不执行代码，不改变普通窗口。

## 最小方案

按 S-16a 用 CodeMirror 的 LanguageDescription 加载本地语法。仅选顶层、无缩进、已闭合且正文连续的 JavaScript 围栏，其他结构维持上轮模块加载能力。限定每轮块数、单块及总输入长度，变化后取消排队的旧任务，静止后再解析。单块异常不影响其他块。只保留当前结果的汇总数字。OBL-014 承接活动视图的合并与过期隔离，OBL-022 承接解析输入预算和观察。多模块调度、完整缓存配额和淘汰仍开放。

## 最小验收

- 自动验证选块、超限跳过、失效、解析异常和未完成导入时的更新。
- 同包 WK 在实验窗口用合成文件核对视口内外、跨文档、模式与关闭后的读数。默认窗口核对正常打开、源码原文和退出。

## 继承约束检查

- F-002 只用本地模块及自建文档，保持联网，离线留最终人工。
- 中文与外观沿用中文采样区和现有主题。普通窗口不显示实验结果。
- 命令与键盘沿用采样按钮和现有滚动、模式、关闭快捷键。
- 安全与日志不执行文中代码，不记录正文、路径或解析错误明细。

## 实现和边界

- [主窗解析实验](../../apps/desktop/src/client/fence-language-lab.ts)通过 LanguageDescription 动态加载固定版本的 JavaScript 语法。编辑视图只扫描已有 Markdown 树。模块就绪且当前需求稳定 60 毫秒后，重新检查可见范围、折叠、完整性及原始语言名。按顺序最多取 4 块，每块不超过 2,048 个 UTF-16 码元，合计最多 4,096 码元。超限整块跳过，可以继续选较小的后续块。同一块跨多个可见范围只解析一次。缓冲区由 CodeMirror 决定。
- 上限是本次实验的输入保护。只处理无缩进的顶层已闭合连续块，用编辑器的换行归一坐标。解析异常局限在一块。遇到 JavaScript 语法错误时，Lezer 仍可能返回容错树，失败数只统计抛出异常的块。[采样区](../../apps/desktop/src/components/editor-cache-probe.tsx)展示解析成功的块数、码元数、可着色区间数及失败块数。区间来自 classHighlighter，不创建装饰，不保留树或正文副本。
- 活动视图按需登记。正文、语法树、可见范围、配置或折叠变化时取消旧定时器、清空旧统计并更新代次。导入完成只通知仍有需求的视图，已排队的回调在执行前和发布前核对代次。已经开始的单次同步解析不可中断。
- 最初的预算样本超过编辑器首轮解析范围，检查时尚无后半部分的语法节点。仅在[测试](../../apps/desktop/src/client/fence-language-lab.test.ts)中先等待完整树发布。alpha.425 构建成功，独立复核发现文首 BOM 被当作缩进，单空行的分隔换行也被误计。修正后只对文首一个 BOM 放行，正文终点与闭合标记所在行前的分隔换行对齐。独立复核以 alpha.424 包内 Bun 加载修正后的源码，32 项、683 次断言通过，360 组正文及 216 组折叠对照无偏差。alpha.425 未用于交付。

## 性能观察

本机 Bun 在模块加载完成后，连续 6 轮用同一解析器逐轮解析两块相同内容并调用 highlightTree。每块把样本重复至不超过 2,048 个码元。普通声明 `const i = 42;` 加换行共 4,088 码元，用时 1.61～7.93 毫秒。连续 `1+` 共 4,096 码元，用时 2.81～6.14 毫秒。连续 `<` 共 4,096 码元，用时 25.79～46.85 毫秒。样本顺序固定，含首次运行，未测 WK 帧耗时。限定输入量仍可能长时间占用主线程。下一片 F-024c 在实验内验证将代码块解析移出主线程，保留这些样本，并核对取消与返回结果的归属。

## 自动验证与打包

- 相关文件 Prettier、`bun run typecheck`、`bun run lint` 均通过。源码及 alpha.426 包内 Bun 分别执行 `bun test apps/desktop/src/client/{fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 289 项通过，3,855 次断言。包内隔离执行 `bun test`，2,632 项通过、55 跳过、0 失败，50,530 次断言，用时 100.51 秒。取消后回调晚到、加载途中销毁、局部抛错、折叠及长度边界均有定向证据。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。首包 alpha.425 标识 `2lnfktxq53hbk`。修正后源配置、更新清单与解包版本均为 0.1.0-alpha.426，标识 `xu31gxy7xz92`，压缩包 SHA-256 为 `dc67f33266375ed8f1744a52f9138eeae3b98a9ec1c95daf125811cc7c166f52`。保留浏览器数据库、资源路径、分块体积、未读字段、重复链接库及 hdiutil 弃用告警。沿用 F-024a 的静态依赖图检查，解包资源与 dist 的语法表一致，`index-BKerlWyD.js` 为 104,287 字节，六个静态依赖文件没有提前引入，仅 `index-DHuyW68n.js` 有一个动态导入。

## 真实 WK 代验

2027-01-01，Agent 使用 alpha.426 同包双隔离目录。首次复用旧工具绑定提示 alpha.424 未激活，重新按 alpha.426 的完整包路径绑定后继续。实验窗口设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace`，原生选择器加入 fixture24b。a.md 首屏为 other，150 段之后为 js。b.md 有反引号 JavaScript 和波浪线 js。c.md 带 BOM，五个 js 块依次为 1、2、3、4、55。以下每行均重新点击「采样缓存」，失败块数始终为零。

| 动作 | 加载/复用 | 需求视图 | 解析块 | 码元 | 着色区间 |
| --- | --- | --- | --- | --- | --- |
| 双击 a.md，停在首屏 | 0/0 | 0 | 0 | 0 | 0 |
| ⌘↓ 文末 | 1/0 | 1 | 1 | 17 | 4 |
| ⌘↑ 回首屏 | 1/0 | 0 | 0 | 0 | 0 |
| 双击 b.md | 1/1 | 1 | 2 | 18 | 5 |
| ⇧⌘M 切源码 | 1/1 | 0 | 0 | 0 | 0 |
| 双击 c.md，五块取前四块 | 1/2 | 1 | 4 | 4 | 4 |
| 第一块改为 1+2，未保存 | 1/2 | 1 | 4 | 6 | 6 |
| ⌘Z 撤销，已保存 | 1/2 | 1 | 4 | 4 | 4 |
| ⌘W 关闭 c.md，回到 b.md 源码 | 1/2 | 0 | 0 | 0 | 0 |
| 再关闭 b.md 和 a.md，空窗 | 1/2 | 0 | 0 | 0 | 0 |

普通窗口未显示采样按钮。原生选择器单独打开 b.md，编辑模式可见语言与两段正文，切源码显示两种原始围栏和语言名，均为已保存。关闭标签回到欢迎页。两次 ⌘Q 均正常退出，启动等待命令返回 0，三个样本的 SHA-256 均不变。启动日志仍有安装集成 FileNotFound、sandbox_extension_issue_file_to_process，实验窗另有 IMKCFRunLoopWakeUpReliable 提示，未验证安装或输入法。没有新增集中验收。正式着色、阅读消费者、其他语言、换行专项和最终离线仍开放。
