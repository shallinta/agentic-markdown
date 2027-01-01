# F-039au 多文档源码高亮的持有与释放

> 状态：2027-01-01，alpha.423 已由 Agent 代验，独立代码和最终交付复核通过。F-039 和 OBL-024 仍开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-039at](F-039at-main-image-inflight.md)。核对 Q-22 涉及的高亮资源。现有 Markdown 源码模式按视图生成着色区间。切换标签时需要区分可暂留的语法树和应随视图销毁的高亮装饰。围栏内部按编程语言着色属于 F-048，未在本轮引入。

## 最小方案

只在显式开启的主窗解析实验中统计当前高亮插件数、区间数、累计创建和销毁次数。计数器按工作区隔离，仅保留数值。插件销毁时清空自身的树引用和装饰。沿用「采样缓存」入口，数量不折算成字节，不改普通窗口的配额和解析策略。

## 最小验收

- 自动验证同时持有、更新替换、重复销毁、跨实验隔离和已有高亮行为。
- 同包 WK 实验窗口打开两篇合成文档，编辑和源码交替，切回后核对着色区间及草稿、撤销，关闭末篇后检查创建与销毁配平。默认窗口回归源码外观与退出。

## 继承约束检查

- F-002 只用本地合成文档，不改变网络，最终离线集中由用户确认。
- 中文与外观沿用中文采样面板和现有主题，核对默认窗口。
- 命令与键盘沿用模式切换、标签操作和采样按钮，不增加快捷键。
- 安全与日志只输出汇总数字，不向统计对象提供路径、正文或视图。

## 实现与自动验证

- [源码着色插件](../../apps/desktop/src/client/source-highlighting.ts)沿用 CodeMirror 的可见区间和长行保护。生成装饰时用局部表复用颜色标记，每次重算替换原区间数。销毁插件时释放计数并改持空树与空装饰。没有清除编辑器自身的语法树或修改文档状态。
- [主窗解析实验](../../apps/desktop/src/client/parser-reuse-sample.ts)每个工作区创建一组计数。[文档控制器](../../apps/desktop/src/client/documents.ts)在新开、重读及恢复时通过 CodeMirror 配置传递计数器。[采样按钮](../../apps/desktop/src/components/editor-cache-probe.tsx)只读取数值快照。默认窗口不登记计数，插件更新不读取装饰数量。
- 开发中首轮格式检查发现新增测试的换行不符，修正后相关高亮、复用、面板及版本文件 Prettier 通过。`bun run typecheck`、`bun run lint` 通过。源码和 alpha.423 包内 Bun 分别执行 `bun test apps/desktop/src/client/{source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 270 项通过，3,353 次断言。包内隔离执行 `bun test`，2,623 项通过、55 跳过、0 失败，50,467 次断言，用时 101.53 秒。
- 独立代码复核用 alpha.422 包内 Bun 加载本轮源码，182 项通过，1,878 次断言。另用实际插件构造探针，区间从 12 变为 2，重复销毁后归零，插件的树和装饰均已置空。另一工作区读数不变，默认路径未读取区间数量。
- macOS arm64，Rust 1.90.0，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。源配置、更新清单及解包版本均为 0.1.0-alpha.423，标识 `251rg3mcjg0ph`，压缩包 SHA-256 为 `775c2b10504e87c189b9de1a3f5aaf1b9225330c231afc6716183a8df78c18ea`。保留既有浏览器数据库、资源路径、分块体积、未读字段、重复链接库及 hdiutil 弃用告警。

## 真实 WK 窗口代验

2027-01-01，Agent 以独立 HOME、TMPDIR 和应用数据目录分别启动两次。合成夹具沿用 [F-039ac](F-039ac-deferred-parser-budget.md) 的 green.md、green.png 和 blue.md。前者含两处标题、元数据、图片和文本代码围栏，后者含一个标题和正文。用包内 Bun 加载源码，在完整短文区间调用 `sourceColorDecorations`，两篇的预期区间数为 15 和 3，前者文末追加 `**草稿**` 后为 18。这组对照复用同一着色算法。

主窗实验设 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace`，通过系统选择器加入合成目录。各步点击「采样缓存」。合计与后台独占单位为估算字节，高亮实例和区间单列。

| 操作 | 合计 | 后台独占 | 实例 | 区间 | 创建/销毁 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 双击 green.md | 10648 | 0 | 0 | 0 | 0/0 |
| ⇧⌘M 切源码 | 2144 | 0 | 1 | 15 | 1/0 |
| 文末追加粗体草稿 | 2312 | 0 | 1 | 18 | 1/0 |
| 双击 blue.md 进入编辑 | 3088 | 2312 | 0 | 0 | 1/1 |
| 切源码 | 3088 | 2312 | 1 | 3 | 2/1 |
| 重新读取 blue.md | 3088 | 2312 | 1 | 3 | 3/2 |
| 切回 green.md，草稿仍在 | 3088 | 776 | 1 | 18 | 4/3 |
| ⌘Z 一次，恢复已保存 | 2920 | 776 | 1 | 15 | 4/3 |
| ⌘W 关闭 green.md | 776 | 0 | 1 | 3 | 5/4 |
| ⌘W 关闭 blue.md | 0 | 0 | 0 | 0 | 5/5 |

默认启动未显示实验按钮。通过系统选择器打开 green.md，⇧⌘M 后截图可见行号、完整图片引用、标题标记和围栏的不同颜色。再切编辑可见图片控件，⌘W 回到空主区。两次 ⌘Q 后启动等待命令返回 0，三份夹具 SHA-256 均未变化。启动日志保留安装集成 FileNotFound、sandbox_extension_issue_file_to_process 和 IMKCFRunLoopWakeUpReliable 提示，未验安装与输入法。

## 后续

实测只说明插件持有的装饰随视图销毁，无法据此推断 WebKit 堆回收时间。F-039 和 OBL-024 的跨资源总上限、淘汰和实际回收仍开放。下一片 F-024a 先核对 S-16 的围栏语言解析模块能否随本地包独立按需加载，为 F-048 提供前置证据。围栏内部换行设计继续等待，不新增集中验收项。
