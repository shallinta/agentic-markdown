# F-024u 编辑视图重新聚焦后补齐代码高亮

> 状态：2027-01-02，alpha.448 已由 Agent 按授权代验通过，非用户亲验。基线为 alpha.447（78b34d3）。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-024t](F-024t-fence-batch-admission.md) 已区分队列让位和解析失败。这一片验证切回文档时，即使没有滚动或编辑，也能补齐先前因排队让位而缺失的代码颜色。已有颜色保持，正在解析的其他语法不重发。

## 最小方案

编辑扩展仅在显式指定共享容量时启用。焦点决定等待顺序，失焦只撤销本视图的优先权。当前批次按语法保留可重试的任务，聚焦后延迟投递，避免在编辑器更新中重入。切换文档、模式或销毁后，旧任务失效。普通窗口默认路径及阅读窗不变。

## 最小验收

- 同一扩展挂载多个编辑视图，压满等待队列后只改变焦点，核对实际发出的请求和返回的颜色。检查失焦、切模式、组合输入、销毁和解析失败。
- 源码和包内 Bun 跑定向测试。普通 WK 回归多语法高亮、切换焦点及退出，单独记录窗口证据。

## 继承约束检查

- F-002 只用本地合成文档，保持联网，离线留集中验收。
- 中文与外观沿用现有颜色，观察中文和脚本。
- 命令与键盘沿用焦点和查找操作，无新命令。
- 安全与日志不新增正文记录，不把合成测试当成自然输入法或多视图窗口实测。

## 实现和复核

- [编辑扩展](../../apps/desktop/src/client/fence-language-lab.ts)仅在设置共享容量时读取 CodeMirror 的初始焦点和后续焦点事件。切回已在排队的视图会调整顺序，无需再次发送。切回被挤出队列的视图会等 60 毫秒再补发，失焦、模式变化或关闭时撤销。遇组合输入先等待结束。
- [批次调度](../../apps/desktop/src/client/fence-batches.ts)按模块保留当前批次被推迟的组及其拆分余项。重置时清除，沿用已有可见批次上限。补发不重试同批真实失败的相邻模块，也不打断其他语法在途的回复。
- [插件测试](../../apps/desktop/src/client/fence-language-lab.test.ts)挂载三个编辑视图，控制任务和响应顺序。分别让 JSON 在切回前后返回，最终均为两个着色标记，JSON 只发一次。另验初始焦点、迟到失焦、组合输入结束、源码切换和销毁。未使用真实输入法。
- 首轮独立复核发现两种语法都需补发时，同步返回的第一项会提前报告等待为空。已改为先登记整批再派发。若中途失焦，未发项留到下次聚焦，若已换批则停止。[队列测试](../../apps/desktop/src/client/fence-queue.test.ts)覆盖递归重试、同步回复、失焦、取消以及拆分余项与失败邻项并存。

## 构建与验证

- 首轮类型检查发现新增断言使用了项目目标未提供的数组 `at`，已改用索引。 新增测试的 Lint 检查提示方法脱离对象调用，已改用箭头函数。四个修改的客户端文件通过 Prettier 检查，`bun run typecheck` 和 `bun run lint` 通过。独立复验 96 项通过，另核对 2,500 组调度和 3,000 组编辑视图交错。
- macOS arm64，Rust 1.90.0，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源配置、更新记录及解包版本都是 0.1.0-alpha.448，标识 `1tww9znaj0zvt`，归档 SHA-256 为 `f7549c6d00a8bf4791bc337b96a4564dc060e130a4dbf1e42887e717a459cbfd`。两份语法 Worker 与 alpha.447 逐字节相同。保留 Browserslist、分块、Rust 字段未使用、重复链接与 hdiutil 弃用提示。
- 源码 Bun 1.3.14 及包内 Bun 1.4.0 运行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-queue,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，各 29 个文件、205 项、5,550 次断言通过。
- 包内 Bun 隔离 HOME、临时目录和应用数据，umask 022，执行全量 `bun test`。353 个文件，2,723 项通过、55 项跳过、0 失败，52,174 次断言，耗时 101.34 秒。

## 普通窗口回归

- 隔离启动 alpha.448，⌘O 打开 F-024r 合成样本 second.md。初次看到 JSON 中文键、乙和 33 分色，TypeScript 的 const、banana、number 和 44 分色。编辑模式按 ⌘F 后焦点仍在正文。展开侧栏「搜索正文」，确认焦点落在「字面量查询」，再点回 Markdown 编辑区，焦点回到正文。围栏标记随光标显露，两块颜色仍在，状态仍为已保存。
- 关闭末篇后显示文件工作区，保存按钮不可用。⌘Q 正常退出，返回 0。两份样本 SHA-256 未变。启动保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。
- 普通窗口仍使用默认调度。实窗只验证原有高亮与焦点往返，队列饱和后补发的证据来自受控测试。保持联网，离线留集中验收。

## 复核与后续

独立最终复核通过，已核对版本、归档、两份 Worker、测试与窗口证据范围。F-024、OBL-014 和 OBL-022 仍开放。下一片 F-024v 用多编辑器实验窗口核对焦点切换和共享高亮。跨模块优先级、正式容量、资源观察与正式接入仍待后续承接。
