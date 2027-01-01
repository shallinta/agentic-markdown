# F-024i 围栏语言注册表与本地按需加载

> 状态：2027-01-01，alpha.434 已按连续迭代授权由 Agent 代验，独立代码及最终交付复核通过。F-024 和 F-048 仍开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024h](F-024h-dense-fence-lines.md)。按 S-16 和 S-16a 先统一实验窗口的 JavaScript 别名和本地解析器入口，避免检测围栏和加载语法各自维护一套语言规则。普通窗口和阅读窗口保持原状。

## 最小方案

固定本地注册项，只按原始信息串的第一个词精确匹配 js 或 javascript，忽略英文大小写。沿用直接加载和后台 Worker 两种实验路径，窗口只选择一种。OBL-014 验证未知语言、并发、失败与失效隔离，OBL-022 验证同窗复用和窗口间状态隔离。多语言调度、配额、正式高亮及阅读接入继续开放。

## 最小验收

- 自动验证别名、超长信息串、伪前缀、惰性加载、失败后重试和过期视图。检查打包后的依赖。
- 真实 WK 用未知语言、两种别名及混合围栏，核对首次加载、复用、切源码与普通窗口。

## 继承约束检查

- F-002 使用本地语法和合成文档，保持联网，离线留最终集中确认。
- 中文与外观沿用中文采样面板和主题，核对普通窗口及中文内容。
- 命令与键盘保留现有切模式与关闭快捷键，实窗回归。
- 安全与日志核对动态导入仅指向固定的本地资源，文档不能指定模块地址，采样不含正文、路径和异常详情。

## 实现与自动验证

- [本地注册表](../../apps/desktop/src/client/fence-language-registry.ts)集中管理名称、别名和两个固定导入入口。直接路径用 CodeMirror `LanguageDescription`，后台路径动态导入内嵌同版本语法的 Worker 工厂。桌面包固定 `@lezer/javascript` 1.5.5。每个实验窗口有自己的在途请求、成功缓存和计数，视图自行管理 Worker 实例和取消。注册表不接收文档中的模块路径。
- [可见围栏扫描](../../apps/desktop/src/client/fence-language-lab.ts)最多读取最长别名再加一个码元，当前为 11。按空格或制表符取首词，对原始信息串匹配，避免把 `javascriptX` 或 `js/path` 当成合法别名。需求撤销后到达的加载结果只供仍有需求的视图使用。已失败的加载在新需求出现时可重试，不承诺底层模块系统重新读取磁盘。
- 首轮 Lint 报告方法脱离对象、拒绝原因类型和语法树字符串转换三处问题。改为绑定对象调用、同步异常直接登记失败、按首子节点名称验证解析。相关文件 Prettier、`bun run typecheck`、`bun run lint` 复跑通过。独立代码复核先用 alpha.433 包内 Bun 加载本轮源码，89 项、2,147 次断言通过，另核对 134,156 组名称与分隔符、256 次并发和失败重试。Lint 修订后独立复跑上述 89 项及别名与并发探针通过。
- 源码与 alpha.434 包内 Bun 分别运行 `bun test apps/desktop/src/client/{fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 314 项通过、4,639 次断言。隔离 HOME、应用数据与临时目录，包内 Bun 用 `umask 022` 运行 `bun test`，350 文件、2,657 通过、55 跳过、0 失败、51,312 次断言。
- 使用本地 Rust 1.90.0 运行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。未签名 macOS arm64 压缩包 SHA-256 为 `a9af05e96080289a2e634c077ca99fdc871dfa69bbbadee587e1bf2efc3c0e36`。源配置、更新清单和解包版本均为 alpha.434，清单与包内标识均为 `3hgc4kwal8qlx`。保留大分块、Rust、重复链接库及镜像命令弃用警告。
- 从包内主窗 HTML 引用出发，用 TypeScript 语法树递归检查静态导入、导出及动态导入。四个静态脚本不含两份动态分包。直接语法模块 `index-DQP-06dQ.js` 104,287 字节，后台模块 `fence-parser.worker-D8Ll733k.js` 131,521 字节，与 dist 各自逐字节一致。两份语法仍占用磁盘。

## 真实 WK 代验

通过系统选择器打开四份合成文档，各窗口使用独立数据区。普通窗口打开 a.md，可见中文代码，⇧⌘M 后仍见 `~~~JS 示例`，未见实验采样按钮，⌘W 返回欢迎页。

完整包分别以 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-lines` 和 `grace` 启动，前者后台着色，后者直接解析并计数。v.md 在 `javascriptX` 和 `js/path` 后留出 150 个段落，再放置 `JS 示例`。b.md 含 `JavaScript` 加制表符和标题、`javascriptX`、`js`。两窗口加载、复用和解析统计一致。表中装饰数仅取后台窗口。

| 操作 | 加载 | 复用 | 解析块 | 码元 / 区间 | 装饰 |
| --- | --- | --- | --- | --- | --- |
| v.md 首屏 | 0 | 0 | 0 | 0 / 0 | 未加载 |
| ⌘↓ 至文末 | 1 | 0 | 1 | 23 / 6 | 6 |
| ⌘↑ 回到文首 | 1 | 0 | 0 | 0 / 0 | 0 |
| 再至文末 | 1 | 1 | 1 | 23 / 6 | 6 |
| 打开 b.md | 1 | 2 | 2 | 17 / 8 | 8 |
| ⇧⌘M 切源码 | 1 | 2 | 0 | 0 / 0 | 0 |
| ⇧⌘M 切回编辑 | 1 | 3 | 2 | 17 / 8 | 8 |

- 后台窗口再打开只有两种未知标记的 u.md，加载 / 复用保持 1 / 3，无需求且装饰归零。⌘W 回 b.md 后为 1 / 4，恢复 8 个装饰。计数指注册表请求，无法推算物理读盘或堆占用。
- 故障验证另用解包副本，移出副本中的后台动态模块，递归比对仅缺这一文件。用 `fence-lines` 打开 a.md，日志出现该本地资源的空响应，面板显示模块失败。正文行首输入 7，看到 `7const known` 和未保存，⌘Z 恢复原文与已保存，加载次数始终为 1。切源码后需求归零，切回编辑后加载次数为 2，模块仍失败，正文完整。恢复成功由自动测试覆盖，未在运行中替换资源。
- 四个窗口均用 ⌘Q 退出，等待命令返回 0，四份夹具 SHA-256 不变。各窗均见安装集成 FileNotFound 和 sandbox_extension_issue_file_to_process 提示，普通窗口和缺少模块的副本另有 IMKCFRunLoopWakeUpReliable 提示。未验安装、深色外观或自然组合输入。

## 结论与接续

两种实验路径按同一别名表工作，失败不妨碍正文编辑。下一片 F-048f 按已确认的 S-16、S-16a 推进普通主窗编辑模式下已验证范围内的 JavaScript 围栏高亮，核对独立于采样实验的按需加载、失效和降级。性能保护不作为永久产品门槛。其他语言、阅读静态高亮、调度与配额仍开放。换行专项保持待定，本轮无新增集中人工项，最终离线仍由用户确认。
