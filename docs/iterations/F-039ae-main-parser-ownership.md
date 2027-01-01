# F-039ae 普通主窗口输入规则下的解析结果归属

> 状态：2027-01-01，alpha.409 隔离控制器验证、普通窗口代验和独立最终复核通过。全量仅既有 FINAL-ISSUE-002 超时。F-039 与 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-039ad](F-039ad-parser-accounting-cost.md)。普通主窗口控制器允许对后台文档的当前状态发起编辑，分栏实验只允许编辑活动文档。验证保留后台解析时旧视图不能改正文、合法后台编辑仍能撤销、索引和延迟回复不会串到另一篇或另一轮编辑。

## 最小方案

将隔离控制器的显式解析预算与仅限活动文档输入的选项解耦。普通窗口继续不传预算。复用现有编辑状态身份检查、树与正文归属检查、切换时失效和延后回收。使用同一文档的前后状态、同文异标签、重读以及延迟的解析线程回执做对照。

## 最小验收

比较无预算、普通输入规则下显式给预算、分栏输入规则下给预算三种路径。核对树和结构索引复用、错误归属拒绝、后台修改、超额回收和撤销。验证旧解析线程的回复在切走和切回后无效，当前回复可正常解析。另用同包普通 WK 窗口回归草稿和切换。

## 继承约束检查

- F-002 只用本地合成文档，保持联网，离线留最终人工。
- 中文与外观沿用现有窗口，核对中文标记和未保存提示。
- 命令与键盘沿用标签切换、撤销和退出。
- 安全与日志不增加正文或路径输出，核对夹具摘要。

## 实现与隔离验收

- [文档控制器](../../apps/desktop/src/client/documents.ts)仅根据显式有效的 `parserRetentionLabBytes` 启用实验。未传、非正整数或超过 1 MiB 仍走原路径。`activeDocumentInputOnly` 继续独立控制后台正文写入和分栏视图登记。[普通窗口](../../apps/desktop/src/components/document-service-panel.tsx)依旧未传预算。
- [新增三项测试](../../apps/desktop/src/client/parser-retention-lab.test.ts)。两篇内容相同的文档切换后，旧视图提交的正文和索引交易均失败。以当前状态重建交易时，只有正文对象和树都匹配的索引才会生效。重新读取同一文件后，旧索引不能复用。
- 无预算与有预算的普通输入规则均允许对后台最新状态写入草稿，活动篇的状态对象和修订号不变。切回可单独撤销。分栏规则拒绝相同写入。后台文档增长到同步计量范围以外时，静置后释放解析，正文、修订号和撤销保留。
- 实验用真实 Markdown Worker 解析含 12,000 字符长行的文档，由测试控制回调交付时机。先让短文切走再切回并复用原会话，加入长行后切走并销毁视图对应的解析任务。在另一篇活动时、切回且新任务已发出后分别投递旧回复，旧会话完成计数仍为零。新回复被采纳一次，语法树与返回对象一致。此处通过会话接口模拟挂载和销毁。
- 独立代码评审用 alpha.408 包内 Bun 加载本轮源码，42 项、5,156 次断言通过，另验 8 种后台编辑组合，包括只读权限、后台长文重新挂载后才发起解析和撤销。

## 构建与自动测试

- macOS arm64 使用 Rust 1.90.0，目标 `aarch64-apple-darwin`，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源码、解包应用和更新清单均为 0.1.0-alpha.409。包与清单标识 `333ytnkp4r66h`，tar.zst 的 SHA-256 为 `9240f696629850824c5696ba63adc6fe67de179884724f07991465038da3c74f`。保留分块大小、Rust 未用字段、重复链接库和 hdiutil 警告。
- `bun run typecheck`、`bun run lint`、测试文件和版本文件的 Prettier 检查通过。源码与包内分别执行 `bun test apps/desktop/src/client/{async-markdown,heading-structure,editor-cache-snapshot,shared-editing-image-budget,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,real-document-region-lab}.test.ts`，各 225 项通过、6,985 次断言。
- 包内 `bun test` 全量 2,579 通过、55 跳过、1 失败。既有 FINAL-ISSUE-002 的 50,000 空格用例耗时 18,492.15 ms，超过 5 秒。原时限下单跑 callout-query.test.ts 96 项通过，该项 2,478.45 ms。与 parser-retention-lab.test.ts 组合复跑 113 项通过，该项 2,462.66 ms。继续登记。

## 普通 WK 窗口回归

alpha.409 用独立用户目录、临时目录和应用数据启动，不开实验选项。启动日志仍有安装初始化 FileNotFound 提示。原生目录选择器首次仍选中上一轮目录，核对后重新填入并确认 fixture39ae，再授权。

1. 双击 green.md，中文标题和绿色图可见。在文末粘贴「甲标记」，标签显示未保存。双击 blue.md，正文为第二篇，green 仍为未保存。文末粘贴「乙标记」后两篇均为未保存。
2. 切回 green，图片和甲标记可见，未混入乙标记。⌘Z 后 green 恢复已保存，blue 仍为未保存。切回 blue，乙标记仍在，⌘Z 后两篇均回到保存基线。
3. ⌘Q 正常退出，启动器返回 0，两个 Markdown 文件及 green.png 的 SHA-256 均未改变。此项只验证普通窗口回归。新策略的归属证据来自隔离控制器。

本轮无新增人工验收项。下一片 F-039af 在显式实验开关下验证普通主窗口实际重挂、复用、压力释放和撤销。正式默认启用、统一配额与实际堆回收继续跟踪。
