# F-048v Go 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.472（d36787e），alpha.473 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-16、S-16a 承接 [F-048u](F-048u-shell-fences.md)。编辑模式和独立阅读窗对标注 go 或 golang 的顶层闭合短代码块提供基础语法高亮，忽略英文大小写，允许附带说明。源码模式保留原始围栏。

## 最小方案

固定 @lezer/go 1.0.1，两个别名共用独立的本地后台模块。沿用按视口加载、区间校验、批次额度与单语言失败回退。检查换行差异并保留读窗的原文位置。F-048 无直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

对照语法树着色与原文区间，覆盖三种换行、中文、表情、原始字符串和未完成输入。核对按需分包及许可。普通 WK 验证编辑与源码往返、阅读窗双主题、复制及折叠。缺包副本验证 Go 单独回退，退出后比对文档摘要。

## 继承约束检查

- F-002 使用本地语法和自建夹具，保持联网，离线留集中验收。
- 中文与外观核对中文注释、字符串、表情和两种阅读主题。
- 命令与键盘沿用模式切换、复制、查找和关闭。
- 安全与日志不编译或运行文档代码，不新增正文日志和在线语法加载。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)为两个标记注册同一个 [Go 后台线程](../../apps/desktop/src/client/go-fence.worker.ts)。@lezer/go 1.0.1 复用锁文件内的 Lezer 依赖。[MIT 声明](../../apps/desktop/src/mainview/public/assets/licenses/lezer-go.txt)随包保留。
- 对照不同换行时，默认语法会把单 CR 后的函数当成上行注释的一部分，也会把 CRLF 中的 CR 算进注释。[Go 配置](../../apps/desktop/src/client/go-grammar.ts)沿用 F-048u 的 needsLF 处理，只归一解析副本，着色区间仍指向原文。现有单块 2,048 个 UTF-16 码元、每批四块共 4,096 个码元的上限不变。
- [真实 Worker 测试](../../apps/desktop/src/client/fence-batches.test.ts)对照原始 Lezer 高亮，包含泛型、字符、残缺输入和密集表达式。另验 LF、CR、CRLF 与混合换行中注释、跨行原始字符串和后续声明的精确切片。[模拟编辑视图](../../apps/desktop/src/client/fence-language-lab.test.ts)验证乱序回复、切源码清除和模块计数。[模拟阅读视口](../../apps/desktop/src/client/reader-fences.test.ts)验证两个别名共同重试，JS 独立返回。
- 独立代码复核通过，2,160 组别名与围栏、3,000 组原文位置对照均无偏差。真实 Worker 核对单 CR 注释、跨行字符串和码元上限。模拟缺失 Go 模块时重试有界，旁边的 JSON 正常返回且未重复提交。
- `bun install --ignore-scripts --frozen-lockfile`、`bun run check:lockfile`、Prettier、`bun run typecheck` 和 `bun run lint` 通过。开发机 Bun 1.3.14 定向运行 52 个文件，538 项通过、11,199 次断言。
- 包内 Bun 1.4.0 定向同样通过 538 项。全量 357 个文件，2,792 项通过、55 项跳过、0 项失败，53,628 次断言，用时 101.73 秒。

## 构建与分包

macOS arm64，Rust 1.90.0，隔离 Cargo 目录，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。alpha.473 包与更新记录的构建标识均为 `1sk44cdwvjkmk`，tar.zst 的 SHA-256 为 `45235c6b08e2e949f8a7cc1b79686dffab73b6dcbe402134d07764adc580bdd8`。构建保留 Browserslist、静态资源、分块、Rust 未用字段、重复链接及 hdiutil 提示。

按两个 HTML 入口分别递归统计去重后的未压缩静态脚本。对比 alpha.472，主窗从 2,662,645 增至 2,662,841 字节，阅读窗从 540,895 增至 541,083 字节。八个代码高亮后台脚本独立分包，Go 占 81,770 字节，未计入静态入口。核对的脚本与构建输出逐字节相同，包内许可与依赖原文一致。未测启动耗时或堆占用。

## 真实窗口代验

自建 go.md 使用 UTF-8，每行以 CRLF 结束，仅 `// 中文🙂` 之后用单个 CR。末行保留换行，259 字节，SHA-256 为 `d790064cc3b867de8f702b7302e91fcb61d988aad68c5e7b17c71faec3d6115f`。

````markdown
# Go 对照

  ~~~Go 示例
  package main
  // 中文🙂
  func main() { println("茶") }
  ~~~

~~~js
const ok = 42;
~~~

~~~GoLang
type 茶 struct { N int }
var s = `第一行
第二行`
const n = 42
~~~

~~~go.mod
module example
~~~
````

1. 普通 WK 通过系统选择器打开样本。首块 package 和 func 为紫色，中文注释灰色，下一行函数名为蓝色，字符串绿色。相邻 JS 正常。滚动后 GoLang 的原始字符串两行均为绿色，后续数字为橙色。go.mod 中的 module example 保持单色。⌘⇧M 切至源码可见原始围栏与说明，再切回编辑仍为已保存。
2. 独立阅读窗的纸页主题显示 Go 三行、GoLang 四行，中文注释未影响下一行。复制首块后出现“已复制”。切到墨夜，⌘F 后粘贴，三行正文无围栏和起始缩进，命中 1 / 1。退出查找并折叠首块，JS、GoLang 仍有颜色，go.mod 保持单色。
3. 在独立数据目录启动仅移走 `go-fence.worker-Cp0jrnOm.js` 的同包副本。编辑区可见的 Go 与 GoLang 代码、阅读窗两个完整 Go 块均回到单色，两窗相邻 JS 仍高亮。副本日志有两次该资源的空响应。
4. 两次均关闭阅读窗和已保存标签，确认空主区后正常退出。启动器均返回 0，样本摘要均未变。隔离启动保留安装记录初始化、沙盒扩展和输入法通信提示，未单独验收系统安装或输入法。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 Java 语法和独立分包。长代码、嵌套围栏、语言控件、换行专项、自然候选、读屏和离线继续跟踪。
