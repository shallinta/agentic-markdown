# F-048l 独立阅读窗的代码围栏行号

> 状态：2027-01-02，alpha.460 已由 Agent 按授权代验通过，非用户亲验。基线 alpha.457（c9e9105）。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-048k](F-048k-editing-fence-line-numbers.md)。在同一实验开关下，独立阅读窗的顶层围栏每块从 1 开始，空行占号，长行自动换行不重复编号。普通启动关闭。保留折叠、代码着色、查找、整块及选区复制的原有语义。

## 最小方案

单向传入实验布尔值。复用经安全检查的阅读结构、顶层围栏行数和正文文本节点，在文章外侧的显示层只画可见行号。滚动、折叠、布局变化时重新定位，不拆分正文。正式全局偏好、跨窗动态同步、嵌套围栏和换行专项另行处理。

## 最小验收

用含空行、自动换行、引用内围栏和百行正文的本地样本，核对两种主题、折叠和查找跳转。确认编号不会被查找或复制，普通启动未启用。

## 继承约束检查

- F-002 只读本地夹具，保持联网，离线留集中验收。
- 中文与外观检查纸页、墨夜两种主题的数字和中文对齐。
- 命令与键盘沿用现有查找、复制、折叠和关闭按钮，无新增命令。
- 安全与日志沿用隔离阅读窗和文章审计，行号不接收用户标记，不向日志写文档内容。

## 实现与验证

- [阅读窗入口](../../apps/desktop/src/bun/app/start-desktop-app.ts)仅向打包快照子窗预加载实验布尔值。保持 sandbox、导航白名单、内容安全策略、无 RPC（远程过程调用）和原有文章审计。普通启动及合成阅读窗不启用。没有新增偏好写盘。
- [阅读行号](../../apps/desktop/src/client/reader-fence-numbers.ts)从折叠控制器取得可见区块，仅处理已登记的顶层围栏。首次进入视口时按原文建立行首索引，连续空行记录下一个可测量行。每个视口通过二分定位首行，按单个字形的 Range（文本范围）定位行号，避免测量整段长行。数字用文章外的 CSS 伪元素绘制，辅助功能树隐藏、不可选中、不响应指针。主题、滚动、折叠和布局变化安排在动画帧更新，退出释放。保留单个正文文本节点与原有查找、复制和着色路径。
- 独立复核首轮发现重复坐标可在 90 px 高的视口生成十万个标签。增加按视口高度和行高计算的上限，单块最多 512 个，异常或倒序坐标停止显示。修复后十万行模拟只需 16 至 24 次测量。纸页与墨夜按现有字号取整为 30、26 px 行高，避免连续空行累计误差。1,200 组独立对照通过。实测显示的数字量与性能门槛无关。
- [显示转换](../../apps/desktop/src/client/reading-code-ownership.ts)解决 alpha.458 中纯 CR 换行挤在一行的问题。独立阅读窗有折叠控制的顶层围栏，将单独 CR 等长显示为 LF，保留 CRLF。只对确实转换的文本节点登记原文，内容不匹配或卸载即失效。整块复制仍使用原值，选区按相同偏移取原文。此修正也用于默认关闭行号的阅读窗。独立复核对照 1,080 组，含 570 组转换，另跑 50 项测试和 754 次断言通过。
- [行号测试](../../apps/desktop/src/client/reader-fence-numbers.test.ts)覆盖零行、空白、混合换行、末行、续行、局部视口、退化坐标和十万行深滚动。沿用 [源码行数](../../apps/desktop/src/client/reading-fence-lines.ts)。移除缩进造成两个不同换行变为一对 CRLF 等歧义时，若正文可用行数与原始逻辑行数不同，则整块不编号，保留行数摘要。后续需处理此类罕见映射。
- 本机与包内 Bun 定向命令如下。全量在独立临时目录用包内 Bun 执行。

```zsh
tests=(apps/desktop/src/client/{editor-code-folding,fence-line-numbers,live-formatting*,long-line-protection*,editor-mode*,fence-language-lab,raw-buffer,code-fence-presentation,heading-structure,reader-fence*,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx apps/desktop/src/bun/app/reader-lab.test.ts)
bun test "${tests[@]}"
```

## 构建与实窗

- 同一份合成文件 `rows.md`（2,670 字节，SHA-256 为 `16dceb8545efbd93363b5400519b4efc6bb0d603c33e29fd3b1fdf458ab141fd`）。按顺序放置 js 四行（apple、空行、14 组 long line 的注释、berry）、text 两行、引用内围栏、仅一空行的 blank、无正文的 empty、用 CR 分隔的甲乙丙、百行和千行代码，末块首尾之间留 998 个空行。三次打包均用 macOS arm64、Rust 1.90.0，在仓库根目录执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。保留分块、Browserslist、未解析静态资源、Rust 未使用字段、重复链接及 hdiutil 提示。
- alpha.458 是中间包，标识 `eiddmodbzxk1`。包内 Bun 定向 275 通过，全量 2,755 通过、55 跳过、零失败。实际 WK 已验纸页和墨夜、折叠后查找 berry 展开并高亮第 4 行、查找 1000 无结果、末尾验证定位第 1000 行。纯 CR 三行目视挤为一行，且长行续行处竖线中断。后续改为整块背景线并修复换行。
- alpha.459 是换行修正后的中间包，标识 `1x1qwjhetf0dn`。包内定向 276 通过。全量 2,746 通过、55 跳过、10 失败，涉及原生索引、缓存退出、重开和中断恢复。当时与下一版构建有时间重叠，未确定原因。两次中间检查发现可选链规则问题，最终对未登记的文本节点提前返回。中间版仅回到空窗退出。
- alpha.460 标识 `2wsip6xk8ybl5`，归档 SHA-256 为 `4e8dc0144669b7da6cb724f88d4c9cfe716e9e891c452279bb3c1c0e0e16baee`。本机 Bun 1.3.14 与包内 Bun 1.4.0 各 276 项定向测试通过，均为 7,781 次断言。`bun run typecheck`、`bun run lint` 及 `bunx --no-install prettier --check apps/desktop/src/client/{reader-fence-numbers{,.test},reading-code-ownership}.ts` 通过。构建结束后包内 `bun test` 全量 2,756 通过、55 跳过、零失败，含上版失败的全部 10 项。另用新临时目录执行包内 `bun test apps/desktop/src/bun/index/`，30 通过、34 跳过、零失败。
- 实验窗用 `AGENTIC_MARKDOWN_FENCE_NUMBERS_LAB=1` 启动。真实 WK（系统 WebKit）用选择器打开样本，从主窗打开已保存版本。纸页下 js 的空行编号 2，长注释折为三行只编号 3，分隔线连续，berry 编号 4。下块从 1 重起，引用内无编号。点击复制后将首块粘贴到查找框，逐字比对原文一致，包括空行和注释尾空格，未混入行号。查找 1000 无结果。切墨夜并折叠首块，查找 berry 显示 1/1，回车展开。查找丙定位到纯 CR 块的第 3 行，甲乙丙分行且编号对应。查找末尾验证可见连续的 977 至 1000 及末行命中。
- 同包另起普通窗口，重选同一文件。纸页下两块和引用均无行号，查找丙命中 1/1，回车后甲乙丙分三行，丙高亮。两轮正常退出，三份夹具摘要复核不变。启动日志保留安装记录 FileNotFound、sandbox_extension_issue 和输入法端口提示。实窗复制使用 LF 样本，剪贴板留有合成代码。CR 的选区复制由自动测试覆盖，未做系统剪贴板逐字节验证。

## 结论与后续

独立最终复核通过。上版失败的 10 项也已在索引单独复跑中逐项核对通过。F-048 继续开放。下一片 F-048m 接入编辑和独立阅读共用的全局行号偏好，默认关闭。跨窗更新、特殊换行映射、嵌套围栏及最终离线另验。
