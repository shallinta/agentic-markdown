# F-048h 编辑和独立阅读的 TypeScript 代码高亮

> 状态：2027-01-01，alpha.438 按连续迭代授权由 Agent 代验通过，独立代码与最终交付复核通过。F-048、F-024 仍开放。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024j](F-024j-reader-fence-protocol.md)，按 S-16、S-16a 支持 ts、typescript 的顶层闭合短围栏，忽略语言标记的英文大小写。在同一文档内区分 JavaScript 和 TypeScript，未知语言与源码模式维持原样。

## 最小方案

沿用当前本地按需加载的 @lezer/javascript 语法分包。在 Worker 内首次遇到 TypeScript 时才配置 ts 方言，按每段正文对应的语言选择解析器。复用现有批量上限、样式白名单和偏移校验。保持阅读入口静态依赖隔离，不扩展旧的单语言测量实验。

## 最小验收

- 核对同样正文按两种语言混排时的位置和样式、未知语言、折叠和过期响应，检查打包后阅读入口的依赖。
- 普通 WK 打开带 ts、JavaScript、TypeScript 和未知标记的自建文档。检查编辑、源码、独立阅读和查找，正常退出并核对文件摘要。

## 继承约束检查

- F-002 仅用本地语法，离线留最终集中验收。
- 中文与外观检查中文注释、表情与阅读主题。
- 命令与键盘沿用模式切换、查找和退出。
- 安全与日志只传固定语言标识和受限正文，不执行代码或记录正文，不接收外部样式。

## 实现和自动验证

- [标记识别](../../apps/desktop/src/client/fence-language.ts)沿用原始语言首词和有限前缀。[编辑](../../apps/desktop/src/client/fence-language-lab.ts)和[阅读](../../apps/desktop/src/client/reader-fences.ts)对同一批正文按顺序传递语言标识。客户端和 [Worker](../../apps/desktop/src/client/fence-parser.worker.ts) 核对数量和允许值。两种语言共用一份按需加载的 Lezer 语法，首次遇到 TypeScript 时配置 ts 方言，随 Worker 复用和释放。每块分别解析，保持现有位置校验、总量上限及局部回退。原单语言实验仍只计 JavaScript。
- 源码 `bun test apps/desktop/src/client/{reader-fences,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，27 文件、148 项通过、4,906 次断言。真实 Worker 两轮交换相同正文的语言，对照 Lezer 区间。模拟编辑视图验证等长替换时丢弃旧回执，模拟阅读视口验证折叠后的语言归属。补充别名、错误标记、语言数量不匹配和无效值。首轮 Lint 指出测试直接访问无类型的装饰属性，已按仓库惯例收窄类型并重跑定向。
- 独立代码复核通过。复核者使用 alpha.437 包内 Bun 运行当前工作区 5 文件，43 项通过、1,061 次断言。独立核对 14 批真实 Worker 回执，共 56 个代码块，样式与位置匹配。纯 JavaScript 批次没有初始化 TypeScript，同一 Worker 首次混排后只配置一次。
- 12 个客户端文件 Prettier、`bun run typecheck`、`bun run lint` 和功能文档检查通过。macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 未签名构建通过。包配置、更新清单和解包版本均为 `0.1.0-alpha.438`，标识 `22v5b3k7odn93`，zstd 文件 SHA-256 为 `8205b8e43492e8ccc75e1713bd6ea62a6f50eada969adebcdf6828dc78816a9b`。构建仍有大分包、Browserslist、CSS 的 evil 引用、Rust 未用字段 index、重复库和 hdiutil 弃用提示。
- 按 HTML 引用去重并追踪新包的静态和动态导入。相较 alpha.437，阅读窗静态脚本从 523,781 增至 524,028 字节，主窗从 2,645,750 增至 2,646,022。两端使用同一份 131,830 字节的动态 Worker，主窗另有 104,287 字节的动态 index 脚本，与 dist 一致。阅读高亮入口的静态依赖检查通过。未测实际启动耗时或内存。
- alpha.438 包内 Bun 隔离 HOME、配置、临时目录，umask 022，运行同一定向命令，148 项通过、4,906 次断言。全量 `bun test` 共 351 文件，2,666 项通过、55 跳过、0 失败，51,528 次断言。

## 普通 WK 代验

- 隔离配置启动解包应用，未开实验选项。通过原生选择器打开 184 字节的 `fixture48h/mix.md`。首块 `TS 示例` 的 type 紫色，Size 与 number 蓝色，中文注释和表情完整。第二块 JavaScript 的 const 紫色、42 橙红色。第三块 TypeScript 的 interface 紫色，User 与 string 蓝色。
- ⇧⌘M 切源码，围栏、原始标记与附加说明可见，块内代码为统一灰色。⌘↓ 后切回编辑，前三块仍有颜色，尾部 tsx 的 `type Size = number;` 单色。全程已保存。
- 点「在阅读窗口打开已保存版本」，纸页主题下四块顺序和着色符合预期。切墨夜，折叠第三块，⌘F 查找 User，仍折叠且显示 1 / 1。点「下一个匹配」自动展开，User 显示浅字棕底，周围关键字、属性、类型名保留语法颜色，末段 tsx 仍为单色。
- ⌘W 返回主窗已保存状态，⌘Q 正常退出，等待命令返回 0，文件 SHA-256 未变。启动日志保留 Bootstrap install failed / FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable。未验安装、未保存阅读快照或自然输入法。无新增集中验收项，离线仍留最终人工。

## 后续

普通主窗及阅读窗有限范围代验通过，独立最终复核已核对版本、包体、夹具、测试和主线实窗记录。下一片 F-048i 核对同一语法包的 JSX 与 TSX 方言，先验证标签和属性的样式与安全文本呈现。长代码、嵌套、其他语言、行号、模块调度、缓存及换行专项仍开放。
