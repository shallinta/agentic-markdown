# F-018k 消除硬换行判断对连续空格的重复扫描

> 状态：2027-01-01，alpha.416 普通 WK 代验及独立最终复核通过。FINAL-ISSUE-002 已修复。F-018 和 OBL-003 保持开放。

<!-- obligations: OBL-003 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-039ak](F-039ak-parser-publication-check.md) 定位到 FINAL-ISSUE-002 的主要耗时。长串空格后跟普通正文时，编辑解析器会在每个空格处重复检查剩余空格，导致 50,000 空格用例超时。减少重复工作，保留已有硬换行、普通空格及光标触及时的标记显隐。

## 最小方案

只在本项目的 Lezer 配置中替换同名 HardBreak 行内规则。连续 ASCII 空格只从首个空格向前扫描一次，保留两个以上空格或反斜杠紧跟 LF 时的节点范围。沿用既有规则顺序和类型，不改正文、规范阅读解析、长行保护、测试时限或依赖版本。OBL-003 只承接长行解析成本，传输、内存及完整大文档保护余项继续登记。

## 最小验收

- 对照当前固定版本的原规则，比较节点位置、空格与转义、容器和局部编辑。覆盖长串空格后跟文字、换行和文末，并核对扫描量。
- 包内 Bun 按原时限复跑 callout-query 单文件、此前失败的五文件组合及全量。保留失败与复跑记录。
- 用普通 WK 打开含 50,000 空格的本地合成文档，核对首尾、普通硬换行的编辑与源码切换、修改、撤销、切换标签和正常退出。

## 继承约束检查

- F-002 保持联网，只读本地夹具，最终离线留集中人工。
- 中文与外观不新增控件，检查中文正文、原有编辑和源码呈现。
- 命令与键盘沿用模式切换、撤销与退出命令，实窗回归。
- 安全与日志不新增日志或授权，核对测试文件摘要未变。

## 实现与定向检查

[编辑语法](../../apps/desktop/src/client/markdown-grammar.ts)用同名配置替换固定版 @lezer/markdown 1.7.2 的 HardBreak 判断，用公开的行内上下文创建原类型节点。仅在连续空格起点向后查找 LF，若没有匹配，后续空格直接返回未命中，其他行内规则仍能处理这些位置。反斜杠前的转义仍按已有优先级处理。没有修改依赖文件或规范阅读解析器。

[新增测试](../../apps/desktop/src/client/markdown-grammar.test.ts)逐一比较 130 个输入与原 CommonMark 解析树的节点名称和范围，验证 50,000 空格在非零偏移下的四种结尾，统计连续 512 空格的行内字符访问次数，并对照 BOM 和文档头之后六次增量编辑与全新解析。只约束扫描工作量，不设机器耗时门槛。

独立代码复核用 alpha.415 包内 Bun 加载本轮源码。保留其他扩展，仅换回上游 HardBreak 对照，53,581 组行内结果及 6,925 组含 BOM、文档头的整树节点与偏移一致。连续 512、1,024 个空格后跟正文，字符读取次数分别从 132,354、526,850 降到 1,539、3,075。新规则下 50,000、100,000 空格分别读取 150,003、300,003 次。此结论仅适用于这段空格扫描。现有规则不会只消耗同一空格串的部分前缀，若将来引入此类行内扩展需重新核对边界。

## 构建与自动验证

- 源码与包内 Bun 分别执行 `bun test apps/desktop/src/client/{markdown-grammar,hard-break-presentation,callout-query,callout-extension,callout-presentation,callout-summary-worker,canonical-markdown,bom-aware-parser,frontmatter-parser,long-line-protection,async-markdown,async-markdown-integration,markdown-cache-cost,markdown-tree-inventory}.test.ts`，各 174 项通过，6,274 次断言。修改的语法文件、测试和版本文件通过 Prettier 检查，`bun run typecheck` 和 `bun run lint` 通过。
- macOS arm64，Rust 1.90.0，目标 `aarch64-apple-darwin`。执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功，源码、解包应用和更新清单均为 0.1.0-alpha.416。清单和应用构建标识均为 `5xqab4z4h69o`，压缩包 SHA-256 为 `ce54bc0acb3b9a4fe9caa15bcd2dde751522faa6669b138b3b8434783a8c76f2`。
- 使用新包 Bun，沿用原 5 秒时限。单跑 `apps/desktop/src/client/callout-query.test.ts` 两次各 96 项通过，长空白用例 12.97 和 13.21 ms。复跑 `bun test apps/desktop/src/client/{callout-query,tab-switch-timing,parser-retention-lab,parser-reuse-sample,editor-cache-snapshot}.test.ts` 两次各 141 项通过，长空白 16.86 和 29.84 ms。
- 包内全量 `bun test` 共 346 个文件，2,604 项通过，55 跳过，0 失败，50,192 次断言。长空白用例上轮全量为 18,284.97 ms，本轮 15.80 ms。未改变该测试、时限或跳过规则。该用例包含创建编辑状态和另行构建语法树等多个步骤，耗时不能换算为应用打开文件所需的时间。

## 真实 WK 窗口代验

2027-01-01，Agent 使用解包应用，隔离用户目录、临时目录和应用数据，未启用性能或缓存实验。启动日志有安装初始化 FileNotFound，正常进入普通窗口。用原生选择器加入合成测试目录，打开 long.md（50,124 字节，LF）。文件开头为中文标题、行尾反斜杠、行尾两个 ASCII 空格和普通空格示例，之后是 `> [!NOTE]` 以及下一行的 `> `、50,000 个空格和 x，末段为「文末标记」。

1. 初次打开先见反斜杠原文，解析完成后两个硬换行标记均隐藏，各自的「下一行」仍独立显示。⌘⇧M 切到源码后读到行尾反斜杠和两个空格，切回编辑后恢复隐藏，保存基线不变。
2. ⌘End 到达文末，粘贴「临时验证」后显示未保存。双击 small.md（54 字节），短文已保存，长文仍未保存。切回 long.md 确认「文末标记临时验证」仍在，⌘Z 一次恢复「文末标记」及已保存基线。
3. ⌘Q 正常退出，启动器返回 0。两篇文件 SHA-256 均与启动前相同。

## 结论与接续

FINAL-ISSUE-002 对应的连续空格重复扫描已修复。依据包括访问次数、与原规则的差异对照、此前失败组合复跑和全量结果。旧测试组合间耗时波动的运行时原因仍未知，不声称解决所有极端 Markdown 输入的耗时问题。无新增用户验收项，离线仍留最终人工。下一片 F-039al 接续图片和解析缓存的总量约束。
