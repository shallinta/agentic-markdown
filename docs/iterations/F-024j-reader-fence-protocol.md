# F-024j 阅读窗围栏高亮按需加载

> 状态：2027-01-01，alpha.437 按连续迭代授权由 Agent 代验通过，独立代码与最终交付复核通过。F-024、F-048 仍开放。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

[F-048g](F-048g-reader-javascript-fences.md) 接入高亮后，阅读窗静态脚本增大 35,805 字节。让查看普通文章的读者无需随高亮入口加载 Lezer 树遍历和着色逻辑。沿用已定的语言、额度、主题及查找行为。

## 最小方案

将请求额度、样式编号、传输类型和回复校验放到无解析依赖的共享模块。语法树遍历和编码继续由后台模块或已有主窗实验调用。保持 Worker 消息格式、加载时机、安全策略和原文不变。

## 最小验收

- 验证阅读窗高亮入口的静态依赖，以及真实 Worker 编解码、边界和两端高亮测试。对比 alpha.436 与新包的静态脚本和动态模块。
- 普通 WK 打开同一份含 js、JavaScript 和未知语言的中文夹具，核对主窗及独立阅读的颜色、折叠和查找，正常退出并核对文件摘要。

## 继承约束检查

- F-002 保持本地加载，离线留最终集中验收。
- 中文与外观沿用中文注释、表情及阅读主题。
- 命令与键盘沿用源码切换、查找和退出。
- 安全与日志沿用样式白名单和坐标核对，不新增日志或正文持久化。

## 实现与自动验证

- [共享协议](../../apps/desktop/src/client/fence-protocol.ts)集中定义额度、消息、17 种样式编号、正文和区间校验，无运行时依赖。[语法遍历](../../apps/desktop/src/client/fence-measurement.ts)和[区间编码](../../apps/desktop/src/client/fence-spans.ts)只留在需要解析的路径。两窗沿用同一套协议，编号顺序、UTF-16 位置及非法回执拒绝行为不变。
- [入口回归测试](../../apps/desktop/src/client/reader-fences.test.ts)在内存中打包阅读高亮入口并保留外部包引用。拆分前能观察到静态 @lezer/highlight 和动态 Worker，拆分后仅有动态 Worker。独立代码复核通过，复核者用旧版与人为恢复间接依赖的内存对照验证回归检测，并用 alpha.436 包内 Bun 在当前源码跑 5 文件，40 项通过、884 次断言。
- 源码 `bun test apps/desktop/src/client/{reader-fences,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx` 和 alpha.437 包内 Bun 同一定向命令各 27 文件、145 项通过、4,729 次断言。12 份客户端文件已格式化，`bun run typecheck`、`bun run lint` 通过。
- 隔离 HOME、配置和临时目录，umask 022，alpha.437 包内 Bun 全量 `bun test` 运行 351 个文件，2,663 项通过、55 项跳过、0 失败、51,351 次断言。Prettier、`bun run check:feature-docs`、链接和表格检查通过。
- macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 未签名构建通过。包配置、更新清单和解包版本均为 `0.1.0-alpha.437`，标识 `1jzv541ovvphz`，zstd 文件 SHA-256 为 `be66db9961175d157c25062ed6a4e53097264fbc772ad64fbd54bac15e0487b4`。保留大分包、Browserslist、CSS 的 evil 引用、Rust 未使用字段 index、重复库和 hdiutil 弃用提示。

## 解包对比

- 按 reader-snapshot.html 和 index.html 脚本引用去重，递归核对新包的静态导入和动态模块。阅读窗静态脚本合计从 551,693 降至 523,781 字节，减少 27,912，来自共享脚本从 207,961 降至 180,049。该脚本不再出现 resolveInner 和 getChild 树方法。相较高亮接入前的 alpha.435 仍增加 7,893 字节。
- 主窗静态脚本从 2,645,753 降至 2,645,750 字节。主窗仍需要编辑器的树依赖。两窗按需引用同一份 131,527 字节的 fence-parser.worker，主窗另有 104,287 字节的动态 index 模块，两份均与 dist 对应文件逐字节相同。以上均为未压缩脚本大小，未测启动耗时、内存或实际读盘量。

## 普通 WK 代验

- 隔离配置启动解包应用，未开实验选项。原生选择器打开上轮 `fixture48g/read.md`，主窗首段 JavaScript 和末段 js 有颜色，中文注释及表情保留，中间 javascriptX 单色。⇧⌘M 切源码再切回编辑，两次都显示已保存。
- 打开已保存版本，纸页主题首段 const 紫色、count 蓝色、42 橙红色、字符串绿色，末段 js 同样有颜色，中间未知语言单色。切墨夜时首次坐标点击未确认折叠。⌘F 查找 count 得到 1 / 1，用折叠按钮确认首段折叠、正文隐藏。点「下一个匹配」后首段重新展开，count 浅字棕底，关键字、数值和字符串仍分别着色，末段有颜色。
- ⌘W 回主窗仍为已保存，⌘Q 正常退出，等待命令返回 0。两个样本 SHA-256 保持不变。启动日志保留 Bootstrap install failed / FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable，未验安装流程。本轮无新增集中人工项，离线仍留最终人工。

## 后续

普通主窗及阅读窗有限范围代验通过，独立最终复核已核对包版本、摘要、测试、实窗记录、日志和夹具。OBL-014 与 OBL-022 保持实现中，本轮只调整依赖，不认领新的调度或配额能力。下一片 F-048h 按 S-16、S-16a 先用已有 @lezer/javascript 的 ts 方言验证 TypeScript 与 JavaScript 混排、位置和样式，避免重复引入语法包。长围栏、嵌套、行号、其他语言及换行专项继续开放。
