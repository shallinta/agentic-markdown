# F-024p 独立阅读窗代码高亮绘制失败隔离

> 状态：2027-01-01 开始，2027-01-02 alpha.445 已由 Agent 按授权代验通过，非用户亲验。F-024、F-048 仍开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024o](F-024o-fence-retry-limit.md) 与[能力登记第 288 条](../product-capability-register.md)。阅读时，某块代码的文字范围或某种语法颜色无法显示，保留原文、其他正常高亮和查找结果。反复滚动或折叠不应让持续失败的绘制反复触发后台解析。

## 最小方案

将解析和绘制的重试分开。保留当前批次中绘制重试所需的结果，移出、折叠、快照失效或关闭时释放。对同一快照的同一失败任务，沿用首次尝试和最多两次后续重试。OBL-014 核对局部失败和过期结果，OBL-022 核对缓存范围、请求数及释放。整体配额和跨批次的在途调度仍开放。

## 最小验收

- 受控注入文字范围创建和高亮注册异常，验证邻块、其他颜色、查找优先级、临时故障恢复、持续故障停止及失效清理。
- 普通 WK 打开含中文与多种语法的文件，在独立阅读窗核对折叠、查找定位、主题切换和退出。窗口观察和故障注入分别记录。

## 继承约束检查

- F-002 仅使用本地合成文件，保持网络连接，离线留集中验收。
- 中文与外观核对中文代码及纸页与墨夜配色。
- 命令与键盘沿用现有阅读查找与关闭入口，无新增命令。
- 安全与日志不执行文档代码，不增加正文日志，仍按受控节点和固定颜色名注册。

## 实现与受控验证

- [独立阅读窗](../../apps/desktop/src/client/reader-fences.ts)为最多四个可见代码块各保留一个编号，五种[语法颜色](../../apps/desktop/src/mainview/reader.css)分别注册，优先级低于查找。文字范围创建失败时，整块暂时保留原文，重试只用这一块的解析结果。构造或注册高亮失败时，只保留该颜色待重试的范围。同一快照、同一块按文字范围或各颜色分别计数，连续三次失败停止。移出视口后释放范围，重新进入时仍有正常颜色的代码块会重新解析，已连续失败的颜色不再尝试。
- [共享调度器](../../apps/desktop/src/client/fence-batches.ts)只负责解析重试。[阅读测试](../../apps/desktop/src/client/reader-fences.test.ts)受控注入文字范围、构造、注册及写入后抛错，覆盖全部 20 个颜色名称、同色邻块、查找优先级、重入和清理。[调度测试](../../apps/desktop/src/client/fence-batches.test.ts)同步核对解析重试。首轮 lint 发现导入顺序和 Map 推断问题，均已修复。
- 独立复核用模拟注册器复现同名高亮覆盖、注册中关闭仍继续写入、清理时视口变化误删保留项或误取消新任务。注册前核对同名项，写入后核对范围归属和快照。清理前先取消旧任务，若同步触发新一轮刷新，完成本块清理后停止旧操作。这些故障均由受控测试触发。视口批次改变时，在释放前让旧批次失效。删除期间同步返回原视口，只补发刚释放的一块。独立代码复核通过，74 项、1,220 次断言，以及 36 组重试和 7,168 组视口与异步对照通过。

## 构建与自动测试

- 4 个改动的 TypeScript 文件及 CSS 改动段落通过 Prettier 检查，`bun run typecheck`、`bun run lint` 通过。
- macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源配置、更新记录及解包版本均为 0.1.0-alpha.445，标识 `3sez9rt1fc69y`。zstd 包 SHA-256 为 `3115803049079c6a3286923b6b3d87ff5a4fce6dfb07faa68ba454d4d1f37aa9`。两份围栏解析 Worker 与 alpha.444 逐字节相同。保留 Browserslist、CSS 资源、较大分块、Rust 未使用字段、重复链接及 hdiutil 弃用提示。
- 源码与包内 Bun 分别执行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，各 28 文件、182 项、5,351 次断言通过。包内 Bun 使用独立 HOME、应用数据和临时目录，umask 022，全量 `bun test` 共 352 文件、2,700 项通过、55 项跳过、0 失败，51,973 次断言，102.77 秒。

## 普通 WK 代验

- 以独立配置启动解包版本，通过 ⌘O 打开合成样本 `fixture24p/paint.md`，165 字节。打开已保存版本的独立阅读窗，纸页主题的四个代码块同时着色。两处 JavaScript 的 first、last 和 TypeScript 的 second、number 为蓝色，11、22、33、44 为橙红色，JSON 字符串“保留”为绿色，末段注释为灰色。
- 折叠第二块 TypeScript，其他三块仍显示。切换到墨夜主题，⌘F 查找 `second`，尚未展开时计数为 1 / 1。点击下一个匹配，第二块展开，命中为浅字棕底，旁边的 number、22 和其余三块保留语法色。
- ⌘W 后主窗口仍显示已保存。⌘Q 正常退出，启动命令返回 0，样本 SHA-256 不变。保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。实窗未注入故障。离线留最终集中验收。

## 后续

独立最终复核通过，已核对版本、包摘要、两份 Worker、测试结果、夹具及主线实窗记录。F-024q 先核对视口变化时仍有需求的在途模块是否重复请求。多模块调度、整体配额及内存观测仍由 OBL-014、OBL-022 跟踪。
