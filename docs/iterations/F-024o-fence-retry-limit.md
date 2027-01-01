# F-024o 限制同一代码高亮任务的失败重试

> 状态：2027-01-01，alpha.444 已由 Agent 按授权代验通过，非用户亲验。F-024、F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024n](F-024n-reader-fence-overlap.md) 和[能力登记第 288 条](../product-capability-register.md)。编辑模式和独立阅读窗口遇到持续失败的高亮任务时保留原文，不随滚动反复执行。仍可正常解析的块继续显示颜色。

## 最小方案

按文档版本和代码块标识记录失败，不缓存代码文本。沿用下一次可见需求触发的重试，每类故障允许最多两次重试，以兼容原先两次模块加载失败后恢复的路径。区分加载、后台执行和单块解析，导入成功即清除导入失败计数，单块解析成功才清除该块的后台执行和解析失败计数。无法归属的整组失败只触发拆分，不计入单块失败。取消和迟到不算失败。OBL-014 核对失败、取消和隔离，OBL-022 核对记录范围、释放及请求次数。整体缓存配额和绘制故障另行跟踪。

## 最小验收

- 受控验证模块加载、后台任务故障、非法结果和局部失败。检查进出视口、折叠、其他块、新文档版本及取消。
- 普通 WK 打开混合语法样本，核对编辑窗、阅读窗的正常着色与操作。故障注入与实窗观察分别记录。

## 继承约束检查

- F-002 只用本地合成文件，保持联网，离线留集中验收。
- 中文与外观沿用编辑和阅读配色，核对中文及语法色。
- 命令与键盘沿用折叠、查找和退出操作，无新增命令。
- 安全与日志沿用固定本地模块，不执行代码，失败记录不含正文，不增加日志。

## 实现与受控验证

- [编辑窗口](../../apps/desktop/src/client/fence-language-lab.ts)以 CodeMirror 不可变文档及块起点识别任务。[独立阅读窗口](../../apps/desktop/src/client/reader-fences.ts)在快照内按块编号识别。共用[调度器](../../apps/desktop/src/client/fence-batches.ts)弱引用文档版本，不持有代码、语法树或高亮范围的额外强引用。每个版本仅按模块、失败块位置记录计数和待拆分标记。没有测量释放时间或整体内存上限。
- 受控测试最初发现同模块两块中的一块触发后台异常或非法回执时，整组连续三次失败会让另一块单独显示时也失去颜色。现改为下次需求时逐块串行，单块完整成功才清除其执行与解析失败计数。共享导入的一次失败对同一文档只计一次。连续失败三次的限制按故障类型分别生效。首次无法归属的整组异常只触发拆分。等待中的同组余项不会被同步重试中断。
- 新增[调度测试](../../apps/desktop/src/client/fence-batches.test.ts)、[编辑测试](../../apps/desktop/src/client/fence-language-lab.test.ts)和[阅读测试](../../apps/desktop/src/client/reader-fences.test.ts)，覆盖取消后回执、切换视图、等长修改、临时绘制异常及其他文档加载成功后的复用。独立复核在两窗组件的受控视口复验通过，另核对 25 组失效、3,072 组阅读交错。最后增量独立复验 6 文件 68 项、1,398 次断言通过。
- [后台客户端](../../apps/desktop/src/client/fence-worker-client.ts)仅在当前请求失败时通知调度器。用 alpha.444 包内 Bun 运行源码，替身 Worker 不回复，使用实际默认 5 秒定时器。五轮需求的累计启动和终止数均为 1、2、3、3、3。每轮补发此前所有迟到回执，发布数始终为零。第三次超时起不再接受同任务重试。

## 构建与自动测试

- 初测脚本使用了目标环境不支持的 `Array.at`，另有空函数及类型风格问题，修正后 7 个客户端文件的 Prettier 检查、`bun run typecheck`、`bun run lint` 通过。
- macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源配置、更新记录及解包版本均为 0.1.0-alpha.444，标识 `209a0gq9z6mnh`。zstd 包 SHA-256 为 `1c94ea22e51dc54638a10e4d122af82dd4a0c474ef1927286a7276c654a639d7`。两份 Worker 分块与 alpha.443 逐字节一致。构建仍提示 Browserslist、CSS 资源、较大分块、Rust 未使用字段、重复链接及 hdiutil 弃用。
- 源码与解包 Bun 分别执行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，各 28 文件 173 项、5,243 次断言通过。包内 Bun 隔离 HOME、应用数据和临时目录，umask 022，全量 `bun test` 352 文件，2,691 项通过、55 项跳过、0 失败，51,866 次断言，104.19 秒。

## 普通 WK 代验

- 独立配置经 ⌘O 选择合成文件 `fixture24o/retry.md`，177 字节。编辑模式下 JavaScript 的 first、TypeScript 的 second 和 number 为蓝色，数字 11、22、33 为橙红色，JSON 的中文字符串为绿色。
- 打开已保存版本的独立阅读窗，纸页主题下折叠 TypeScript，JavaScript 及 JSON 仍着色。切到墨夜，⌘F 搜索 `second`，折叠时显示 1 / 1。点击下一个匹配后展开，命中浅字棕底，旁边的 number、22 和其余两块仍有语法色。
- ⌘W 返回主窗，状态仍为已保存。⌘Q 正常退出，启动命令返回 0。夹具 SHA-256 复核不变。保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示。普通窗口未注入故障，失败次数由受控测试验证。离线留最终集中验收。

## 后续

独立最终复核通过，已核对版本、包摘要、两份 Worker、测试结果、超时记录、夹具及主线实窗记录。F-024p 接续独立阅读窗的绘制异常，包括创建文字范围和注册高亮时持续失败的隔离。OBL-014、OBL-022 继续开放。
