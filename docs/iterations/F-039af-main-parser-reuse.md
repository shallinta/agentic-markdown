# F-039af 普通主窗口切换标签时复用解析结果

> 状态：2027-01-01，alpha.410 同包三组普通窗口代验和独立最终复核通过。全量仅既有 FINAL-ISSUE-002 超时。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-039ae](F-039ae-main-parser-ownership.md)。在普通主窗口对照两种情况，切走立即暂停解析，或在预算内保留短文的语法树和结构索引。核对再次显示时是否使用原对象，超额时能否释放后台解析，切换后草稿和撤销是否仍独立。

## 最小方案

只在打包主窗口显式设置实验环境变量时显示采样入口。基线与保留两组沿用普通窗口的编辑器、文件权限、输入规则和后台任务。复用已有的弱引用计数和手动采样，普通窗口只统计树与结构索引。默认启动不启用实验。

## 最小验收

- 定向核对开关、估算范围、重挂和后台回收。用同一包在两组真实 WK 主窗口中反复切换相同文档，对照树与索引的复用次数、后台字节和草稿。压力下核对超额释放、撤销和切回重建。
- 无开关再启动一次，确认没有采样入口且普通打开可用。

## 继承约束检查

- F-002 只用本地合成文档，保持联网，最终离线留人工。
- 中文与外观沿用窗口主题和既有控件，检查采样输出及中文草稿。
- 命令与键盘沿用编辑器撤销、标签切换、退出和可聚焦的原生采样按钮。
- 安全与日志只显示汇总数字，开关限定固定值，核对夹具摘要。

## 实现与自动验证

- [主窗口预加载](../../apps/desktop/src/bun/app/window.ts)只接受环境变量 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB` 的两个固定值。在打包页面且未开启 PERF_LAB 时，`baseline` 仅采样，`retain` 额外分配既有 1 MiB 解析软预算。其他情况不注入。未更改常规 Worker 配置。
- [工作区](../../apps/desktop/src/components/document-service-panel.tsx)在创建控制器时确定选项。采样器随窗口存在，只用弱引用比较同一文档会话上次卸载和本次挂载时的对象。[采样按钮](../../apps/desktop/src/components/editor-cache-probe.tsx)按需显示解析的逻辑字节和累计命中数，普通窗口不推算图片池。分栏实验继续显示共享图片池数据。
- [开关和计数器测试](../../apps/desktop/src/client/parser-reuse-sample.test.ts)与[采样测试](../../apps/desktop/src/client/editor-cache-snapshot.test.ts)覆盖非法值、窗口间隔离、无图片池时的估算和跨文档共享树。独立代码复核用 alpha.409 包内 Bun 加载当前源码，44 项、529 次断言通过。另核对 48 组预加载条件，控制器模拟六次重挂，基线组树和索引均为 0/6，保留组均为 6/6。
- `bun run typecheck`、`bun run lint`、采样模块及测试、采样组件和版本文件的 Prettier 检查通过。
- macOS arm64，Rust 1.90.0，目标 `aarch64-apple-darwin`。执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功，源码、解包应用与更新清单版本均为 0.1.0-alpha.410。应用和清单标识 `smkb3c5uzidb`。tar.zst 的 SHA-256 为 `26e5bf5041fb27909c2fbde6a114bd72695fdbea0254a21d5ef4f087e135840d`。构建仍有分块大小、未用字段、重复链接库与 hdiutil 等警告。
- 源码和同包 Bun 分别执行 `bun test apps/desktop/src/client/{async-markdown,heading-structure,editor-cache-snapshot,shared-editing-image-budget,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,real-document-region-lab}.test.ts apps/desktop/src/components/standalone-removal-recovery.test.ts`，各 228 项通过，7,020 次断言。
- 包内 `bun test` 全量 2,580 通过、55 跳过、1 失败。FINAL-ISSUE-002 的 50,000 空格用例耗时 18,568.54 ms，超出 5 秒。原时限下单跑 callout-query.test.ts 96 项通过，该项 2,486.04 ms。与 parser-retention-lab、parser-reuse-sample、editor-cache-snapshot 三个测试文件组合复跑 122 项通过，该项 2,522.91 ms。全量失败保留。

## 真实 WK 窗口代验

用同一包启动三次，分别隔离用户目录、临时目录和应用数据，不开 PERF_LAB。均用原生选择器授权同一夹具目录 fixture39af。日志均有安装初始化 FileNotFound 提示，三次均正常进入主窗口并用 ⌘Q 退出，启动器返回 0。每组退出后检查 green.md、green.png、blue.md 的 SHA-256，文件均未变化。基线组另有一次 IMKCFRunLoopWakeUpReliable 通信报错，未观察到操作失败。本轮中文用粘贴输入，未测试输入法候选。

两组实验均双击 green.md，在文末粘贴「甲标记」后双击 blue.md。从 blue 开始点标签往返三轮，每次切回 green 都能看到草稿，切到 blue 只显示第二篇正文。最后停在 blue 点击「采样缓存」。

| 组别 | 树复用 | 索引复用 | 活动篇字节 | 后台独占字节 | 合计字节 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 切走暂停 | 0/6 | 0/6 | 776 | 0 | 776 |
| 保留解析 | 6/6 | 6/6 | 776 | 2,144 | 2,920 |

- 基线组切回 green 后图片和草稿仍在，⌘Z 回到保存基线。
- 保留组在 blue 文末粘贴 1,600 组 `# a\nx\n`，两篇均为未保存。不切换，静置后采样，活动树 994,400 字节、结构索引 115,384 字节，合计 1,109,784 字节，后台树和索引均为 0。一次 ⌘Z 恢复 blue，活动篇回到 776 字节，后台仍为 0。
- 切回 green，图片和甲标记仍在，树和索引均为 6/7，后台 blue 占 776 字节。⌘Z 撤销甲标记后两篇均与保存基线一致。再切回 blue，两项复用均为 7/8，后台 2,144 字节。
- 默认组不设置环境变量，欢迎页和打开两篇文档后均无采样入口。green → blue → green 往返后绿色图片正常，两篇均已保存。

本轮无新增人工验收项。复用次数反映对象身份，估算字节只覆盖树与结构索引。下一片 F-039ag 在同包普通窗口对照标签切换耗时，区分控制器、视图重新挂载和后续帧。默认启用、统一配额、实际堆回收与最终离线仍开放。
