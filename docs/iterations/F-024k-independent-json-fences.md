# F-024k JSON 代码块独立按需加载

> 状态：2027-01-01，alpha.440 已由 Agent 按授权代验通过，非用户亲验。F-024、F-048 仍开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-048i](F-048i-jsx-tsx-fences.md)。普通编辑和独立阅读窗口按可见代码块分别加载 JSON 与 JavaScript 系列语法。只识别完整的 json 标记，忽略英文大小写。单个语法包不可用时，对应代码保持原文，其他语法仍能着色。

## 最小方案

沿用已确认的 S-16 和 S-16a，固定本地 @lezer/json 与独立 Worker 入口。先套用原来的整批上限，再按语法分组，分别交付颜色并保留原顺序。OBL-014 仅验证两个模块独立加载、取消与过期隔离。OBL-022 仅验证同窗加载复用、退出释放与包体变化。完整调度、配额和淘汰后续承接。

## 最小验收

- 自动核对真实 JSON 解析与样式、独立加载、混排、失败、取消及预算。检查构建产物中两份语法的依赖边界。
- 普通 WK 用合成文档核对两个窗口的混排、源码往返、查找和折叠。移出隔离副本的 JSON 模块，核对原文和相邻代码，正常退出后检查摘要。

## 继承约束检查

- F-002 使用本地资源，保持联网，离线留最终人工。
- 中文与外观检查中文键值、表情与两种阅读主题。
- 命令与键盘沿用查找、模式切换和正常退出。
- 安全与日志仅加载固定模块，不执行代码，不记录正文。

## 实现和自动验证

- [语言入口](../../apps/desktop/src/client/fence-language.ts)分开动态导入 JSON 和 JavaScript 系列的 Worker。固定 `@lezer/json@1.0.3`，Bun 同步更新锁文件中的桌面包版本。冻结安装及 `bun run check:lockfile` 通过。
- [批次调度](../../apps/desktop/src/client/fence-batches.ts)先检查整批最多 4 块、单块 2,048、合计 4,096 个 UTF-16 单元，再分组。每窗复用模块工厂，视图各自管理请求和 Worker。按原位置逐组交付，取消时撤掉等待回调。独立阅读沿用文字高亮，编辑沿用 CodeMirror 装饰。
- 源码 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx` 首轮编辑器模拟失败。原模拟只显示 JSON 围栏语言标记处的偏移，改用完整视口并核对两个返回结果。修正后 155 项通过。
- 首次独立复核跑了 50 项、1,199 次断言，另用两视图和真实 Worker 对照 16 批 64 块。发现翻页或组合输入结束后，先返回的语法结果会清掉另一组仍有效的颜色。[编辑着色](../../apps/desktop/src/client/fence-colors.ts)改为只保留尚未返回且仍有效的装饰，明确失败的块清除颜色。补测两种返回顺序及模拟组合输入。复核重跑 6 文件 52 项通过、1,211 次断言，另有 20 组顺序、编辑、视口收缩和迟到结果对照通过。
- 修复后源码和包内 Bun 的定向测试分别为 28 文件、157 项通过、5,056 次断言。15 个客户端文件的 Prettier、`bun run typecheck` 及 `bun run lint` 通过。包内 Bun 用独立 HOME、应用配置及临时目录，umask 022，全量 `bun test` 共 352 文件，2,675 项通过、55 跳过、0 失败、51,678 次断言。

## 构建和依赖

- macOS arm64、Rust 1.90 下执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包配置、更新清单和解包版本一致，均为 `0.1.0-alpha.440`。构建标识 `3opbewt1fs7rm`，zstd 文件 SHA-256 为 `5227856788a4061e077e6c0c28d9f4dc12d391d5084444b5cb4c3fb3f4add21f`。保留大分包、Browserslist、CSS 的 evil 引用、Rust 未用字段 index、重复库和 hdiutil 弃用提示。
- 按 HTML 引用去重并追踪静态导入，相较 alpha.439，阅读窗静态脚本从 524,167 增至 525,247 字节，主窗从 2,646,161 增至 2,647,827 字节。两窗分别动态加载 JSON 的 54,851 字节及脚本系列的 132,146 字节。主窗另有动态 index 脚本 104,287 字节，均与 dist 字节一致。初次检查误以为内联内容是 Base64，实际为字符串。两份 Worker 中仅 JSON 含 JsonText，仅脚本系列含 VariableDeclaration。未测启动耗时或内存。

## 普通 WK 代验

- Agent 使用隔离配置启动未签名解包应用，未开实验开关。原生选择器打开 187 字节的合成文档 `fixture24k/colors.md`。⇧⌘M 切源码，看到围栏、JsOn 示例和单色代码。⌘↓ 后切回编辑，第一块键名蓝色、中文字符串绿色、表情完整，42 和 true 为橙红色。第二块 TSX 的 const 紫色，Card 蓝色，7 橙红色。第三块 JSON 数组的 null 紫色，末块 jsonx 单色。
- 打开已保存版本的独立阅读窗，纸页主题的顺序和颜色与编辑一致。切墨夜、折叠第一块，用 ⌘F 查找「你好」，折叠时显示 1 / 1。点「下一个匹配」自动展开，中文命中浅字棕底，表情及周边着色保留。
- 另复制同包到独立目录，仅移出 `json-fence.worker-B7OujTT3.js`，逐文件比对只有这一处差异。重新绑定副本窗口后用同一夹具核对编辑和独立阅读，JSON 两块均显示单色原文，TSX 仍有颜色。副本日志两次报告对应脚本 URL 的 empty response。
- 两次均用 ⌘W 返回已保存主窗、⌘Q 退出，等待命令返回 0，夹具 SHA-256 保持 `b0ba63a09d141bfdc9602d9006ac3d9a5926062ea427b5d1aebb9cbe79c62b25`。两次启动日志仍有 Bootstrap install failed / FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable。未实测安装、自然输入法及未保存快照。本片无新增集中验收，离线留最终人工。

## 后续

本片范围内独立最终复核通过，已核对版本、包体、测试、故障副本、夹具摘要和主线实窗记录。下一片 F-024l 验证连续滚动和切换文档时语法 Worker 的复用与释放。跨模块调度与总量、长代码、行号、嵌套和更多语言仍开放。
