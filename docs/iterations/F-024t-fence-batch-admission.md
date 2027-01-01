# F-024t 代码高亮批次的部分入队与重试

> 状态：2027-01-02，alpha.447 已由 Agent 按授权代验通过，非用户亲验。基线为 alpha.446（e18c923）。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-024s](F-024s-fence-shared-queue.md) 发现同一篇文档的 JSON 和脚本可能只有一方能入队。按[能力登记第 262 条](../product-capability-register.md)，把共享队列接入真实批次的可选路径。拒绝或被活动视图挤出的任务结束等待，下一次有需求时只重试缺失的代码。已成功的结果不受影响，队列饱和不占用解析失败次数。

## 最小方案

每种语法一个共享解析客户端。每个视图保留当前文档、位置、语法、在途交接和失败记录。把调度让位与解析失败分别传回批次，保留取消、过期检查和原有按块拆分行为。本轮通过定向测试启用队列，普通编辑和阅读窗口保持原有路径。OBL-014 验证部分接收与让位，OBL-022 验证等待容量与释放。

## 最小验收

- 控制两种语法的回复时序，验证部分入队、活动视图优先、让位、暂停交接和取消。多轮让位后仍可重试，实际解析失败仍有限次保护。核对已成功块不重发，关闭后释放。
- 用包内 Bun 验证源码，在普通 WK 回归混合语法和切换。分别记录可选队列证据与普通窗口证据。

## 继承约束检查

- F-002 仅使用本地合成文档，保持网络，离线留集中验收。
- 中文与外观复核中文 JSON 与脚本着色，不改配色。
- 命令与键盘沿用打开、切换和退出，无新命令。
- 安全与日志仅执行固定语法解析，不执行文档代码，不记录用户正文。

## 实现与问题修复

- [批次调度](../../apps/desktop/src/client/fence-batches.ts)只在指定每模块等待容量后启用[共享队列](../../apps/desktop/src/client/fence-queue.ts)。每个注册表按语法复用客户端，两个模块独立调度。用视图标识记录当前优先项。队列已满时拒绝新的后台请求，活动请求可替换最早等待的后台请求。最后一个使用者释放时终止该模块的 Worker。
- 延后的任务结束该模块等待，不消耗解析失败次数。仍有其他模块在途时不触发整批重试。下一次需求跳过消费者标记为已完成的块。暂停时失去队列位置的任务在重新核对文档与范围后可再次提交。不主动定时重试。
- 初次独立复核复现了重复取消导致其他视图的任务提前终止、活动状态回调取消自身导致取空、同步提交 a3 后旧 a2 回调错误接收结果，以及相同请求交接时误判过期。改成主动登记活动视图，取消前移除客户端、避免重复释放，核对重置前后的代际，并在任务有效性检查后再次比较任务和回调身份。复核重跑通过，另有 2,500 组合成调度序列通过。
- [十项新增测试](../../apps/desktop/src/client/fence-queue.test.ts)覆盖部分入队、脚本成功后 JSON 让位、暂停、更新、迟到结果、拆分重试、嵌套取消与提交。连续多轮队列拒绝后，仍有完整的三次解析机会。十视图使用真实 Bun Worker 加载源码，核对 JSON 和 TypeScript 各行起始偏移，创建两个实例并等到两者关闭。其余九项使用可控回复，不据此推断 WK 的线程和内存。

## 构建与验证

- 首次 Lint 指出异步函数未等待及方法脱离对象，补充真实 Worker 测试后又提示拒绝原因类型。均已修正。三个客户端文件 Prettier 检查、`bun run typecheck`、`bun run lint` 通过。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源配置、更新记录及解包均为 0.1.0-alpha.447，标识 `nax67ln9xb68`。归档 SHA-256 为 `a4413260181f910a932db5a9cf24e1123a02bf8187db09f469feea18f467cbcc`。两份围栏解析 Worker 与 alpha.446 逐字节相同。保留 Browserslist、分块、Rust 未使用字段、重复链接和 hdiutil 弃用提示。
- 源码与包内 Bun 1.4.0 运行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-queue,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，各 29 个文件、200 项、5,480 次断言通过。
- 使用包内 Bun 隔离 HOME、应用数据及临时目录，umask 022。全量 `bun test` 共 353 个文件，2,718 项通过、55 项跳过、0 失败，52,102 次断言，耗时 102.51 秒。

## 普通窗口回归

- 隔离目录启动 alpha.447，用 ⌘O 打开 F-024r 的 first.md。独立阅读窗纸页主题显示蓝色 apple、中文键，绿色甲和棕色数字。⌘W 后返回已保存的主窗。
- 再打开 second.md，在编辑区看到 JSON 乙、33 和 TypeScript 的 banana、number、44 分色。切到第一篇显示 apple，关闭第一篇后回到 banana，关闭末篇显示文件工作区且保存不可用。⌘Q 退出返回 0。两份样本 SHA-256 均未变。
- 启动日志保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。未在普通窗口启用共享队列，未验证实窗饱和或自动补画。保持联网，离线留集中验收。

## 复核与后续

独立最终复核通过，已核对版本、归档、Worker、测试、两份样本摘要和末篇关闭记录。F-024、OBL-014、OBL-022 仍开放。下一片 F-024u 验证编辑视图切换焦点与让位后没有继续滚动时的重试。正式参数、跨模块配额及多视图 WK 资源观察仍需后续承接。
