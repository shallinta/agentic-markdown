# F-039am 普通窗口图片缓存计量

> 状态：2027-01-01，alpha.418 已由 Agent 授权代验，独立最终复核通过。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

承接 F-039al。普通窗口只有一个活动编辑视图，每次采样应读到这篇文档当前图片池的保留量、展示量和请求上限。切换、重读或关闭后，旧视图不能给新样本追加费用，也不能注销新视图。沿用连续迭代授权，只在显式开启的主窗解析实验中观测，暂不改变淘汰策略。

## 最小方案

主窗实验实例登记一个可注销的读取函数，按需核对活动文档、编辑会话与视图状态，再读取当前图片插件。沿用分栏的数值口径，传输上限单列。采样不保留图片、路径或旧视图，不在输入和滚动时轮询。

## 最小验收

- 定向检查登记替换、旧注销、迟到请求和同图多处显示，回归分栏与解析实验。
- 正式包隔离普通 WK 依次查看含图文档与纯文本，验证图片加载、双模式、切换、重读、关闭和零标签时的数值。关闭实验后用同包回归普通图片显示。

## 继承约束检查

- F-002 保持联网，只用本地夹具，最终离线由用户集中确认。
- 中文与外观沿用现有中文采样面板和主题。
- 命令与键盘沿用已有入口与快捷键。
- 安全与日志只向面板提供数值，不新增正文、资源地址或授权信息输出。

## 实现与自动验证

- [主窗实验](../../apps/desktop/src/client/parser-reuse-sample.ts)按窗口持有一个[计量入口](../../apps/desktop/src/client/editor-cache-snapshot.ts)。[编辑器](../../apps/desktop/src/components/memory-editor.tsx)挂载时登记，按次读取当前插件，旧挂载只可注销自己。[图片插件](../../apps/desktop/src/client/editing-images.ts)销毁后不再提供数值。分栏沿用共享池，普通窗口不开实验时不登记。
- 源码与包内 Bun 执行 `bun test apps/desktop/src/client/{editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts`，各 239 项通过，2,922 次断言。覆盖相同读取函数重复挂载、旧池迟到、去重展示、关闭和不同实验实例。独立代码复核使用 alpha.417 的 Bun 加载本轮源码，32 项通过，256 次断言。
- 五个修改的客户端 TS 文件与版本文件通过 Prettier，全仓 `bun run typecheck` 通过。首次 `bun run lint` 报测试回调缺少 await，改为显式返回 Promise。第二次与打包重叠，命中 .cottontail-tmp 中的构建辅助脚本。构建完成后确认临时目录已消失，全仓 Lint 通过，未改忽略规则。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源码、更新清单和解包版本均为 0.1.0-alpha.418，标识 `2wvda1g4wifdo`，压缩包 SHA-256 为 `09a36e3c32fd1e7cd481dbef85ecda8bd20b23c389fbeb8197d6c209ad938740`。保留分块、未读字段、重复链接库及打包工具弃用提示。

## 实际 WK 窗口代验

2027-01-01，Agent 使用同包、两个隔离的 HOME、TMPDIR 和 AGENTIC_MARKDOWN_HOME。系统选择器分别加入 [F-039al](F-039al-shared-image-parser-budget.md) 的 fixture39al。开启 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace`，先后双击 draft.md 与 image.md，每步点击「采样缓存」读取窗口数值。单位为估算字节，预留和在途上限在这些抽点均为 0。

| 操作 | 活动解析 | 图片保留 | 图片展示 | 后台独占 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: |
| image.md 文首 | 19,448 | 0 | 0 | 42,000 | 61,448 |
| ⌘End，出现青绿色图片和「图片后文」 | 19,448 | 12,589,120 | 12,558,336 | 42,000 | 25,208,904 |
| ⇧⌘M，源码显示图片引用 | 19,448 | 0 | 0 | 42,000 | 61,448 |
| 切回编辑 | 19,448 | 12,589,120 | 12,558,336 | 42,000 | 25,208,904 |
| 切到 draft.md | 42,000 | 0 | 0 | 19,448 | 61,448 |
| 切回 image.md，再点重新读取，两次读数相同 | 19,448 | 12,589,120 | 12,558,336 | 42,000 | 25,208,904 |
| 关闭 image.md | 42,000 | 0 | 0 | 0 | 42,000 |
| 关闭 draft.md | 0 | 0 | 0 | 0 | 0 |

不开实验时，普通窗口没有采样按钮。打开 image.md 后 ⌘End 可见青绿色图像节点和后文，文档显示已保存。两个窗口均由 ⌘Q 退出，启动器返回 0，三份夹具 SHA-256 未变。两次启动均有安装初始化 FileNotFound 提示，实验实例另有一条 IMKCFRunLoopWakeUpReliable 日志。

## 包内全量与复跑

包内 Bun 1.4.0 运行 `bun test`，首轮 2,608 通过、55 跳过、1 失败。文档服务测试创建同名硬链接后，使用原句柄重读返回 FILE_CHANGED，见 [index.test.ts](../../apps/desktop/src/bun/documents/index.test.ts) 第 80 行。新隔离目录运行 `bun test apps/desktop/src/bun/documents/index.test.ts --rerun-each 10`，110 项通过，530 次断言。原因未确定，登记 FINAL-ISSUE-010，未改读取校验和测试断言。同包第二次全量 2,609 通过、55 跳过、0 失败，共 50,238 次断言，耗时 93.37 秒。

## 结论和后续

主窗实验下切换、重读与关闭的图片计量符合预期。实窗最高样本超过分栏实验的 24 MiB 软预算 43,080 字节，其中后台解析 42,000 字节。F-039an 接续普通窗口实验的剩余额度计算和后台回收。读数仅表示逻辑计量，实际堆回收与默认策略仍由 F-039 和 OBL-024 承接。无新增用户操作项，最终离线集中人工确认。
