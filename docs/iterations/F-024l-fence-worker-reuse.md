# F-024l 滚动与切换文档时的代码高亮复用

> 状态：2027-01-01，alpha.441 已由 Agent 按授权代验通过，非用户亲验。F-024、F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024k](F-024k-independent-json-fences.md)。滚动时，如果同一篇文档仍显示同一批合格代码块，避免重复解析和中断在途着色。离开代码区域、切换文档或关闭窗口时，原任务不能再给新内容上色。

## 最小方案

只在普通编辑视图的纯视口变化中，比较原批次与当前合格围栏的顺序、起止位置和语言。保持既有可见范围、整批预算和局部降级，保留失败后的重试机会。独立阅读窗对照已有批次去重。OBL-014 核对取消与失效，OBL-022 观察加载、请求、Worker 创建和终止次数。跨模块优先级、内存配额和淘汰仍开放。

## 最小验收

- 用受控视口核对稳定、变更和移出视口时的请求数，覆盖解析中滚动、错误重试、换文档和关闭。区分模拟与真实 Worker。
- 普通 WK 核对滚动前后、切到另一篇再返回时的混合着色与正文，退出核对夹具摘要。实窗不据颜色推断线程数。

## 继承约束检查

- F-002 全程使用本地合成文档，保持联网，离线留最终集中验收。
- 中文与外观核对中文字符串，复用当前高亮配色。
- 命令与键盘沿用滚动、切换文档与退出，无新命令。
- 安全与日志沿用固定语法包，不记录用户正文，不新增持久缓存。

## 实现和自动验证

- [编辑视图](../../apps/desktop/src/client/fence-language-lab.ts)仅记录当前最多四块的范围和语言，延时扫描后用实际结果更新。纯滚动且批次一致时，保留计时器、在途导入、解析与已有装饰。编辑、模式变化、折叠、重配、语法树变化和故障仍使旧结果失效。组合输入结束只补一次已排队的刷新。
- [按模块调度](../../apps/desktop/src/client/fence-batches.ts)在导入完成后移除等待回调，区分加载失败、解析失败和仍在处理的模块。存在失败时，等同批其他任务结束，再允许下一次滚动重试。不跨文档存储正文或解析结果。
- 源码 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx` 首次测试用 js 前缀误匹配了 json，导致模拟视口清空、两组均终止，已改为匹配完整标记行。首次 Lint 报 prefer-const 和 prefer-optional-chain，改为按模块登记等待项并使用可选链。修复并补测后，28 文件 162 项通过，5,090 次断言。4 个客户端文件 Prettier、`bun run typecheck`、`bun run lint` 通过。
- [编辑器测试](../../apps/desktop/src/client/fence-language-lab.test.ts)使用受控视口和真实 Bun Worker。在定时、导入、解析、两次结果返回及着色后各模拟 20 次同批滚动，两种模块各加载一次，共创建 2 个 Worker、发出 2 个请求，未终止。只保留 JSON 后终止脚本 Worker，复用 JSON Worker 发出第三个请求。全部移出后均终止。重新挂载再关闭，累计创建和终止各 4 次，共发出 5 个请求，模块加载仍为 2 次。此处统计显式调用，未测系统线程数、堆或实际帧耗时。
- [独立阅读对照](../../apps/desktop/src/client/reader-fences.test.ts)使用模拟可见性和受控回执。60 次相同范围通知只发送两组请求，全部移出终止两组，重新进入再关闭后共终止四次，迟到回执不重绘。
- 独立评审复现 JSON 导入失败、Worker 出错或单块返回 `null`时，连续四次微调会重发旁边的 JS 解析。修复后发送从 5 次降至 1 次，中断从 4 次降至 0 次，下一次滚动仍可重试。另复现连续两轮候选结束重复计时，合并后两块均恢复着色。独立复验 57 项、1,245 次断言通过，另验 25 组失效操作及双视图真实 Worker 16 批 64 块。以上为受控验证。

## 打包和包内测试

- macOS arm64、Rust 1.90，以 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 构建。桌面包版本、更新记录和解包版本均为 0.1.0-alpha.441，构建标识 `jvi3buro93ax`，zstd 包 SHA-256 为 `fe1a8c99320795ee0939e90f0fc52eef6d7c1f5437aa16c27b22c78fdc4ce250`。保留 Browserslist、CSS 资源、较大分块、Rust 未使用变量、重复链接和 hdiutil 弃用等构建警告。
- 两窗按需加载的 JavaScript 系列与 JSON Worker 分别为 132,146 和 54,851 字节，与上一包逐字节一致。主窗另有 104,287 字节的动态分块，大小不变，仅两处导入文件名变化。按 HTML 入口静态依赖去重，主窗从 2,647,827 增至 2,648,273 字节，阅读窗从 525,247 增至 525,493 字节。
- 包内 Bun 重跑上述定向测试，28 文件 162 项通过，5,090 次断言。隔离 HOME、应用数据和临时目录，umask 022，全量 `bun test` 共 352 文件，2,680 项通过、55 项跳过、0 失败，51,712 次断言，用时 101.65 秒。

## 普通 WK 代验

- 单独打开合成的 scroll.md（1,698 字节），文首 JSON 的键为蓝色、「开头」绿色、11 红色，TypeScript 的 const 紫色。桌面工具按坐标滚动报 `elementIndex must be an integer`，按辅助功能节点滚动报 `noWindowsAvailable`，本次用键盘验证滚动。三次 Page Down 后读到第 33 段，⌘↓ 到第 85 段，文末「结尾」、99 和 const 均保留对应颜色。
- 从系统选择器打开 other.md（98 字节）时，桌面工具报 `timeoutReached`，读取状态、截图、重连及重建会话期间共七次超时（-10005）。当时混合记录已有两篇，活动索引 1。稍后重连原实例，截图确认 other.md 的 JSON「另一篇」绿色、77 红色，邻近 text 中的 const 和 77 保持纯文本。切回 scroll.md 后读到第 85 段及「结尾」99。超时原因未定。
- 另用同一压缩包解至 441b，目录逐文件比对一致。独立配置下通过「加入文件夹」选择 fixture24l，从文件树选中 scroll.md 后回车打开，两次 Page Down 后 ⌘↓ 至文末。再从树打开 other.md，截图核对 JSON 和 text。切回首篇后第 82 至 85 段仍可见，JSON 与 TypeScript 分别正确着色。
- 两实例所见两篇均已保存，各自 ⌘Q 正常退出，两个启动命令均返回 0，夹具 SHA-256 均与打开前一致。启动日志有 Bootstrap 安装记录 FileNotFound 及 sandbox_extension_issue_file_to_process 警告。实窗只核对显示和操作，未在 WK 内统计请求或耗时，也未实测鼠标滚轮及自然输入法。离线验证仍留最终集中验收。

## 后续

本片范围内独立最终复核通过，已核对版本、包体、测试、夹具摘要和主线实窗记录，按复核意见更正主窗动态分块说明。下一片 F-024m 核对可见批次部分变化时能否保留未变代码块的解析工作。OBL-014、OBL-022 仍开放。
