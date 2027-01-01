# F-024g 密集代码行的着色成本

> 状态：2027-01-01，alpha.432 已按连续迭代授权由 Agent 代验，独立代码及最终交付复核通过。F-024、F-048 仍开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-024f](F-024f-fence-viewport-reuse.md) 在翻页时复用了可见颜色，但行中撤销与切回编辑仍有 85～87 毫秒的同步着色开销。本轮用等长的 JavaScript 行对照标记数量和光标位置，再验证只让密集围栏保留原文的代价。普通窗口不启用。

## 最小方案

保留 `fence-reuse` 对照。新实验 `fence-bounded` 沿用原有解析预算与视口复用。按 LF 划分源码行，一行正文相交的标记超过 256 时，该围栏整块不加颜色，其他合格围栏仍完整着色。256 只用于实验对照。采样区分原始标记、实际装饰、回退块数与发布时的主光标行内偏移。OBL-014 承接失效和重绘，OBL-022 承接标记密度与成本观察。

## 最小验收

- 自动检查边界、跨行标记、相邻块、视口复用与编辑失效。
- 同包真实 WK 对照等长不等密度的行，在行首和行中编辑撤销、切回编辑，观察回退和普通代码的显示，另验普通窗口。

## 继承约束检查

- F-002 只用本地语法和合成文档，保持联网，最终离线由用户集中确认。
- 中文与外观沿用现有实验面板和主题，正文、原始换行和语言标签不变。
- 命令与键盘沿用现有切换和撤销，组合输入仍延后着色。
- 安全与日志沿用已校验的本地标记，面板只增加数字，不记录正文或文件路径。

## 实现及自动验证

- [密度判断](../../apps/desktop/src/client/fence-colors.ts)按已校验的非重叠区间向前扫描。每行跳过已经结束的区间，检查第 257 个区间是否在行尾前开始。跨行注释按所跨的每个非空正文行计算，单独的 LF 不计。原始解析结果、回传字节和失败计数不因回退改变。最多四块，单块 2,048、合计 4,096 个 UTF-16 码元，回退不返还解析额度。
- [应用结果](../../apps/desktop/src/client/fence-language-lab.ts)时取主光标到物理行首的 UTF-16 距离。切模式、折叠、编辑和迟到回执沿用原有隔离。同步更新包括偏移采样、筛选、装饰构造及必要的 `view.update([])`，前后都无标记时省去最后一步。空批次可能无偏移读数。[面板](../../apps/desktop/src/components/editor-cache-probe.tsx)不测量最终绘制或按键总时延。
- Prettier 检查相关文件、`bun run typecheck`、`bun run lint` 均通过。源码和 alpha.432 包内 Bun 分别执行 `bun test apps/desktop/src/client/{fence-spans,fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 307 项通过，4,054 次断言。独立代码复核另用 alpha.431 包内 Bun 运行当前源码 82 项，1,562 次断言通过，并核对 5,000 组行区间和 127 组视口变化。
- 使用本地 Rust 1.90.0 工具链执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`，macOS arm64 未签名包、清单与源码版本一致，包标识 `u6xqea3y8log`，压缩包 SHA-256 为 `444cc2e0d86b0fc7c04b80206568b1b146cfa59fbcab4af7c83e83ad5031394e`。围栏 Worker 资源 131,521 字节，与构建目录逐字节相同。保留大分块、Rust、重复链接库和磁盘镜像命令弃用警告。
- 隔离 HOME、应用数据与临时目录，包内 Bun 用 `umask 022` 执行 `bun test`，349 文件，2,650 通过、55 跳过、0 失败，50,727 次断言。执行完毕后才测两组同步开销。

## 真实 WK 代验

同一解包版本分别启动普通、`fence-reuse` 对照和 `fence-bounded` 实验窗口，各用独立数据目录。普通窗口从原生选择器打开 e.md，核到中文和英文代码，⇧⌘M 切到源码看到原围栏，未显示采样按钮，⌘W 关闭后回到欢迎页。

两实验窗口依次打开 d.md、s.md、m.md。每篇均有两段顶层 `~~~js` 围栏，每段只有一行 2,048 个码元，内容分别为一位、七位、十五位数字 1 后接加号并重复至等长。翻页后输入 7、⌘Z 撤销、⇧⌘M 往返源码、⌘↑ 后按三次 ↓ 回第一行代码开头，再输入 7 和撤销。下表单位为毫秒，数值依次为对照 / 实验。行中偏移 1,023，行首偏移 0，均按撤销后回执发布时的读数。

| 样本 | 每行区间 | 撤销后实际装饰 | 行中撤销同步更新 | 切回编辑同步更新 | 行首撤销同步更新 |
| --- | --- | --- | --- | --- | --- |
| d.md | 2048 | 4096 / 0 | 85 / 0 | 86 / 0 | 11 / 0 |
| s.md | 512 | 1024 / 0 | 11 / 0 | 10 / 0 | 2 / 0 |
| m.md | 256 | 512 / 512 | 8 / 7 | 8 / 7 | 2 / 2 |

- 六组都能编辑、撤销回已保存，输入期间第一块超出长度预算，只解析另一块。源码采样的标记和解析块归零。两个超密样本撤销和切回后均回退两块。0 是计时器显示值，省略了视图重绘，仍有解析和筛选。d.md 行中撤销的后台解析分别为 3 / 4 毫秒，切回编辑为 14 / 16 毫秒。
- 实验窗口再打开 n.md，第一块与 d.md 相同，第二块为 `const normal = 42; // 可见颜色`。⌘↓ 后解析 2 块、2,074 码元、2,054 区间，回退 1 块，保留 6 个标记，同步更新 1 毫秒。浅色窗口中第一块自动拆行并显示原文，第二块保留 js 标签、紫色关键字、蓝色名称和橙色数字。此时后台 d.md 与 s.md 显示“权限确认中”，未验证切回后的权限状态。
- 三次 ⌘Q 均正常退出，等待命令返回 0，五份夹具 SHA-256 不变。启动日志保留安装集成 FileNotFound、sandbox_extension_issue_file_to_process 提示，两个实验窗口另见 IMKCFRunLoopWakeUpReliable。未验安装、深色外观和自然组合输入。

## 结论与接续

等长行的读数随标记密度和光标位置变化，视口也可能影响结果。每格为本机一次观察。整块回退避开最密样本的装饰开销，但也让行中撤销仅 11 毫秒的 512 标记样本失去颜色。暂不将 256 定为产品限制。F-024h 继续实验只跳过过密的行，核对同一围栏中前后普通行和跨行注释能否保留颜色。普通窗口保持关闭，完整高亮、跨模块调度与配额仍开放。无新增集中人工验收，最终离线留用户确认。
