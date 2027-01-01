# F-024ac 等待代码高亮额度时不消耗解析时限

> 状态：2027-01-02，alpha.454 已由 Agent 按授权代验通过，非用户亲验。基线为 alpha.452（527d75a）。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-024ab](F-024ab-fence-window-limit.md) 在发送前拦截的实验会让等待占用解析时限。本轮在分栏实验的共享队列中，把总量核对移到启动解析客户端之前。等待时切换焦点，以新焦点安排下一次能发出的任务。已经开始的任务不因切换焦点而中断。

## 最小方案

复用单篇 4,096 个 UTF-16 码元的额度作为实验窗口的合计额度。保留原来的模块队列及等待位。只在有足够空间时启动对应的 Worker 客户端。完成、失败或取消后重新选取任务。普通窗口和独立阅读维持原有调度，不确定正式产品配额。

## 最小验收

- 验证两种语法恰好同时装下、超出时等待、改变焦点、关闭等待篇和运行篇、过期回复、失败后释放及实际超时。用真实本地 Worker 核对交付和关闭。
- 用新包在真实 WK 分栏实验打开 F-024ab 的三篇样本，验证高亮、切换和关闭。普通窗口回归打开混合文档。实窗证据与队列受控验证分开。

## 继承约束检查

- F-002 仅使用本地合成文件和随包模块，保持联网，离线留集中验收。
- 中文与外观沿用代码块主题，检查中文字符串及属性名着色。
- 命令与键盘复用原有文档操作、切换焦点和退出，不新增入口。
- 安全与日志只看线程和区间计数，不执行围栏内容，不记录用户正文或路径。

## 实现与复核

仅分栏实验启用 `shareWindowBudget`。脚本与 JSON 各保留一个运行位和一个等待位，按正在解析的输入长度计算剩余额度。比较两个队首，能装下的活动篇优先，其余同等时轮换。等待不创建新线程、不启动计时、不消耗重试。焦点改变后通过微任务重新调度，取消、失败和正常结束都归还额度。尚未取得等待位的任务仍走原有空位通知或避开输入法组合期的重试。

独立复核在 alpha.453（`346md6kicgxzq`）发现，在核对后台 B 是否有效期间，已聚焦的 C 可能加入另一队列。原顺序为 A、B、C。alpha.454 在发送前复查最新选择，回归顺序 A、C、B。新增七项测试，覆盖刚好装下、超额、切焦点、重入、取消、无效回包和自动续发等情况。独立复查通过 84 项定向测试、12,000 组调度交错与 1,000 组模拟编辑操作。

## 自动验证与构建

- 初次检查发现数组 `.at` 不兼容当前目标、类型声明不符合 lint 规则，修正后 `bunx --no-install prettier --check`（改动的 TS 文件）、`bun run lint`、`bun run typecheck` 和 `git diff --check` 通过。
- macOS arm64 在桌面包目录以 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 构建。最终源码、更新清单和解包版本均为 `0.1.0-alpha.454`（`2li9x5j47j44o`），归档 SHA-256 为 `8eea936217112b8fccab1c5de46f34c4b31ab08f4bdadfb498e19e39120e20a8`。保留 Vite、重复库及 Rust 未使用变量提示。首次比较命令的路径引号有误，修正后两种 Worker 产物与 alpha.452 分别逐字节一致。
- 在仓库根目录以本机 Bun 1.3.14 和包内 Bun 1.4.0 分别执行以下定向测试，各 31 个文件、245 项、5,962 次断言通过。包内 Bun 另跑仓库 `bun test`，2,743 通过，55 跳过，0 失败，52,415 次断言。`bun apps/desktop/scripts/measure-fence-module-costs.ts --compare-window` 的原模型结果与 F-024ab 一致。

```zsh
tests=(apps/desktop/src/client/{editor-permission,real-document-region-lab,reader-fences,fence-batches,fence-queue,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx)
bun test "${tests[@]}"
```

## 计时与迟到回包

临时探针用上述两个 Bun 运行仓库里的真实 Worker，JSON 和脚本各发两块，每块将短代码用空格补到 2,048 码元。扣住 JSON 回包，等待客户端原有的 5 秒计时器触发。300 ms 时只有 JSON 创建并发送，脚本无需重试。本机运行分别在约 1 和 5,003 ms 创建两个线程，包内运行分别为 2 和 5,004 ms。只有脚本交付，两块各 5 个着色区间，无待补块。释放迟到的 JSON 回包后仍无额外交付，仅 JSON 需要重试，最终两线程收到关闭事件。这里人为延迟的是回包，未测得解析器本身耗时 5 秒。

## 真实 WK 验收

alpha.454 两次启动均使用独立空数据目录。复用 [F-024ab](F-024ab-fence-window-limit.md) 的三篇短样本。实验窗启用 `AGENTIC_MARKDOWN_` 前缀的 `PERF_LAB`、`REGION_DOCUMENT_LAB`、`REGION_FENCE_LAB`、`PERF_PARSER_WORK`。以下三个计数依次为创建、调用终止、发送。

1. 空窗全零。打开 A 时区间 5，JSON 1/0/1，脚本全零。打开 B 并移入副区，两篇区间 5/5，两类均为 2/1/2。
2. 打开 C 并移入副区，副区各高 160 px。区间 5/5/10，脚本 2/1/4、JSON 4/3/5。截图核对关键词、变量、中文键和字符串颜色。从 C 切至 B 再切至 A，区间和计数均未变。
3. 关闭 C、B、A，区间依次为 5/5、5、空。关闭 B 后脚本 2/2/4，关闭 A 后 JSON 4/4/5。窗口计数只证明调用终止，无法推断物理内存回收。
4. 普通窗口经系统选择器打开 C，已保存，脚本和 JSON 均正确分色，无实验入口。关标签回到文件工作区。两个窗口分别用 ⌘Q 退出，启动器均返回 0，三篇 SHA-256 不变。日志保留安装记录 FileNotFound、sandbox_extension_issue_file_to_process 与 IMKCFRunLoopWakeUpReliable 提示。

## 结论与后续

独立最终复核通过。实窗只验证短文档的显示与切换，超时与额度边界由探针和定向测试覆盖。下一片 F-024ad 在分栏实验中同时触发三篇不同语法的高亮，核对首批发送量和后续补发。正式接入、长期公平性、配额和内存回收仍由 F-024、OBL-014、OBL-022 跟踪。离线与自然输入法留集中验收。
