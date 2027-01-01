# F-048j 代码围栏的正文行数

> 状态：2027-01-02，alpha.456 已由 Agent 按授权代验通过，非用户亲验。基线 alpha.455（ac033ff）。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-18 先统一顶层围栏的逻辑行。编辑模式折叠摘要已经区分空围栏与一行空白，独立阅读窗从解析后的正文推算，两者都显示 0 行。修正阅读窗行数，排除开闭标记，保留首尾空行和未闭合的最后一行。全局行号开关和逐行显示后续接入。

## 最小方案

使用阅读解析器已经提供的源码行列位置。顶层围栏在文末未换行时核对末行是否实际闭合。保留原正文文本节点，不按行拆分，不改变复制、搜索或自动换行。与编辑器现有折叠结构逐项对照。

## 最小验收

测试两种标记、空行、缩进、不同换行、文末、长行及伪闭合。用真实独立阅读窗检查行数、折叠展开和查找，退出后核对夹具原件。

## 继承约束检查

- F-002 使用本地自建文件并保持联网，离线留最终人工。
- 中文与外观沿用现有行数标签及主题，观察两种阅读主题。
- 命令与键盘沿用现有折叠和查找入口，验证键盘操作。
- 安全与日志只变更已有摘要中的数值，不插入 HTML，不打印用户内容，不执行代码。

## 实现与自动验证

- [阅读行数](../../apps/desktop/src/client/reading-fence-lines.ts)从规范解析的起止行号计算。围栏后还有文档，或未闭合且末尾有换行时，排除闭合行或文末空位置。围栏位于文件末尾且没有换行时，只检查末行起始缩进、两端标记长度与尾部空白。末行标记过短、混用标记、缩进四格或尾随正文时仍算作代码行。
- [阅读呈现](../../apps/desktop/src/security/commonmark-content.tsx)只给已通过顶层围栏检查的折叠控件传行数。[代码组件](../../apps/desktop/src/components/reading-code.tsx)沿用一个正文节点，移除了遍历整段解码文本的计数。空正文和单个空行在解析后都可能是空字符串，行数分别为 0 和 1。缩进移除后相邻的 CR 和 LF 也可能原属两行，按源码位置可避免少算。
- [对照测试](../../apps/desktop/src/security/reading-fence-lines.test.tsx)将阅读摘要与 CodeMirror 编辑折叠结构对照，并检查正文和原文。首轮 4,000 字符长行的编辑器语法树还未就绪，折叠结构为空。对照 2,400、3,200 与 4,000 字符样本后，在测试中用 `ensureSyntaxTree` 等待完整解析。测试保留长行，应用解析流程未改。83 例共 415 次断言通过。
- 独立代码复核通过，另核对 3,060 组解析结果，以及同篇中顶层、引用内和缩进代码的适用范围。本机 Bun 1.3.14 定向 27 文件，159 项、5,161 次断言通过。`bun run typecheck`、`bun run lint` 与新增文件的 `bunx --no-install prettier --check` 通过。
- 仓库根目录用本机与包内 Bun 分别执行以下测试。包内另在独立临时目录运行全量。

```zsh
tests=(apps/desktop/src/client/{editor-code-folding,code-fence-presentation,heading-structure,reader-fences,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx)
bun test "${tests[@]}"
```

## 构建与实窗验收

- 构建前剩余约 720 MiB。对本任务临时目录中 alpha.400～430 的 29 个重复 Bun 二进制使用 APFS 写时复制，逐个核对内容摘要、模式、扩展属性并保留独立文件。可用空间回到约 2.4 GiB。实验记录、夹具与运行中的 alpha.454 未动。
- 合成文件 `count.md` 包含四个顶层波浪线围栏。empty 直接闭合，blank 正文只有一空行，js 使用 CRLF 且 `const needle = "甲";` 前后各有一个空行，tail 用四波浪线起始，正文为「末行」与三个波浪线，末尾无换行。预期依次显示 0、1、3、2 行。
- 在仓库根目录设置索引 Rust 1.90.0 工具链与 aarch64-apple-darwin 目标，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。macOS arm64 包配置、更新清单、解包版本均为 `0.1.0-alpha.456`，标识 `3gwt4wkx13ntq`，归档 SHA-256 为 `2e70890ae90b598dc9daf1fc4baafa56c65a366e516919560b3290d2966b660e`。保留 Browserslist、资源路径、分块、Rust 未使用项、重复链接和 hdiutil 提示。
- 包内 Bun 1.4.0 定向 159 项、5,161 次断言通过，`bun test` 全量 354 个文件，2,747 通过、55 跳过、0 失败，52,901 次断言。
- 在独立数据目录启动普通 WK 窗口。系统选择器首次粘贴未改变原路径，设置路径并核对选中样本后打开。主窗显示已保存，打开已保存版本的独立阅读窗。纸页下四段摘要依次为 0、1、3、2 行，最后三个波浪线仍在正文。点击收起 js 后切换墨夜，摘要与折叠状态保持。⌘F 查找 needle 显示 1 / 1，回车后代码自动展开，命中高亮，中文字符串和关键词保持分色，行数不变。Esc、⌘W 返回主窗，仍已保存。关标签后 ⌘Q，启动器返回 0。夹具 SHA-256 保持 `70cb31cd09b3743d2d984cba2401231623088776463b0a03e83a41a8258a8a0e`。保留此前同类安装记录 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。

## 结论与后续

独立最终复核通过。实窗核对顶层围栏摘要和导航，编辑与阅读对照使用自动测试。本轮没有逐行编号或偏好入口。下一片 F-048k 验证仅对编辑模式可见的代码正文行显示虚拟行号，按逻辑行编号。独立阅读窗逐行呈现、全局偏好、嵌套容器和跨窗同步仍开放。换行专项和 P1 高亮行暂不处理，本轮无新增人工项，离线留集中验收。
