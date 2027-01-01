# F-048i 编辑和独立阅读的 JSX 与 TSX 代码高亮

> 状态：2027-01-01，alpha.439 已由 Agent 按授权代验通过，非用户亲验。F-048、F-024 仍开放。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-048h](F-048h-typescript-fences.md)，按 S-16、S-16a 识别顶层闭合短围栏的 jsx、tsx 标记，忽略英文大小写。高亮标签、属性、表达式和 TSX 类型标注。代码中的元素始终以原文显示。

## 最小方案

复用现有按需加载的 @lezer/javascript 语法包，在每个 Worker 内按块选择方言，首次遇到对应语言时才创建解析器。复用现有样式、上限、位置与失效校验。只给已有代码文本着色，不创建标签或加载其引用，不改变源码模式或原 JavaScript 实验。

## 最小验收

- 对照 Lezer 验证混排、相同文本的方言差异、样式与偏移。核对别名、未知标记、折叠及阅读入口静态依赖。
- 普通 WK 在编辑、源码和阅读窗检查 JSX、TSX 及未知语言。核对中文、标签字面量、查找展开、切换主题和退出后的文件摘要。

## 继承约束检查

- F-002 仅用本地语法，离线留最终集中验收。
- 中文与外观检查中文、表情与阅读主题。
- 命令与键盘沿用模式切换、查找和退出。
- 安全与日志只使用固定语言和样式，不执行代码，不记录正文。

## 实现和自动验证

- [语言识别](../../apps/desktop/src/client/fence-language.ts)沿用原始首词匹配。[协议](../../apps/desktop/src/client/fence-protocol.ts)只接收四个内置标识。[Worker](../../apps/desktop/src/client/fence-parser.worker.ts)用[本地解析器](../../apps/desktop/src/client/fence-grammar.ts)按块选择 JavaScript、TypeScript、JSX 或 TSX，按需配置并在当前 Worker 中复用。维持每批最多 4 块、单块 2,048、整批 4,096 个 UTF-16 单元的限制。
- 源码 `bun test apps/desktop/src/client/{reader-fences,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx` 首轮混排测试有一处失败。同一段带类型标注的 JSX 经不同方言解析后，有两份颜色区间完全相同。换成片段内嵌组件并另起一行写类型别名后，独立 Lezer 对照可区分四种结果。复跑 27 文件共 150 项通过、5,015 次断言，含同一 Worker 正序和逆序的逐区间对照。
- 独立代码复核用 alpha.438 的 Bun 运行本轮源码，5 文件 45 项通过、1,170 次断言。另核对 14 批共 56 块的样式、偏移和解析器复用，非法标识被拒。12 组静态阅读对照中，脚本、图片和 iframe 均保留为转义文本。
- 9 个客户端文件 Prettier、`bun run typecheck`、`bun run lint` 通过。macOS arm64、Rust 1.90 下执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。未签名构建成功，包配置、更新清单和解包版本均为 `0.1.0-alpha.439`，标识 `1ohyil6kweo6y`，zstd 文件 SHA-256 为 `ad73fb282c1bf50b488400a5cdb5987c97234e3140e43708f439caeddc5f39a4`。保留大分包、Browserslist、CSS 的 evil 引用、Rust 未用字段 index、重复库和 hdiutil 弃用提示。
- 按 HTML 引用去重并追踪导入。相较 alpha.438，阅读窗静态脚本从 524,028 增至 524,167 字节，主窗从 2,646,022 增至 2,646,161 字节。两窗均动态引入同一份 131,946 字节的 Worker 脚本，主窗另有 104,287 字节的动态 index 脚本，均与 dist 字节一致。未测实际启动时间和内存。
- 隔离 HOME、应用配置和临时目录，umask 022。alpha.439 包内 Bun 同一定向测试 150 项通过、5,015 次断言。全量 `bun test` 共 351 文件、2,668 项通过、55 跳过、0 失败、51,637 次断言。

## 普通 WK 代验

- Agent 用隔离配置启动 alpha.439 解包应用，未开启实验开关。原生选择器打开 176 字节的 `fixture48i/view.md`。第一块 `JsX 示例` 的 button、title 为蓝色，属性值「你好」为绿色，「点我🙂」完整保留，标签按代码原文呈现。第二块 tsx 的 User、Card、id 为蓝色，42 为橙红色。第三块 js 的 const 为紫色，7 为橙红色。
- ⇧⌘M 切源码，围栏和附加说明可见，代码为统一灰色。⌘↓ 后切回编辑，前三块仍有颜色，末块 tsxx 的相同组件代码为单色。文档保持已保存。
- 在独立阅读窗打开已保存版本。纸页主题的四块顺序和配色与编辑模式一致。切到墨夜，折叠第二块，⌘F 查找 User，仍折叠且显示 1 / 1。点「下一个匹配」展开 TSX，User 浅字棕底，周围语法着色仍在，末块仍单色。
- ⌘W 返回主窗，已保存。⌘Q 正常退出，等待命令返回 0，夹具 SHA-256 未变。启动日志仍有 Bootstrap install failed / FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable。未验安装、未保存快照及自然输入法。本片无新增集中验收项，离线留最终人工。

## 后续

本片范围内独立最终复核通过，已核对版本、包体、测试、夹具摘要和主线实窗记录。下一片 F-024k 先用 JSON 验证第二个语法包的独立按需加载、失败隔离与体积，避免无关文档加载新模块。F-024、F-048 及相关依赖层仍开放，后续继续核对多模块调度、缓存、长代码、嵌套、行号与专项。
