# F-039an 普通窗口按图片占用回收后台解析

> 状态：2027-01-01，alpha.419 已由 Agent 代验，独立最终复核通过。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

按连续迭代授权接续 [F-039am](F-039am-main-image-accounting.md)。上一轮普通窗口实验中，图片出现后合计估算超过 24 MiB，仍保留了 42,000 字节后台解析。现在验证图片占用增长时主动释放超额后台树和索引，保留当前视图、各篇正文、选区、撤销及版本。

## 最小方案

仅主窗 retain 和 grace 实验接入图片增长通知。沿用 [分栏实验](F-039al-shared-image-parser-budget.md) 的软预算和解析上限，按当前挂载视图图片保留、展示估算扣减，不计在途上限。只在有后台解析时检查，保护期间延后复查。图片离开后不主动重建。默认窗口、基线和分栏行为保持原样。

## 最小验收

- 验证活动文档优先、最近使用顺序、旧池失效、输入保护、草稿撤销，以及图片释放后不主动重建。
- 同包普通 WK 的 grace 实验中修改 draft.md，打开 image.md 并滚到大图，检查后台计量。切回草稿撤销，再核对重新加载和默认窗口。

## 继承约束检查

- F-002 保持联网，只使用本地合成夹具，最终离线集中人工确认。
- 中文与外观沿用现有中文实验面板。
- 命令与键盘使用已有切换、重读、撤销和关闭入口。
- 安全与日志只传递增长通知和数值，不增加图片读取权限或路径日志。

## 实现与自动验证

- [普通主窗实验](../../apps/desktop/src/client/parser-reuse-sample.ts)把[当前视图计量](../../apps/desktop/src/client/editor-cache-snapshot.ts)交给[文档控制器](../../apps/desktop/src/client/documents.ts)。[编辑器](../../apps/desktop/src/components/memory-editor.tsx)登记本次挂载的增长回调，[图片插件](../../apps/desktop/src/client/editing-images.ts)每次创建独立池时接入，销毁池会清除监听。旧挂载不能干扰新视图。未改变编辑权限和分栏共享池。
- [初次测试](../../apps/desktop/src/client/parser-retention-lab.test.ts)将标题标记换成引用，解析估算从 1,240 变成 1,464 字节，原定两篇额度放不下最近的草稿。改为替换标题里的一个字，并显式检查两篇成本恰好等于剩余额度。
- 首次独立复核发现，活动树不完整时图片增长会取消暂留，即使尚余 900,000 字节也可能误释放。沿用 [F-039ai](F-039ai-bounded-parser-grace.md) 的首次准入规则，改为等待活动树发布或原有 800 ms 到期，期间图片变化不重置计时。新增剩余额度充足、额度耗尽、保护中图片先加载再释放三个分支，核对发布后才按最新成本取舍。
- 源码执行 `bun test apps/desktop/src/client/{editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts`，修复前 241 项通过，修复后 242 项通过、2,992 次断言。定向测试用模拟图片元数据驱动真实池和文档控制器，覆盖两种保留模式下的精确剩余额度、池替换、保护、撤销、旧挂载失效和取消订阅。
- 独立复核重跑 66 项、937 次断言，另验连续三次增长不延长暂留。修改的六份客户端模块及测试通过 Prettier，版本文件、全仓 `bun run typecheck` 和 `bun run lint` 通过。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源码、解包应用和清单均为 0.1.0-alpha.419，标识 `2t1a6cjlbboqe`，压缩包 SHA-256 为 `611ab51aac134f80fabc6e399e8e9aac822118cc1bdff7547b1aa0bad8a1bff8`。保留原有分块、未读字段、重复链接库等警告。
- 包内 Bun 使用隔离目录执行同一定向集，242 项、2,992 次断言通过。包内全量 `bun test` 共 346 个文件，2,612 通过、55 跳过、0 失败，50,306 次断言。FINAL-ISSUE-009、010 本轮未触发，保持登记。

## 真实 WK 窗口代验

2027-01-01，Agent 使用同包、两套独立 HOME、TMPDIR 和 AGENTIC_MARKDOWN_HOME。两次均从系统选择器加入 [F-039al](F-039al-shared-image-parser-budget.md) 的 fixture39al。下表为开启 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace` 后手动点击「采样缓存」取得的估算字节，预留和在途上限在各抽点为 0。

| 操作 | 活动解析 | 图片保留 | 图片展示 | 后台独占 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: |
| draft.md 文末粘贴「临时改动」，双击 image.md | 19,448 | 0 | 0 | 42,000 | 61,448 |
| ⌘End，青绿色图片和「图片后文」可见 | 19,448 | 12,589,120 | 12,558,336 | 0 | 25,166,904 |
| ⌘Home，图片离开 | 19,448 | 0 | 0 | 0 | 19,448 |
| 切回 draft.md，一次撤销 | 42,000 | 0 | 0 | 19,448 | 61,448 |
| 切回 image.md，重新读取 | 19,448 | 0 | 0 | 42,000 | 61,448 |
| 重新聚焦并 ⌘End | 19,448 | 12,589,120 | 12,558,336 | 0 | 25,166,904 |
| 关闭 image.md | 42,000 | 0 | 0 | 0 | 42,000 |
| 再关闭 draft.md | 0 | 0 | 0 | 0 | 0 |

图片出现时后台树 38,432 字节和索引 3,568 字节均降为 0，保留活动解析及图片，允许超过软预算 1,080 字节。切回草稿仍在第 48 节，临时改动和未保存标志都在，树及索引复用各 0/1。一次 ⌘Z 恢复已保存基线。再次显示大图后同样释放后台解析。

关闭实验开关时无采样按钮。双击两篇文档，滚到图像、切回第一篇再返回，仍见图像节点和后文，显示已保存。两个窗口均由 ⌘Q 退出，启动器返回 0，三份夹具 SHA-256 未变。两次启动有安装初始化 FileNotFound 提示，实验组另有 IMKCFRunLoopWakeUpReliable 日志。

## 结论和后续

本轮验证主窗实验的逻辑回收，未测实际堆回落或改变默认策略。F-039ao 接续多标签反复切换时的缓存淘汰次序与回落观察，区分逻辑占用和可归属的进程内存。F-039 和 OBL-024 保持开放。无新增用户验收或决策，最终离线仍留集中人工。
