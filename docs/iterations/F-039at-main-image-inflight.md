# F-039at 无图片视图时的在途计量

> 状态：2027-01-01，alpha.422 已由 Agent 代验，独立代码与最终交付复核通过。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-039as](F-039as-main-image-read-budget.md)。主窗跨标签共用图片读取名额。关闭末篇或切到源码后，已经发出的请求可能还在等待回复。此时主窗实验的「采样缓存」应继续单列在途上限，不能把旧文档的图片重新计入保留量或展示量。

## 最小方案

实验入口向采样器提供工作区读取名额的实时读数。图片保留量、展示量和回收触发仍由当前编辑视图提供。在途只计一次，不进入缓存合计或解析可用额度，不改变读取、超时或缓存策略。

## 最小验收

- 延迟图片回复，核对有视图、切换为无图片插件、关闭末篇、请求成功或失败后的读数，验证旧视图无法影响下一篇。回归已有解析、图片和分栏实验。
- 正式包普通 WK 的主窗实验中打开本地图文档，采样后切源码、返回编辑、关闭末篇并重复采样。默认窗口回归打开图片和关闭。若实窗未捕获极短的未结算期，单独记录可控延迟的自动证据。

## 继承约束检查

- F-002 使用本地合成文档，保持网络连接，最终离线集中由用户确认。
- 中文与外观沿用中文实验面板与现有主题，不新增界面。
- 命令与键盘沿用现有采样按钮、模式命令和标签操作。
- 安全与日志只读数值，不保留旧视图、路径、正文或图片。

## 实现与自动验证

- 修改前用 alpha.421 包内 Bun 加载源码，在共享池中延迟 a.png 回复。视图注销后，采样器返回空，工作区仍显示一个正在读取的请求，在途上限为 22,369,624 字节。拒绝该请求后工作区归零。
- [主窗](../../apps/desktop/src/components/document-service-panel.tsx)向[解析实验](../../apps/desktop/src/client/parser-reuse-sample.ts)传入共享池在途上限的读取函数。[采样器](../../apps/desktop/src/client/editor-cache-snapshot.ts)优先使用当前有效视图的完整读数。无有效读数时仅按需查询在途上限，保留和展示均按零计算。沿用最大 8 MiB 图片的 Base64 字符数乘 2 的估算方式。请求超时后读数归零不能证明底层磁盘操作已结束。
- 新增[回归测试](../../apps/desktop/src/client/editor-cache-snapshot.test.ts)，覆盖四种实验模式、视图切换、关闭后迟到成功与失败、旧图费用隔离和解析额度不变。独立复核用 alpha.421 包内 Bun 加载本轮源码，80 项通过、1,416 次断言，另用四组探针核对新视图接续和最终归零。
- 首次格式检查有两处文件换行不符，按提示修正后客户端改动和版本文件 Prettier 检查通过。`bun run typecheck` 和 `bun run lint` 通过。源码和 alpha.422 包内 Bun 分别执行 `bun test apps/desktop/src/client/{editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 253 项通过、3,152 次断言、0 失败。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源配置、清单、解包版本均为 0.1.0-alpha.422，标识 `2jvrpfbzc3h8h`，压缩包 SHA-256 为 `50dfdc138a0e3a6064592521dcc7679a2f709fee0e26ee4369c817b4fb32f821`。保留分块体积、未读字段、重复链接库和 hdiutil 弃用警告。隔离目录中使用包内 Bun 执行 `bun test`，2,621 项通过、55 跳过、0 失败、50,452 次断言，用时 99.91 秒。

## 真实 WK 窗口代验

2027-01-01，Agent 两次从解包目录启动，分别使用隔离的 HOME、TMPDIR、应用数据目录和系统文件选择器，复用 F-039as 的合成夹具。

- 设 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace`，首次粘贴路径后选择器仍显示旧目录。改用路径框明确设置并核对选中的 one/first.md 后打开。编辑模式可读到两处图片控件，点击「采样缓存」，图片保留 58,776 字节、展示 115,200、树 832、索引 184，合计 174,992。
- ⇧⌘M 后可见两处 a.png 引用，重采样时图片两项为 0，合计 1,016。再次 ⇧⌘M，两处图片控件恢复，合计重新达到 174,992。点关闭标签按钮后，空主区连续两次采样全部费用归零。各次抽点在途上限均为 0，短暂的等待阶段由受控延迟测试验证，未在实窗捕获非零值。
- 默认窗口未显示采样按钮，打开 two/second.md，截图确认显示蓝图。⌘W 关闭后回到空主区。两次 ⌘Q 后启动等待命令均返回 0，四份夹具 SHA-256 均未变。启动日志保留安装集成 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。未验安装和输入法。

## 后续

本轮未修改普通窗口的资源策略。F-039au 接续 Q-22 中代码高亮这一类资源，核对多文档切换后的持有范围与可释放内容。跨资源总上限、淘汰策略与实际内存回收仍由 F-039 和 OBL-024 跟踪。无新增集中验收项。
