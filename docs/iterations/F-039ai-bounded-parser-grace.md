# F-039ai 活动树未就绪时有限暂留后台解析

> 状态：2027-01-01，alpha.413 隔离控制器代验、普通 WK 回归和独立最终复核通过。全量仅既有 FINAL-ISSUE-002 超时。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-039ah](F-039ah-main-parser-admission.md)。普通主窗口切换时，新活动篇有时只解析了开头。先在隔离的单视图控制器验证能否暂留刚离开的完整解析，等活动篇有机会完成解析后再按真实成本决定去留。

## 最小方案

仅隔离控制器显式开启。对符合原同步核算范围、唯一受保护且树尚未完整的活动篇，最多暂留刚离开的一个完整候选，成本不得超过实验预算的一半。沿用 200 ms 检查间隔，从切换起计时，后续交易不续期。到时用最新状态严格核算，仍未就绪、故障或不足额就释放。受保护操作期间禁止改变文档状态，解除保护后补查。切换、关闭及销毁撤销旧任务。实验参数不作为正式门槛，不同步强制全文解析。

## 最小验收

- 复用上轮两组文档，比较关闭和开启暂留时的首次切换、完成解析后的预算复核及回切复用。核对超额、未就绪、故障、连续切换、等待期间更新、保护与销毁。验证用户内容和撤销不因回收改变。
- 用同包 Bun 做隔离代验。普通 WK 只回归现有保留组与无开关启动，不将其作为暂留策略的实窗证据。

## 继承约束检查

- F-002 仅用本地合成文档，保持联网，最终离线留集中人工。
- 中文与外观不增加界面，回归既有中文窗口及采样按钮。
- 命令与键盘不增加命令，回归标签切换与正常退出。
- 安全与日志不保存正文、路径或文档标识，定时任务使用最新控制器状态，验后核对夹具摘要。

## 实现与自动验证

- 在[控制器](../../apps/desktop/src/client/documents.ts)显式开启 `parserGraceLab`、给出有效预算且未启用分栏输入限制时，才在活动文档变化时尝试暂留。[保留判断](../../apps/desktop/src/client/parser-retention-lab.ts)要求唯一保护项通过长度、语言、后台解析、安全源码及故障检查，仅完整性未通过。只核算刚离开的候选，其他后台解析释放。普通保留策略和分栏策略保持原样。
- 半预算只限制首次准入，等待期间内容和成本仍会变化。200 ms 为实验调度延时，受事件循环和保护状态影响。按期复查使用完整预算和最新的树、索引与会话。到期仍有保护则先保留原状态，解除后补查。新切换、关闭或销毁取消旧检查。控制器不为暂留创建或补全语法树。
- [定向测试](../../apps/desktop/src/client/parser-retention-lab.test.ts)覆盖两组对照、半预算恰好足额与少一字节、补全后超额、等待中编辑不续期、草稿与撤销、连续切换、输入保护、销毁和候选不合格。测试用 `ensureSyntaxTree` 和索引步骤模拟视图完成发布。独立代码复核通过，另验 14 种保护、切换、关闭、故障及销毁场景。
- 源码执行 `bun test apps/desktop/src/client/{tab-switch-timing,async-markdown,heading-structure,editor-cache-snapshot,shared-editing-image-budget,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,real-document-region-lab}.test.ts apps/desktop/src/components/standalone-removal-recovery.test.ts`，242 项通过，7,225 次断言。`bun run typecheck`、`bun run lint` 和保留模块、测试及版本文件的 Prettier 检查通过。

- macOS arm64，Rust 1.90.0，目标 `aarch64-apple-darwin`。执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源码、解包应用和更新清单均为 0.1.0-alpha.413，应用和清单标识 `w2mvv1obxbkj`。tar.zst 的 SHA-256 为 `d0f6333473777775aedc2f0e0aea82b8d7b1ce56a8cb75a33c7cd0d53161d732`。保留分块大小、未用字段、重复链接库和 hdiutil 等警告。同包 Bun 运行相同定向测试，242 项通过，7,225 次断言。

- 包内全量 `bun test` 2,594 通过、55 跳过、1 失败。FINAL-ISSUE-002 的 50,000 空格用例 18,945.84 ms 超出 5 秒。原时限下单跑 callout-query 96 项通过，该项 2,457.94 ms。与 tab-switch-timing、parser-retention-lab、parser-reuse-sample、editor-cache-snapshot 组合复跑 136 项通过，该项 2,457.85 ms。全量失败保留。

## 隔离控制器代验

2027-01-01，Agent 用 alpha.413 包内 Bun 加载本轮源码，对照 F-039ag 原四份合成文件。逐篇确认与测试模板相同，模拟选择回执，先打开 green 并发布完整树和索引，再打开 blue，记录初始覆盖，显式补全并发布，等待 310 ms 后切回 green。预算 1 MiB，检查切回前后树和索引的对象身份。

- 300 标题组，blue 激活时覆盖 3,002/8,483。关闭暂留时未核算 green，回切树和索引都未命中。开启暂留时 green 覆盖 8,783/8,783，暂留 259,696 字节。延后检查时 blue 覆盖 8,483/8,483，两篇各 259,696 字节，green 保留。切回命中原树和原索引。
- 48 标题组，blue 首次激活时已覆盖 1,277/1,277。两种设置都直接保留 green，随后核算两篇各 42,000 字节，回切均命中原树和索引。
- 这些仅是隔离控制器的逻辑成本和身份核对，不能证明真实视图会在等待期间完成解析，也不表示切换速度或进程内存已改善。

## 普通 WK 窗口回归与接续

同包两组普通窗口分别隔离用户目录、临时目录和应用数据，均用原生选择器加入 300 标题夹具目录，双击 green.md、blue.md，再点击标签往返一次。默认启动无采样入口，已保存状态一致。原有 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=retain` 组显示 3,006/8,783 和 3,002/8,483，保护树未就绪，后台核算 0/1，保留 0，树和索引均 0/2。采样时后台为 0，活动树与索引合计 259,696 字节。符合本轮未启用暂留的预期。两组均有安装初始化 FileNotFound 日志，均正常进入窗口、写出各自的检查点并以 ⌘Q 退出，启动器返回 0。四份夹具摘要均未变。

下一片 F-039aj 用普通窗口单独的显式实验开关对照原保留组，复跑相同夹具的实际复用与切换耗时，确认超额和退出行为。默认策略不变。无新增人工验收项，正式配额、实际堆回收及最终离线仍开放。
