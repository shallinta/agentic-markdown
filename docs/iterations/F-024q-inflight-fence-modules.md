# F-024q 视口变化时保留仍在解析的代码

> 状态：2027-01-02，alpha.446 已由 Agent 按授权代验通过，非用户亲验。F-024 仍开放。基线为 alpha.445（aff3287）。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024p](F-024p-reader-fence-paint-failures.md)。滚动或折叠使部分代码块进出视口时，保留其他语法模块中内容和来源均未变化的整组解析任务。已失效的结果不得显示到新位置。

## 基线与最小方案

用 alpha.445 包内 Bun 运行源码调度器，替身 Worker 只计数不回复。同一文档连续四轮，各轮第一块均为位置 0 的 JSON `11`，第二块为位置 1 至 4 的 JavaScript `21` 至 `24`。每轮等待导入微任务。最终取消前，两个模块各发送四次、终止三次。此为受控计数，未测量真实窗口耗时。

核对每个模块的文档版本、块位置、语言、文本和顺序。只有模块所需的完整任务相同，才将进行中的请求交给新批次，按新批次索引分发。避免持有旧视图回调，保留原超时与失败上限。取消和版本变化继续隔离。OBL-014 承接调度与失效，OBL-022 核对请求及释放，不增加跨文档缓存。

## 最小验收

- 同条件重跑，确认 JSON 不随 JavaScript 的变化重复解析。核对多模块回执乱序、成组位置变化、折叠移出、失效、超时、重试和关闭。
- 用普通 WK 窗口验证多语言代码的编辑和独立阅读，记录实际可见的颜色、折叠和查找。请求次数单列受控证据。

## 继承约束检查

- F-002 使用本地合成文件，保持网络，离线留集中验收。
- 中文与外观沿用现有主题和中文代码样本。
- 命令与键盘复用现有折叠、查找和关闭入口。
- 安全与日志保持现有任务预算，不执行代码、不新增正文日志。

## 实现与受控验证

- [调度器](../../apps/desktop/src/client/fence-batches.ts)只保留同一视图、同一文档版本、同一模块内尚需解析的完整有序任务，按位置、原文和方言匹配。每个模块沿用原请求和定时器，将回执交给最新批次，按新索引着色。故障拆分后的串行请求还要匹配剩余队列。整批仍受 4 块、每块 2,048 和总计 4,096 个 UTF-16 单位限制。
- [编辑器](../../apps/desktop/src/client/fence-language-lab.ts)仅在纯滚动时按文档、范围、方言暂留符合条件的任务，解除旧视图回调。等待原有 60 毫秒延迟调度时，每个匹配的模块最多暂存一份回执，重新切出正文核对后再投递。改文、折叠、重配、切模式、离开或销毁仍取消失效任务。阅读窗在折叠和滚动时直接更新批次。
- [调度测试](../../apps/desktop/src/client/fence-batches.test.ts)核对异序回复、文档、位置、方言、正文、顺序、已完成项、超预算、取消、暂停期间失败与分拆队列。[编辑测试](../../apps/desktop/src/client/fence-language-lab.test.ts)核对延迟前后收到结果和失效清理。[阅读测试](../../apps/desktop/src/client/reader-fences.test.ts)在折叠首块后核对两处 JSON 交付到新序号，旧脚本结果丢弃。
- 首次独立复核发现，暂停时漏掉了失败次数上限判断。JS 连续失败三次，旁边的 TS 始终可见，七次切换 JSON 可见性却让 TS 发送七次。统一暂停和实际发送时的资格判断后，TS 只发送一次且未被取消。独立复核通过，81 项、1,328 次断言，另有 5,376 组编辑、3,072 组阅读、120 组串行队列与暂停交错、25 组失效对照通过。

## 构建与自动测试

- 五个改动的客户端文件通过 Prettier 检查，`bun run typecheck`、`bun run lint` 通过。
- macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源配置、更新记录及解包版本均为 0.1.0-alpha.446，标识 `1tsluwzmj7mop`。zstd 包 SHA-256 为 `0bf35d9aeff9bf25b59f85414cb3ef0d209ac71989ba7b0a78080d5f2c17e847`。两份围栏解析 Worker 分块与 alpha.445 逐字节一致。保留 Browserslist、CSS 资源、较大分块、Rust 未使用字段、重复链接及 hdiutil 弃用提示。
- 源码和包内 Bun 分别执行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，各 28 文件、190 项、5,423 次断言通过。包内 Bun 隔离 HOME、应用数据和临时目录，umask 022，全量 `bun test` 共 352 文件、2,708 项通过、55 项跳过、0 失败，52,046 次断言，103.03 秒。
- 用 alpha.446 包内 Bun 运行当前源码，按上述四轮基线复跑。最终取消前，JSON 只发一次，未被终止，JavaScript 仍发四次、终止三次。另用不回复的替身 Worker 及实际 5 秒超时，四轮均在 2.8 秒时暂停并立即重新交接，2.5 秒后观察。累计发送与终止各为 1、2、3、3，未发布任何结果。

## 普通 WK 代验

- 隔离配置启动普通窗口，⌘O 打开 163 字节的合成文件 `fixture24q/overlap.md`。编辑模式下 first、target、number 和 JSON 键为蓝色，“保留”为绿色。向下滚到文末后，两处 JSON 和中间的 TypeScript 均有语法色，末段的 44 为橙红色。
- 在独立阅读窗口折叠 TypeScript，两处 JSON 及首段脚本仍着色。⌘F 查找 `target`，折叠时显示 1 / 1。点击下一个匹配后第三块展开，命中橙底，number、33 和两侧 JSON 均保持语法色。
- ⌘W 关闭阅读窗，主窗仍为已保存。⌘Q 正常退出，启动命令返回 0，夹具 SHA-256 不变。保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。窗口只核对可见行为，未测请求数量或帧耗时，未触发自然超时。网络保持连接，离线留集中验收。

## 后续

独立最终复核通过，已核对版本、包摘要、两份 Worker、测试与超时结果、夹具及主线实窗记录。F-024r 承接同一窗口多个视图共享语法模块时的并发与释放观察。跨模块优先级、整体配额继续由 OBL-014、OBL-022 跟踪。
