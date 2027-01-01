# F-039as 普通窗口跨标签限制图片读取

> 状态：2027-01-01，alpha.421 已由 Agent 代验，独立代码和最终交付复核通过。F-039 与 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-039ar](F-039ar-main-multi-tab-timing.md)。普通窗口切走后会暂停后台解析并释放结构索引和图片展示。旧视图销毁时已经发出的图片请求仍可能未返回。新标签原本另建图片池，连续切换可产生多个未结算请求。希望窗口只占一个编辑图片读取名额，跳过已经关闭的中间标签，最终显示当前文档自己的图片。

## 最小方案

沿用已有共享图片池，每个普通工作区创建一次，每次挂载单独登记文档来源。让上次读取完成或失败后再处理仍有需求的图片。保留当前活动文档的校验和单视图编辑行为，不启用分栏的可见文档保护或编辑预留。保持解析实验、分栏实验、独立阅读和后台文件权限边界。

## 最小验收

- 合成延迟和失败回执，验证切换、同名资源隔离、撤销过期需求、额度释放与重新读取。回归解析和编辑器状态。
- 正式包普通 WK 通过系统选择器打开两个引用同名不同图片的文件，往返切换，核对各自内容、草稿与撤销，重读和关闭后核对原文件。窗口只验证可见结果，精确请求数单列自动证据。

## 继承约束检查

- F-002 只用本地合成文档和图片，保持联网，最终离线由用户集中确认。
- 中文与外观沿用编辑器现有中文提示和主题，无新界面。
- 命令与键盘沿用文件树、标签、撤销与退出命令。
- 安全与日志按文档授权读取，迟到结果丢弃，不记录用户路径与正文。

## 配额核对与修复

- [文档控制器](../../apps/desktop/src/client/documents.ts)在默认切换时移除后台解析和结构索引，清空图片装饰。活动视图需要的树和索引受保护，解析实验的 1 MiB 软预算不能作为普通窗口的内存上限。
- [编辑图片池](../../apps/desktop/src/client/editing-image-pool.ts)限制图片结果、展示及预留合计为 24 MiB。传输单列，每个未结算读取按最大 8 MiB 文件的 Base64 字符串估算 22,369,624 字节上限。原来每次重挂独立建池。在修改前用 alpha.420 包内 Bun 加载源码，创建十个独立池，各请求一次 same.png 后立即销毁池，延迟回复时共有十个未结算的模拟传输。该数字不代表十个并行磁盘操作。[后台读取器](../../apps/desktop/src/bun/documents/local-images.ts)原有一个活动任务、最多八个排队任务的限制不变。
- [普通主窗](../../apps/desktop/src/components/document-service-panel.tsx)将同一个[共享池](../../apps/desktop/src/client/shared-editing-image-budget.ts)交给各次挂载。独立的文档作用域持有真实句柄和原引用，销毁时撤销排队需求，已发出的旧请求结算后释放名额。主区不保留输入期间的图片额度。分栏实验继续使用独立的可见文档登记和预留。
- [图片插件](../../apps/desktop/src/client/editing-images.ts)在排队轮到本篇后复核当前绑定、句柄、资源代际与会话身份。独立复核复现一次短暂忙碌导致旧装饰停留在失败状态。已改为核对失败时使本次登记失效，调度刷新重建。原探针复验旧请求释放，恢复后重新读取成功。真实的读取错误不会触发这条重试。
- 单个在途名额只约束普通工作区内尚未结算的编辑图片请求。[RPC](../../apps/desktop/src/lib/native-document-transport.ts)超时为 12 秒，慢请求可能延迟当前图片，超时也不能证明原生读取已取消。独立阅读、系统实际内存与跨资源总量另计。

## 自动验证与构建

- 首轮类型检查发现测试未处理空装饰，定向测试发现第二个场景沿用了上一场景的失败引用。补充空值检查和测试清理。首轮 lint 发现测试异步函数、类型和方法绑定问题，均已修正。独立复核的短暂忙碌场景加入回归，图片插件文件连续执行三遍，27 项通过、171 次断言。
- `bun run typecheck`、`bun run lint` 通过，改动的客户端模块、测试和版本文件 Prettier 检查通过。源码和新包内 Bun 分别执行 `bun test apps/desktop/src/client/{editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 251 项通过，3,120 次断言，0 失败。
- 独立代码复核定向 79 项通过，1,391 次断言。模拟 2,000 次切换，每篇两个等价路径，首个回执延迟，只有首尾两篇进入传输，峰值为 1。关闭后引用、路由、保留、展示及在途计量均归零。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源版本、清单和解包应用均为 0.1.0-alpha.421，构建标识 `1poohnaeo96a9`，压缩包 SHA-256 为 `b0ec79be41d77d8d69c33f0adfd23780bf4163b1622fc4eb792830f7f2db3f08`。仍有分块体积、未读字段、重复链接库和 hdiutil 弃用警告。
- 包内 Bun 首轮全量 2,618 通过、55 跳过、1 失败。[保存测试](../../apps/desktop/src/bun/documents/save.test.ts)第 78 行创建模式 0640 的夹具，第 242 行实际读到 0600。首轮给测试进程设置了 umask 077。用同包 Bun 分别按 077 与默认 022 新建文件，在保存前已分别为 0600 和 0640。保留隔离目录，沿用默认掩码复跑 `bun test apps/desktop/src/bun/documents/save.test.ts -t 'durable save keeps identities' --rerun-each 5`，5 次通过，65 次断言。未改保存逻辑、断言或系统设置。 同包新隔离目录执行 `bun test`，2,619 通过、55 跳过、0 失败，50,420 次断言，用时 97.33 秒。

## 真实 WK 窗口代验

2027-01-01，Agent 在隔离 HOME、TMPDIR 和应用数据目录中分别启动普通主窗和同包实验组，两次都从系统选择器加入合成目录。

- 普通窗口未显示采样控件。复用 [F-039d](F-039d-editing-image-pool.md) 的两篇同名图夹具。先打开 two/second.md，截图看到一张蓝图。再打开 one/first.md，截图看到两张橙图，均引用各自目录的 a.png。后者文末粘贴「切换草稿」，往返两轮，蓝图文档保持已保存，橙图文档保留两处图片控件、草稿和未保存状态。一次 ⌘Z 回到保存基线，重新读取后仍有两处橙图控件。依次关闭后先恢复蓝图，再回到空工作区。
- `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace` 回归 [F-039an](F-039an-main-image-parser-budget.md)。依次打开 draft.md、image.md，初始估算 61,448 字节，其中后台 42,000。⌘End 后看到青绿色图片控件和后文。后台树与索引归零，活动解析 19,448，图片保留 12,589,120，展示 12,558,336，合计 25,166,904 字节。受保护项仍超过 24 MiB 软预算 1,080 字节。关闭 image.md 后只剩 42,000，关闭末篇后全部为 0。
- 两次 ⌘Q 后启动等待命令均返回 0，七份文件 SHA-256 未变。启动日志含安装集成 FileNotFound、sandbox_extension_issue_file_to_process 与 IMKCFRunLoopWakeUpReliable 提示，未验证安装与输入法。窗口抽点只证明显示与逻辑计量，未测实际堆回收或并发峰值。

## 后续

F-039at 接续普通窗口在旧请求未结算、当前没有图片插件时的在途计量。现有实验面板按挂载视图采样，不能据空窗零读数推断旧传输已结束。F-039、OBL-024 的跨资源配额、淘汰和实际回收仍开放，无新增人工项目。
