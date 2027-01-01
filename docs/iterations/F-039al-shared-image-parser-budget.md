# F-039al 图片与后台解析共用缓存预算

> 状态：2027-01-01，alpha.417 分栏实验与普通 WK 窗口代验、独立最终复核通过。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-039ak](F-039ak-parser-publication-check.md) 验证了解析结果的复用，[F-039w](F-039w-reclaimable-editor-caches.md) 已能一起观察图片和解析结果。本轮验证分栏中图片加载完毕后，即使不再输入或切换标签，也能按剩余额度释放后台树和索引。不改变普通窗口策略。

## 最小方案

只在分栏实验开启解析复用时，沿用图片池 24 MiB 作为合计软预算，解析另受 1 MiB 上限约束。按实际保留图片与展示估算扣减，传输上限和编辑预留单列。先保护活动和可见文档，再按最近使用顺序保留能放下的后台解析。图片增长时合并通知，按最新状态核算。超出额度也不撤可见资源，释放图片后不主动重建。预算是实验参数，逻辑字节不代表系统内存。正式配额、实际堆回收和其他消费者仍由 OBL-024 跟踪。

## 最小验收

- 控制器与共享图片池验证额度边界、迟到加载、重复展示、保护期间延后及释放后不提前重建。
- 打包分栏 WK 先保留后台解析，再显示接近预算的本地图片。核对后台变化、活动正文与图片、切回后的草稿和撤销、正常退出。普通窗口回归图片与标签切换。

## 继承约束检查

- F-002 保持联网，只使用合成本地文件，离线项留最终人工。
- 中文与外观沿用分栏实验采样及原有图片部件，实窗核对。
- 命令与键盘沿用现有操作，核对撤销和退出。
- 安全与日志不改变本地图片授权，不在新统计中保留路径、图片或正文。对照夹具摘要。

## 实现与自动验证

- [编辑图片池](../../apps/desktop/src/client/editing-image-pool.ts)在展示占用增加时合并同一轮通知。每次首次接纳必带一个展示，复用同一图片的额外展示也触发通知。[共享池](../../apps/desktop/src/client/shared-editing-image-budget.ts)只提供剩余额度和订阅。[文档控制器](../../apps/desktop/src/client/documents.ts)仅在分栏实验有后台保留项时订阅，解除保护时复查，无保留或销毁即退订。[分栏入口](../../apps/desktop/src/components/real-document-region-lab.tsx)复用原三个开关。普通窗口没有传入这个选项。
- 源码与包内 Bun 运行 `bun test apps/desktop/src/client/{editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,real-document-region-lab}.test.ts`，各 231 项通过、2,875 次断言。新增覆盖剩余额度刚好够两篇时保留最近一篇后台解析、可见文档优先、输入保护、延迟释放后撤销、同图多处显示和取消订阅。独立复核用 alpha.416 包内 Bun 加载本轮源码，57 项通过、1,136 次断言，另验延迟回复、释放、保护、销毁及普通窗口隔离等 10 种时序。
- 首次格式检查发现测试辅助调用需换行，首轮 Lint 发现类型导入顺序和方法解绑问题。已调整顺序和调用格式，订阅入口改用箭头函数。两个图片池文件、两份修改的测试及版本文件的 Prettier 检查、全仓 `bun run typecheck` 和 `bun run lint` 均通过。
- macOS arm64，Rust 1.90.0，目标 aarch64-apple-darwin。执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源码、解包应用和更新清单均为 0.1.0-alpha.417，构建标识 `3vpun8evnyvtb`，压缩包 SHA-256 为 `dbb4f623ab96bf760d357a759a060108384c8c4da1a9f2619faa302c1049a05b`。保留分块、未读字段和重复链接库等警告。

## 实际 WK 窗口代验

2027-01-01，使用独立 HOME、TMPDIR 和 AGENTIC_MARKDOWN_HOME。原生选择器加入 fixture39al，含 draft.md（[F-039ag](F-039ag-main-tab-switch-timing.md) 的绿色 48 标题短样本）、image.md（标题及 68 段后引用 teal.png，末尾「图片后文」）与 2,048 × 1,533 纯青绿色 RGB PNG（11,544 字节）。两次启动均有安装初始化 FileNotFound 提示，均进入对应窗口，⌘Q 后启动器返回 0，两次退出均核对三个文件的 SHA-256 未变。

打包分栏实验将 `AGENTIC_MARKDOWN_PERF_LAB`、`AGENTIC_MARKDOWN_REGION_DOCUMENT_LAB`、`AGENTIC_MARKDOWN_PERF_PARSER_WORK` 设为 1。在 draft.md 文末粘贴「临时改动」，打开 image.md 后点击「采样缓存」。下列数字均为估算字节，图片列含结果和展示，预留与在途读数均为 0。

| 操作 | 可见树 | 可见索引 | 图片 | 后台独占 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: |
| image.md 顶部 | 19,264 | 184 | 0 | 42,000 | 61,448 |
| ⌘End，实际看到青绿色图片 | 19,264 | 184 | 25,147,456 | 0 | 25,166,904 |
| ⌘Home，图片离开视口 | 19,264 | 184 | 0 | 0 | 19,448 |
| 切回草稿并一次撤销 | 38,432 | 3,568 | 0 | 19,448 | 61,448 |
| 将 draft.md 移入副区，再在主区显示图片 | 57,696 | 3,752 | 25,147,456 | 0 | 25,208,904 |

首次显示大图时，图片保留 12,589,120、展示 12,558,336，可用额度只剩 18,368。活动解析受保护，超过软预算 1,080 字节。移开图片后未重建后台结果。切回草稿时树与索引各命中 0/1，文末位置和临时改动仍在。⌘Z 一次回到已保存状态。副区可见对照中同一篇的 42,000 字节完整保留，仍可读到第 48 节。

同包普通窗口未启用实验，无采样入口。打开 image.md 到达文末，切到 draft.md 再切回，读到第 68 段、青绿色图片及后文，基线仍为已保存。

## 包内全量与复跑

- 首次 `bun test` 为 2,606 通过、55 跳过、1 失败。为隔离测试设置的进程 umask 077 使 [保存测试](../../apps/desktop/src/bun/documents/save.test.ts) 请求的 0640 夹具实际创建为 0600。用相同创建参数在私有目录独立复现。用 077 和默认 022 分别执行该文件 `-t 'durable save keeps'`，前者原断言失败，后者通过。未改系统设置或保存逻辑。
- 默认 022 第二次全量 2,606 通过、55 跳过、1 失败。保存通过，混合搜索的模拟选择器首份文档未取得快照。相同环境执行 `bun test apps/desktop/src/bun/workspace/search-snapshot.test.ts -t 'isolated workspace index mixed checks'` 连续四次通过。原因未定，另记 FINAL-ISSUE-009。
- 换用三个新的私有目录，以默认 022 复跑同一包全量。346 个文件，2,607 项通过、55 跳过、0 失败，50,223 次断言。保存与混合搜索均通过，保留前两轮失败记录。

## 结论和后续

合成图片回执验证了精确边界，实际分栏窗口观察到图片进入视口后释放后台树和索引，同时保留可见文档、草稿和撤销。未测实际堆回收。F-039am 先核对普通主窗口独立图片池的挂载和释放归属，再评估合计预算接入。无新增用户验收项，最终离线仍留集中人工。
