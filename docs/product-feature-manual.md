# 产品功能手册

## 副区高度分配实验（F-034a）

隔离布局实验使用合成文档验证新增占位。每篇至少 33 px；空间不足时提示并保留原布局。这一能力尚未用于普通窗口的真实文档。见[F-034a 迭代](iterations/F-034a-secondary-pane-height-allocation.md)。 实验台也可拖动分隔线，或聚焦后按上下方向键调整相邻两条。见[F-034b 迭代](iterations/F-034b-secondary-pane-divider.md)。

在实验台关闭一篇时，紧邻下方的一篇接收它的高度；关闭末项则交给上方。最后一篇关闭后副区收起，再展开时为空。见[F-034c 迭代](iterations/F-034c-secondary-pane-removal.md)。

实验台可检查当前文档数需要的最低高度。测试恰好容纳时显示占位实测，测试少 1 px 时提示空间不足，原布局保持。见[F-034d 迭代](iterations/F-034d-secondary-pane-minimum-height.md)。

## 显示代码块行号（F-048m）

[F-048m](iterations/F-048m-fence-number-preference.md)（alpha.461，已代验）。在主窗口按 ⌘, 打开「设置 → 通用 → 编辑器」，勾选「代码块行号」。默认关闭，重启保留。编辑模式和已打开的独立阅读窗口会同步更新。源码模式的文档行号和自动换行分别保持原设置。

每个顶层代码围栏从 1 开始编号，空行占号，长行自动换行只显示一个编号。起止标记、引用和列表中的代码块不编号。行号不写入正文，也不参与查找、复制和撤销。

[F-048n](iterations/F-048n-mixed-fence-breaks.md)（alpha.462，已代验）。独立阅读窗会保留缩进代码块中间和首尾的空行，复制正文时也会保留。真实 CRLF 算一次换行。若仍无法核对正文行数，该块不显示编号。

此前的[编辑实验](iterations/F-048k-editing-fence-line-numbers.md)和[阅读实验](iterations/F-048l-reader-fence-line-numbers.md)已改用此设置，旧环境变量不再生效。

## 查看代码块的正文行数（F-048j）

[F-048j](iterations/F-048j-fence-body-lines.md)（alpha.456，已代验）。独立阅读窗在顶层代码围栏的语言名旁显示正文行数。起止标记不计入，空白行计入，长行自动换行后仍算一行。比如两行围栏标记紧挨着时显示「0 行」，中间留一空行时显示「1 行」。折叠后仍可看到行数。逐行编号尚未开放。

## 连续修改一篇文档的代码（F-024ae）

[F-024ae](iterations/F-024ae-fence-edit-bursts.md)（alpha.455，已代验）。在分栏实验中，连续修改主区的 JSON 或副区的脚本，停下后代码会按最新内容着色。按 ⌘Z 撤销后，原内容的颜色随之恢复。其他两篇无需重新点击。普通窗口和独立阅读窗沿用原有行为。

## 同时检查三篇文档的高亮（F-024ad）

[F-024ad](iterations/F-024ad-wk-fence-window-queue.md)（alpha.455，已代验）。仅分栏实验可用。主区显示一篇、副区显示两篇，每篇当前参与高亮的一至两块代码都用 JS 或都用 JSON。等三篇着色完成后点「三篇同时着色」，可看到首批发送量和未取得等待位的文档序号。按主区、副区从上到下编号。点「采样缓存」可确认后续高亮是否完成。普通窗口不显示这些按钮。

## 等待代码高亮的文档（F-024ac）

[F-024ac](iterations/F-024ac-fence-window-queue.md)（alpha.454，已代验）。仅在分栏实验中，几篇文档同时显示代码块时，排队时间不计入解析超时。切换文档后，能在剩余额度内开始的待处理任务优先照顾当前文档。已经开始的着色会继续。普通窗口和独立阅读用法不变。

## 不同文档分别使用脚本和 JSON（F-024ab）

[F-024ab](iterations/F-024ab-fence-window-limit.md)（alpha.452，已代验）。在分栏实验中关闭最后一篇含脚本的文档后，其他文档的 JSON 仍保持高亮。「采样缓存」可分别查看两类线程计数。共享总量限制仅在测试脚本中对照，未改变应用行为。

## 多篇文档的混合代码高亮实验（F-024aa）

[F-024aa](iterations/F-024aa-fence-module-costs.md)（alpha.452，已代验）。分栏实验中，三篇文档可以同时显示 JavaScript 和 JSON 高亮。把一篇压到只剩标题再展开，高亮会自动恢复。关闭一篇，其他文档保持原有颜色。普通窗口和阅读窗口沿用原有行为。

## 三篇同时着色实验（F-024z）

[F-024z](iterations/F-024z-wk-fence-saturation.md)（alpha.452，已代验）。在共享高亮实验里，让主区和副区同时显示三篇各有一个已着色 JavaScript 围栏的文档。点击「三篇同时着色」查看即时发送数与延后序号。序号按主区、副区上篇、副区下篇排列。保持布局不变，再点「采样缓存」核对三篇的着色区间数。两个按钮也可用键盘聚焦并按回车。普通窗口无此入口。

## 多篇代码同时等待高亮（F-024y）

[F-024y](iterations/F-024y-fence-capacity-retry.md)（alpha.451，已代验）。共享高亮实验中，多篇文档同时请求同一种语法时，仍然可见的代码会在队列腾出位置后自动着色，无需再点一次正文。普通窗口和阅读窗口沿用原调度。

## 副区重新展开时的代码高亮（F-024x）

[F-024x](iterations/F-024x-three-visible-fence-views.md)（alpha.450，已代验）。在共享高亮实验中，主区一篇、副区两篇时，聚焦副区分隔线，用方向键将其中一篇压到只剩标题，再反向展开，正文会重新着色。三篇同时请求同一种语法时，最后一篇可能需要点击正文才能显示颜色。此限制在 alpha.450 受控测试中出现，修复见 F-024y。

## 主副区切换保留代码颜色（F-024w）

[F-024w](iterations/F-024w-fence-permission-reuse.md)（alpha.450，已代验）。在共享高亮实验里，两篇同时可见时切换活动文档，只有编辑权限变化的代码块保留原来的高亮。正在解析的任务也可继续。改动正文、折叠或切换源码仍会更新显示。普通窗口和阅读窗沿用原有调度。

## 多编辑器共享代码高亮实验（F-024v）

[F-024v](iterations/F-024v-shared-fence-views.md)（alpha.449，已代验）。真实文件移区实验可额外启用共享高亮。两篇文档放在主副区后，点「采样缓存」查看脚本和 JSON 各自累计创建的线程数、终止数和发送的请求数。切换源码模式后该篇不再要求围栏着色。alpha.449 切换活动文档会重发未改动的代码，后续见 F-024w。普通窗口和阅读窗沿用原有调度。

## 切回编辑区补齐高亮（F-024u）

[F-024u](iterations/F-024u-fence-focus-retry.md)（alpha.448，已代验）。在共享队列测试中，如果某篇文档的代码高亮曾因队列已满而推迟，切回该编辑区即可补色，无需滚动或改字。其他语法已经显示的颜色保留。普通窗口暂未启用共享队列。

## 代码高亮的部分重试（F-024t）

[F-024t](iterations/F-024t-fence-batch-admission.md)（alpha.447，已代验）。共享队列已接入高亮批次的测试路径。例如脚本已着色、JSON 还在排队时，如果 JSON 需要让位，下一次可以只重试 JSON。排队让位不会消耗解析失败的重试次数。普通编辑和阅读窗口暂未启用共享队列。

## 代码高亮的后台排队实验（F-024s）

[F-024s](iterations/F-024s-fence-shared-queue.md)（alpha.446，已代验）。实验中，同一种语法的代码依次解析，轮到下一篇时优先处理当前文档。JSON 和脚本可以各自继续，关闭文档后撤掉它还在排队的请求。普通窗口仍使用原有调度方式。

## 多标签切换与代码高亮（F-024r）

[F-024r](iterations/F-024r-fence-view-concurrency.md)（alpha.446，已代验）。主区只显示当前标签的编辑器。切换标签时，旧编辑器取消自己的高亮任务。切回来后，代码按当前文档的语言和内容着色。本轮验证了已有行为，未增加设置或改变高亮配色。

## 滚动时保留代码高亮任务（F-024q）

[F-024q](iterations/F-024q-inflight-fence-modules.md)（alpha.446，已代验）。例如，滚动时 JSON 代码一直可见，旁边的 JavaScript 换成了另一段。只要同一文档里需要解析的整组 JSON 没变，编辑模式和独立阅读窗就会继续使用正在解析的结果。阅读窗折叠旁边的代码也适用。编辑器修改正文、切换模式或折叠后会重新检查。

## 阅读窗口的代码颜色（F-024p）

[F-024p](iterations/F-024p-reader-fence-paint-failures.md)（alpha.445，已代验）。如果阅读窗无法确定一段代码中要着色的文字范围，这个代码块会暂时显示原文。若只是某种颜色无法显示，同一块中的其他颜色仍会保留。两种情况下，其他代码块和查找高亮都可以继续使用。滚动或折叠后，仍需显示的失败项最多再尝试两次。

## 代码高亮失败时的处理（F-024o）

[F-024o](iterations/F-024o-fence-retry-limit.md)（alpha.444，已代验）。编辑模式和独立阅读窗都会保留代码原文。若一组代码高亮失败，再次需要显示时会逐块尝试，让正常代码块恢复颜色。对同一版本的文档，同一模块加载或同一块代码的同类故障累计三次后，滚动和折叠不再触发该任务。修改正文后，编辑器可重新尝试。

## 阅读时滚动和折叠代码（F-024n）

[F-024n](iterations/F-024n-reader-fence-overlap.md)（alpha.443，已代验）。在独立阅读窗滚动或折叠代码时，仍可见的代码块会保留已经完成的高亮。查找命中优先显示，展开的代码按需重新着色。

## 滚动时保留已完成的代码高亮（F-024m）

[F-024m](iterations/F-024m-overlapping-fence-highlights.md)（alpha.442，已代验）。在编辑模式下往下滚动，前一块代码移出画面时，留在画面里的代码会保留已经完成的高亮。新出现的代码会按需解析。修改正文或切换模式后会重新判断哪些代码需要高亮。

## 滚动查看代码（F-024l）

[F-024l](iterations/F-024l-fence-worker-reuse.md)（alpha.441，已代验）。在编辑模式下滚动时，如果可见的代码块没变，正在进行的高亮会继续。某种语言解析失败时，其他语言仍能完成着色。切换文档后只显示当前文档的颜色。

## 从命令面板修改代码块语言（F-048at）

在编辑模式下，把单个光标放进一个已闭合的顶层代码块，按 ⌘⇧P 选择「修改代码块语言」。输入 `python`、`js` 或其他语言名。按 Enter 确认，按 Esc 取消。确认后可直接按 ⌘Z 撤销。没有语言名的代码块也能补上，未知语言按纯文本显示。

语言名最多 64 个字符，以英文字母或数字开头，还可以包含 `_ + . # -`。如果后面有附加信息，不能单独清空语言名。嵌套代码块或更复杂的语言写法可以直接编辑围栏首行。[F-048at](iterations/F-048at-edit-fence-language-command.md)（alpha.500）已验证键盘和鼠标入口。

## 手动修改代码块的语言名（F-048as）

在编辑模式，把光标移入代码块，首行会显示完整围栏和语言信息。只选中语言名，例如把 `~~~~  JS  {1,3} title=甲` 中的 `JS` 换成 `python`。移出代码块后，右上角显示语言名。切到源码模式后也能用 ⌘Z 撤销刚才的修改。

[F-048as](iterations/F-048as-fence-language-edit.md)（alpha.497）已回归上述手动操作。命令面板入口见 F-048at。

## 在阅读窗查看引用里的列表代码（F-048ar）

[F-048ar](iterations/F-048ar-reader-lists-in-quotes.md)（alpha.496，已代验）。在引用里写列表时，可以用 `> - ~~~js` 开头，后续代码行以 `>   ` 开头，最后写 `>   ~~~`。空行可以只写 `>`。阅读窗会给代码着色，查找和复制时保留代码本身的空行、缩进和大于号。

引用和列表各自可以有多层，也可以先写列表再写引用。两者多次交替、行前缀超过 20 个字符或需要展开制表符时，仍沿用原有显示。

## 在阅读窗查看列表项里引用的代码（F-048aq）

[F-048aq](iterations/F-048aq-reader-quotes-in-lists.md)（alpha.495，已代验）。在列表项中引用代码时，用 `- > ~~~js` 开头，后续每行在两个空格后写 `>`，最后用同样的缩进写 `> ~~~`。独立阅读窗按语言着色。复制时会去掉列表和引用标记，保留代码里的空行、缩进和比较符，例如 `a > 42`。

列表和引用各自都可以有多层。引用里再写列表见 F-048ar。两者多次交替或前缀超过 20 个字符时，仍沿用原有显示。

## 在阅读窗查看列表里的代码高亮（F-048ap）

[F-048ap](iterations/F-048ap-reader-list-highlighting.md)（alpha.494，已代验）。在列表项里写代码围栏时，给每一段标明语言，例如 `js` 或 `python`。即使同一项里有多段相同的代码，阅读窗也会按各自的语言着色。嵌套列表同样适用。折叠章节再展开后恢复颜色，查找命中优先显示，复制仍只取正文。

列表、引用和顶层代码共用高亮额度，每批最多 4 块，合计 4,096 个 UTF-16 码元。围栏未闭合或使用实体编码的语言名时，暂时以单色显示。

## 在阅读窗复制列表里的代码（F-048ao）

[F-048ao](iterations/F-048ao-reader-list-fences.md)（alpha.493，已代验）。有序和无序列表里都可以放代码块，也可以嵌套列表。点击「复制」时，只取代码正文，保留代码本身的缩进和空行。例如，列表标记 `- ` 占两格，下一行代码前有四个空格，复制后会保留其中两个。换行格式混用时，仍能用 ⌘F 找到空行之后的文字。

本次修复适用于围栏完整、行前缀不超过 20 个字符、代码不超过 4,096 个 UTF-16 码元的纯列表。需要展开制表符或无法确定缩进时沿用原有显示。

## 在阅读窗查看引用里的代码高亮（F-048an）

[F-048an](iterations/F-048an-reader-quote-highlighting.md)（alpha.492，已代验）。即使整篇文档只有引用，独立阅读窗也会按围栏标明的语言给代码着色。同一引用内多段代码各自识别，也可以再嵌套引用。折叠章节再展开时会恢复颜色。查找命中优先显示，复制仍只取代码正文。

引用与顶层代码共用可见范围内的高亮额度，每批最多 4 块、合计 4,096 个 UTF-16 码元。请直接写语言名或别名，例如 `js`。实体编码的语言名、未闭合的围栏仍按普通文本显示。引用内部的列表代码见 F-048ar。

## 在阅读窗复制引用里的代码（F-048am）

[F-048am](iterations/F-048am-reader-quoted-fences.md)（alpha.491，已代验）。打开独立阅读窗，点击引用里代码块的「复制」。复制内容保留代码本身的空行、缩进和大于号，去掉外层引用符和围栏。即使相邻两行分别用 CR 和 LF 换行，中间的空行也能保留。可用 ⌘F 查找空行后的文字。

本次修复适用于只嵌套引用、开头和结尾完整的短围栏。每行前缀最多 20 个字符，代码最多 4,096 个 UTF-16 码元。需要展开制表符的前缀沿用原有显示。列表项内的引用代码见 F-048aq。

## 在引用里写列表代码（F-048al）

[F-048al](iterations/F-048al-lists-in-blockquotes.md)（alpha.489，已代验）。在编辑模式下，第一行写 `> - ~~~js`，下一行写 `>   const n = 42;`，最后写 `>   ~~~`。后两行的引用符后各有三个空格。中间要留空行时，只写 `>` 即可。引用和列表都可以有多层，代码内的大于号会保留。引用内的列表再嵌入引用、前缀超过 20 个字符或需要展开制表符时暂不高亮。

## 在列表里引用代码（F-048ak）

[F-048ak](iterations/F-048ak-blockquotes-in-lists.md)（alpha.488，已代验）。编辑模式下，在 `- > ~~~js` 后换行，每行先留两个空格，再写引用符和代码。空行也要写引用符。结尾写两个空格和 `> ~~~`。列表和引用都可以有多层，列表缩进、引用符和围栏缩进合计最多 20 个字符。反过来在引用里写列表见 F-048al。多次交替嵌套或需要展开制表符时暂不高亮。

## 查看嵌套列表中的代码（F-048aj）

[F-048aj](iterations/F-048aj-nested-list-fences.md)（alpha.487，已代验）。在编辑模式下，有序列表和无序列表可以互相嵌套。例如在 `- 1. ~~~js` 下写代码和闭围栏，每行开头留五个空格。代码本身的额外缩进会保留。紧跟一段文字另开有序子列表时，请从 `1.` 或 `1)` 开始，其他起始序号前请留空行。同层的后续项可以继续编号。列表内引用见 F-048ak。前缀超过 20 个字符或需要展开制表符时暂不高亮。

## 查看多层引用里的代码（F-048ai）

[F-048ai](iterations/F-048ai-nested-quoted-fences.md)（alpha.486，已代验）。编辑模式下，双层引用里的代码可以用 `>>` 或 `> >` 开头。每行都要写全引用符，空行也一样。双层引用里的 `>>> x` 会把最后的 `> x` 保留为代码。引用符之间可留 0 到 4 个空格。每行用于识别引用和围栏缩进的前缀最多 20 个字符。列表内引用见 F-048ak。引用内列表见 F-048al。超过范围或需要展开制表符时暂不高亮。

## 查看引用中带缩进的代码（F-048ah）

[F-048ah](iterations/F-048ah-indented-quoted-fences.md)（alpha.485，已代验）。编辑模式下，每行的引用符 `>` 前可以留 0 到 3 个空格，各行不必对齐。开围栏和闭围栏都可以紧跟引用符，或在引用符后留 1 到 4 个空格。高亮只覆盖代码，保留更深的代码缩进和正文中的大于号。需要展开制表符才能判断缩进时暂不高亮。

## 在列表中另行缩进代码围栏（F-048ag）

[F-048ag](iterations/F-048ag-indented-list-fences.md)（alpha.484，已代验）。在顶层列表的说明后另起一行，开围栏和闭围栏都可比说明文字多缩进 0 到 3 个空格，两者不必相同。例如 `- 说明` 后的开围栏缩进四个空格，闭围栏可以只缩进两个。编辑模式按开围栏的位置计算高亮，保留代码自身更深的缩进，原文不变。需要展开制表符才能判断缩进时，暂不高亮。

## 调整列表标记前后的空格（F-048af）

[F-048af](iterations/F-048af-list-marker-spacing.md)（alpha.483，已代验）。在编辑模式中，顶层列表标记前可留 0 到 3 个空格，标记后可留 1 到 4 个空格。直接接开围栏，或在说明后把围栏与说明的起始列对齐，都可以高亮。每一项按自己的空格数计算。列表嵌套见 F-048aj。用制表符代替空格仍有限制。额外缩进见上方 F-048ag。

## 在列表说明后写代码（F-048ae）

[F-048ae](iterations/F-048ae-list-continuation-fences.md)（alpha.482，已代验）。在顶层列表标记后留一个空格，写完说明后换行或隔一空行。让开闭围栏对齐说明文字的开头，例如 `- 说明` 下缩进两空格，`10. 说明` 下缩进四空格。代码行在此基础上可以继续缩进。同一项里的多个围栏分别按各自的语言高亮。开围栏额外缩进见 F-048ag。嵌套列表见 F-048aj。用制表符代替列表缩进暂不支持。

## 查看列表里的代码（F-048ad）

[F-048ad](iterations/F-048ad-list-fence-mapping.md)（alpha.481，已代验）。在编辑模式中，把开围栏写在行首列表标记和一个空格之后，例如 `- ~~~js` 或 `10. ~~~xml`。代码行用空格缩进到围栏所在列，闭围栏与开围栏对齐。高亮保留代码本身的缩进和空行。嵌套列表见 F-048aj。用制表符代替列表缩进暂不支持。独立阅读窗仍只高亮顶层代码块。

## 查看引用里的代码（F-048ac）

[F-048ac](iterations/F-048ac-container-fence-mapping.md)（alpha.480，已代验）。在编辑模式中，若起止围栏紧跟行首的 `>` 或 `> `，中间每行也以单层引用开头，受支持语言会按代码正文着色。引用前缀不参与着色。与普通代码块共用高亮额度。额外缩进见 F-048ah，多层引用见 F-048ai。引用符后直接接制表符暂不支持。独立阅读窗仍只高亮顶层代码块。

## 同屏查看长短代码块（F-048ab）

[F-048ab](iterations/F-048ab-long-fence-costs.md)（alpha.479，已代验）。编辑模式与独立阅读窗优先给可见的短代码块着色，每批最多 4 块、合计 4,096 个 UTF-16 码元。短块不超过 2,048 个码元。有余量时，还会给能放下的最短长块着色，同长度优先靠前的块。滚动或折叠邻块后会重新选择。超出额度的代码仍显示完整原文。编辑按含缩进的正文计长，阅读按展示正文计长。

## 查看 XML 代码（F-048aa）

[F-048aa](iterations/F-048aa-xml-fences.md)（alpha.478，已代验）。在顶层短代码块的起始围栏后写 `xml`，大小写均可。编辑模式和独立阅读窗会为标签、属性、注释和 CDATA 等着色。复制代码时，`&amp;` 等实体保留原样。

## 查看 C 代码（F-048z）

[F-048z](iterations/F-048z-c-fences.md)（alpha.477，已代验）。在顶层短代码块的起始围栏后写 `c` 或 `C`。编辑模式和独立阅读窗会为常见的 C 指令、类型、关键字、注释和字符串着色。比如 `int class = 42;` 中的 `class` 使用普通变量样式。高亮不检查代码是否合法，复杂宏或特殊语法的配色可能不准确。`c11` 等版本标记仍显示普通代码样式。

## 查看 C++ 代码（F-048y）

[F-048y](iterations/F-048y-cpp-fences.md)（alpha.476，已代验）。在顶层短代码块起始围栏后写 `cpp` 或 `c++`，大小写均可。编辑模式和独立阅读窗会为预处理指令、类型、注释、原始字符串和数字等着色。`c++17` 等未识别的标记保留普通代码样式。

## 查看 Rust 代码（F-048x）

[F-048x](iterations/F-048x-rust-fences.md)（alpha.475，已代验）。在顶层短代码块起始围栏后写 `rust` 或 `rs`，大小写均可。编辑模式和独立阅读窗会为宏名、属性、生命周期、注释、字符串和数字等着色。`rsx` 等未识别的标记保留普通代码样式。

## 查看 Java 代码（F-048w）

[F-048w](iterations/F-048w-java-fences.md)（alpha.474，已代验）。在顶层短代码块的起始围栏后写 `java`，大小写均可。编辑模式和独立阅读窗会为关键字、类型、名称、注释、字符串和数字着色。`javascript` 仍按 JavaScript 显示，`java17` 等未识别的标记保持普通代码样式。

## 查看 Go 代码（F-048v）

[F-048v](iterations/F-048v-go-fences.md)（alpha.473，已代验）。在顶层短代码块的起始围栏后写 `go` 或 `golang`，大小写均可。编辑模式和独立阅读窗会为关键字、定义的名称、类型、数字、字符串和注释着色。代码只作为文本显示。`go.mod` 等其他标记保持普通代码样式。

## 查看 Shell 代码（F-048u）

[F-048u](iterations/F-048u-shell-fences.md)（alpha.472，已代验）。在顶层短代码块的起始围栏后写 `sh`、`bash` 或 `shell`，大小写均可。编辑模式和独立阅读窗会为识别出的命令名、变量、关键字、引号字符串和注释着色。命令只作为文本显示，普通参数通常保持正文颜色。三种标记使用同一套基础语法，不做脚本校验。`shell-session` 仍按普通代码显示。

## 查看 YAML 代码（F-048t）

[F-048t](iterations/F-048t-yaml-fences.md)（alpha.470，已代验）。在顶层短代码块的起始围栏后标注 `yaml` 或 `yml`，大小写均可。编辑模式和独立阅读窗会为键名、引号内的字符串、注释、锚点和别名着色。普通无引号的值保留正文颜色。代码里的标签和引用只按文本显示，文档开头的 YAML 元数据沿用原有规则。

## 编辑带缩进的代码块（F-048s）

[F-048s](iterations/F-048s-indented-editing-fences.md)（alpha.468，已代验）。起始围栏前有一至三个空格时，编辑模式也会为已注明支持语言的顶层闭合短代码块着色。每行原有的空格和制表符都可以直接编辑。右键选择「复制代码块内容」时，带缩进的围栏会保留混合换行中的空行和未闭合时文末仅含缩进的空行。源码模式保持原有显示。

## 在阅读窗查看带缩进的代码块（F-048r）

[F-048r](iterations/F-048r-indented-reader-fences.md)（alpha.466，已代验）。顶层短代码块的起始围栏前可以留一至三个空格。写明支持的语言并闭合围栏后，独立阅读窗会按起始围栏的缩进量去除每行开头相应的空白，再为正文着色。多出的缩进和空行仍会保留。四空格缩进的普通代码和未闭合围栏继续按原文显示。

## 查看 HTML 代码（F-048q）

[F-048q](iterations/F-048q-html-fences.md)（alpha.465，已代验）。在行首写起始围栏，后面标注 `html` 或 `htm`，大小写均可。编辑模式与独立阅读窗会为标签名、属性、实体和注释等着色。代码块里的脚本和样式只显示原文，复制时保留标签和实体写法。语法加载失败时仍可阅读原文。

## 查看 CSS 代码（F-048p）

[F-048p](iterations/F-048p-css-fences.md)（alpha.464，已代验）。在顶层短代码块的起始围栏后写 `css`，大小写均可。编辑模式和独立阅读窗会为选择器、属性名、颜色值、数字和注释等着色。示例中的样式不会应用到窗口。未识别的标记（如 `scss`）或语法加载失败时仍可阅读原文。

## 查看 Python 代码（F-048o）

[F-048o](iterations/F-048o-python-fences.md)（alpha.463，已代验）。在顶层短代码块的起始围栏后写 `python` 或 `py`，大小写均可。编辑模式和独立阅读窗会为关键字、函数定义、字符串、数值和注释等着色。可以和 JavaScript、JSON 混排。语法模块加载失败时仍能查看原文。源码模式不显示这些颜色。

## 查看 JSON 代码（F-024k）

[F-024k](iterations/F-024k-independent-json-fences.md)（alpha.440，已代验）。在顶层短代码块的起始围栏后写 `json`，大小写均可。在编辑模式和独立阅读窗中，键名、字符串和数值等会按语法着色，数字与布尔值共用一种颜色。JSON 和 JavaScript 系列代码可以混排，某种语言加载失败时仍可看原文。源码模式保持原样。

## 查看 JSX 和 TSX 代码（F-048i）

[F-048i](iterations/F-048i-jsx-tsx-fences.md)（alpha.439，已代验）。在顶层短代码块的起始围栏后写 `jsx` 或 `tsx`，大小写均可。编辑模式和独立阅读窗会为标签名、属性和表达式着色，TSX 也会显示类型标注的颜色。代码里的 `<button>` 等标签保留原文，无法点击。切到源码模式可查看完整围栏。

## 查看 TypeScript 代码（F-048h）

[F-048h](iterations/F-048h-typescript-fences.md)（alpha.438，已代验）。在顶层短代码块的起始围栏后写 `ts` 或 `typescript`，大小写均可。编辑模式和独立阅读窗会为类型名、关键字和注释着色。同一篇文档可以混用 JavaScript 和 TypeScript。源码模式保留原文。

## 在阅读窗查看 JavaScript（F-048g）

[独立阅读窗口](iterations/F-048g-reader-javascript-fences.md)（alpha.436，已代验）。短小的顶层 `js` 和 `javascript` 围栏进入视野后自动着色。切换「纸页」「墨夜」会同步调整代码颜色。查找命中优先显示，点「复制」仍可取得整段代码原文。没有对应语法时按普通代码显示。

[F-024j](iterations/F-024j-reader-fence-protocol.md)（alpha.437，已代验）进一步减少阅读窗打开时加载的脚本。阅读普通文章时，高亮功能无需加载语法解析器。

## 编辑 JavaScript 代码（F-048f）

[普通主窗口](iterations/F-048f-editing-javascript-fences.md)（alpha.435，已代验）。在编辑模式下，给顶层代码围栏标上 `js` 或 `javascript`，补全结束标记。代码滚入视野后，关键字、变量定义、数字和注释等会显示不同颜色。大小写均可，语言名后可以用空格或制表符加说明。切到源码模式可查看纯文本。

当前只处理未缩进的短围栏。过长、嵌套或未识别的代码保持原文。单行标记过密时只跳过该行，其他行仍可着色。下文 F-024 系列的开关和「采样缓存」仅用于对应版本的实验，普通窗口无需设置。

## 独立阅读代码折叠（F-048e）

顶层代码围栏可用箭头收起正文，语言、行数与复制入口保留。全文查找仍统计代码；跳到其中的命中会展开代码及必要的标题。折叠只影响当前阅读窗口。引用或列表内的代码保持原样。见[F-048e 迭代](iterations/F-048e-independent-reader-code-folds.md)。

## 独立阅读标题折叠（F-040d）

在独立阅读窗，点击顶层标题左侧箭头即可收起或展开章节，也可用键盘聚焦后按空格。父章节重新展开后，子章节保留原先状态。全文查找仍统计折叠正文；选择上一项或下一项时，应用会展开命中所需的章节。折叠只在当前阅读窗口生效，不改 Markdown，也不改变主窗折叠状态。见[F-040d 迭代](iterations/F-040d-independent-reader-heading-folds.md)。

## 切换标签后的折叠和撤销（F-039c、F-039l、F-039m、F-039n、F-039o、F-039p、F-039v、F-039w）

切到另一篇再回来，原先折叠的标题仍可展开。即使中途切换过标签，撤销仍作用于当前文档的编辑记录。见 [F-039c 迭代](iterations/F-039c-inactive-cache-inventory.md)。

[含图片和代码的章节](iterations/F-039w-reclaimable-editor-caches.md)（普通窗口 alpha.403 已代验）。折叠章节后切走再回来，章节仍然折叠，文末的临时修改仍在。点击「展开标题章节」能重新看到图片和代码。按 ⌘Z 可撤销文末修改。

[长文切换](iterations/F-039m-async-tree-ownership.md)（普通窗口 alpha.393 已代验）。在长文末尾输入内容，切到含超长行的文档再回来，仍能看到文末的修改。按 ⌘Z 可以撤销刚才的输入。

[分栏实验窗口的缓存采样](iterations/F-039t-shared-editor-cache-snapshot.md)（alpha.402）。点击「采样缓存」可查看语法树、图片保留和图片展示的估算字节数，另列编辑预留和在途上限。文档变化后再点一次刷新。普通窗口没有此按钮。 [长文与大图同屏验证](iterations/F-039u-long-document-image-budget.md)中，压到只剩标题栏的文档若仍处于活动状态，其语法树继续计入「活动及可见树」，切到其他文档后再采样可查看变化。

[采样结果中的结构索引与后台独占量](iterations/F-039x-editor-index-snapshot.md)（实验窗口 alpha.404）。「合计」已包含标题、代码围栏和 Frontmatter 的结构索引。「需保留」包括活动和可见文档的树与索引，以及仍在使用的图片。「后台独占」只统计后台文档单独持有的树和索引。两项相加等于合计。可以横向滚动查看明细。焦点在「采样缓存」上时，按空格刷新。

[后台缓存的保留顺序](iterations/F-039y-cache-pressure-order.md)（仅实验）。切换标签后，草稿和折叠仍保留，切回可继续撤销。本轮用合成数据验证了哪些后台语法树与索引可以优先释放。普通窗口尚未启用这套排序。

[后台解析的恢复时机](iterations/F-039z-cache-pressure-hysteresis.md)（仅实验）。普通窗口已验证两篇未保存文档反复切换后仍能分别撤销。实验对比了占用回落后提前恢复与切回时恢复，未改变普通窗口的行为。

[小文档解析结果复用](iterations/F-039aa-controller-cache-reuse.md)（alpha.405，仅控制器实验）。普通窗口已验证反复切换后仍可展开原章节、查看图片和撤销草稿。保留后台语法树与索引的策略尚未在普通窗口中启用。

[分栏实验窗口的解析复用](iterations/F-039ab-wk-parser-reuse.md)（alpha.406，仅开启解析实验时）。点击「采样缓存」可查看重新显示文档时，语法树和结构索引各复用了多少次。首次打开不计入。打开较长文档后，后台小文档的解析结果可能释放，切回时会重新生成。草稿和撤销仍可用。

[输入后的解析缓存回收](iterations/F-039ac-deferred-parser-budget.md)（alpha.407，仅分栏解析实验，已代验）。如果正文或结构索引变大，停止输入后可点击「采样缓存」查看后台占用变化。超额时会释放后台解析结果，无需切换标签。当前可见的文档仍保留。

[重复切换时的缓存估算](iterations/F-039ad-parser-accounting-cost.md)（alpha.408，仅分栏解析实验，已代验）。反复切换标签时，未变化的语法树和结构索引可沿用上次的大小估算。超额时仍优先保留可见文档，切回已释放缓存的文档会重新解析。普通窗口暂未启用。

[双标签草稿和撤销](iterations/F-039ae-main-parser-ownership.md)（普通窗口 alpha.409 已代验）。两篇文档都修改后，切回任一篇按 ⌘Z，只撤销该篇的操作。另一篇的修改和未保存提示保留。本轮仅在隔离控制器中验证普通输入规则下的解析缓存复用。

[普通窗口解析复用实验](iterations/F-039af-main-parser-reuse.md)（alpha.410 已代验，默认关闭）。启动打包应用时单独设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=baseline` 可观察切走暂停，设为 `retain` 可在预算内保留短文解析。点击「采样缓存」查看累计复用次数和当次语法树、结构索引的估算字节。超额时可释放后台解析，切回再重建，保留草稿与撤销历史。此处不统计图片或整个应用的内存。

[标签切换计时](iterations/F-039ag-main-tab-switch-timing.md)（alpha.411，沿用上述实验开关）。交替点击两个标签，再点击「采样缓存」，向右滚动可查看完成数、中断数和最近十二次完成的切换。每组四个数字都从调用标签激活开始计时，依次为控制器返回、编辑器挂载、第一帧和第二帧回调的累计毫秒数。首帧回调前尚未挂载、窗口转入隐藏或目标失效时，该次计时中断。帧回调时间不能代表屏幕实际显示时间。默认启动不计时。

[后台解析保留判断](iterations/F-039ah-main-parser-admission.md)（alpha.412，已代验）。在 `retain` 或下文的 `grace` 实验中，点击「采样缓存」并滚动到右侧，可查看最近十二次判断。先看「保护」中的树长、正文长度及状态，再看「后台核算」的已核算数和候选数。「未核算」表示没有计算该组成本。「超额」只统计已经核算且成本超过剩余额度的候选。「保留」为该次留下的篇数。判断发生在切换等操作当时，和点击采样时的字节数可能不同。

[活动树未就绪时暂留后台解析](iterations/F-039ai-bounded-parser-grace.md)（alpha.413，隔离实验已代验）。刚离开的完整解析首次核算不超过实验预算一半时，可暂留一篇，约 200 毫秒后按最新状态重新核算。等待期间输入不会延长计时，受保护操作结束后补查。alpha.413 仅在隔离控制器中验证。

[普通窗口有限暂留对照](iterations/F-039aj-main-parser-grace.md)（alpha.414，默认关闭）。启动打包应用时单独设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=grace`，采样按钮旁会显示「有限暂留」。新打开的文档还未解析完时，alpha.414 可查看「暂留」数量和稍后的「延后」核算结果。和 `retain` 组使用相同的预算，只有切回时命中原树或索引才计作复用。

[解析就绪后复查](iterations/F-039ak-parser-publication-check.md)（alpha.415，沿用 `grace` 实验开关）。切换标签后，如果新文档还没解析完，最多暂留刚离开的一篇。看到「解析就绪」表示已用最新语法树重新核算，能否保留还取决于预算。如果一直没就绪，会在约 800 毫秒后按「延后」复查并释放。输入不延长等待，受保护的操作结束后补查。默认启动仍在切走时暂停解析。

[图片与解析共用预算](iterations/F-039al-shared-image-parser-budget.md)（alpha.417，仅分栏实验）。设置 `AGENTIC_MARKDOWN_PERF_LAB=1`、`AGENTIC_MARKDOWN_REGION_DOCUMENT_LAB=1` 和 `AGENTIC_MARKDOWN_PERF_PARSER_WORK=1`。点击「采样缓存」可比较大图进入视口前后的「后台独占」。空间不足时，后台标签的语法树和索引可以释放，正文、草稿与撤销记录保留。两篇都可见时优先保留，合计估算允许超过 24 MiB。读数不代表实际内存用量。此版本的普通窗口未启用此策略。

[普通窗口图片计量](iterations/F-039am-main-image-accounting.md)（F-039am，alpha.418，仅主窗解析实验，已代验）。将 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB` 设为 `baseline`、`retain` 或 `grace`，查看本地图片后点「采样缓存」。合计包括解析、图片保留和图片展示的估算值，在途上限单列，普通窗口没有分栏编辑预留。读数停留在上次采样，切换标签或模式后需再点一次。此版本只采集当前编辑视图的图片池，不能据此判断系统是否已回收内存。

[大图加载后释放后台解析](iterations/F-039an-main-image-parser-budget.md)（F-039an，alpha.419，主窗实验，已代验）。将 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB` 设为 `retain` 或 `grace`，打开两篇短文，滚动到第二篇的大图。对比前后两次「采样缓存」的「后台独占」。若图片和当前解析占用了大部分额度，后台标签会释放放不下的语法树和索引。切回时重新解析，草稿与撤销保留。24 MiB 是实验用的估算额度，当前图片和活动文档优先显示，合计可能超过该值。默认窗口和 `baseline` 沿用切走即暂停解析的行为。

[多标签回收顺序](iterations/F-039ao-main-cache-rotation.md)（F-039ao，alpha.419，主窗 grace 实验，已代验）。当大图占用增加、剩余额度只能保留四篇等成本短文中的两篇时，最近看过的两篇可以复用语法树和标题索引。把图片滚出视口后，其余两篇等到再次打开标签时才重新解析。关闭所有标签后，「采样缓存」的估算值归零，系统显示的进程内存可能仍较高。

[不同大小的文档](iterations/F-039ap-main-cache-mixed-costs.md)（F-039ap，alpha.419，主窗 grace 实验，已代验）。当前文档解析完成后，大图加载时会按最近访问顺序检查后台缓存。遇到放不下的文档，会继续尝试保留更早看过的小文档。需要重新解析的文档仍保留未保存的内容和撤销记录。当前文档尚未解析完时，最多暂留刚离开的一篇。

[多篇暂留](iterations/F-039aq-bounded-multi-parser-grace.md)（F-039aq，alpha.420，主窗实验，已代验）。启动打包应用时，将 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB` 设为 `grace-multi`。依次打开三篇短文，再打开解析需要更长时间的第四篇。当前文档尚在解析时，后台文档按最近访问顺序共享可用解析额度的一半。解析完成或等待到期后重新核算。用「采样缓存」查看暂留数量，再切回各标签查看语法树与索引复用次数。默认窗口未启用此实验。

[四篇轮换计时](iterations/F-039ar-main-multi-tab-timing.md)（F-039ar，alpha.420，主窗实验，已代验）。用 `baseline`、`grace`、`grace-multi` 分别启动，打开同一组四篇文档。按顺序循环切换三遍，再点「采样缓存」查看最近 12 次切换。四个时间都从激活开始算，不能相加。多篇暂留组在本次轮换中全部复用，三组挂载中位数均为 14 ms。普通窗口仍在切走时暂停后台解析。

[切换标签时的本地图片](iterations/F-039as-main-image-read-budget.md)（F-039as，alpha.421，已代验）。普通主窗口一次只发出一个编辑图片读取请求。切换文档时，尚未开始的旧请求会撤销。已经发出的请求结束后，再加载当前文档中的图片。不同目录下同名的图片分别读取。旧请求较慢时，新图片可能需要等待。

[切到源码或关闭末篇后查看图片请求](iterations/F-039at-main-image-inflight.md)（F-039at，alpha.422，主窗实验，已代验）。在主窗解析实验中点击「采样缓存」。图片不再显示时，图片保留量和展示量归零。若之前的读取还在等待回复，「在途上限」仍会单独显示该请求的传输估算上限。请求结束后再次采样，这一项也归零。上限不计入合计，无法据此推算实际内存。

[围栏着色](iterations/F-024e-visible-fence-colors.md)（F-024e，alpha.430，主窗实验，已代验）。以 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-color` 启动测试包，可在编辑模式查看合格 JavaScript 围栏的语法颜色。点击「采样缓存」查看标记数和本次同步更新耗时。源码和普通窗口保持原样。

[翻页复用](iterations/F-024f-fence-viewport-reuse.md)（F-024f，alpha.431，主窗实验，已代验）。以 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-reuse` 启动测试包，翻页时保留仍可见且合格的围栏颜色。点击「采样缓存」与 `fence-color` 对照保留的标记、编辑时的视图更新和重新着色的耗时。没有新重绘时保留上一次读数。

[密集代码行着色](iterations/F-024g-dense-fence-colors.md)（F-024g，alpha.432，主窗实验，已代验）。设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-bounded`，单行超过 256 个标记时整块保留原文，邻块独立判断。点击「采样缓存」可核对回退块数和上次着色时的主光标行内偏移。普通窗口保持关闭。

[逐行保留代码颜色](iterations/F-024h-dense-fence-lines.md)（F-024h，alpha.433，主窗实验，已代验）。设置 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-lines`，单行超过 256 个标记时只跳过该行的颜色。同一围栏内其他行仍着色。点击「采样缓存」可查看跳过的行数。普通窗口保持关闭。

[围栏语言识别](iterations/F-024i-fence-language-registry.md)（F-024i，alpha.434，主窗实验，已代验）。实验窗口中的 `js` 和 `javascript` 共用一份本地语言注册项，英文大小写均可，后面可用空格或制表符附加说明。未知语言保持原文。点击「采样缓存」可查看加载与复用次数。

[围栏区间传输](iterations/F-024d-fence-span-transport.md)（F-024d，alpha.429，主窗实验，已代验）。在下方后台实验中点击「采样缓存」，查看本次校验通过的区间数组字节数。每个区间 6 字节，单视图最多 24,576 字节，不含消息头和运行时开销。切源码或滚离后重新采样，当前结果清空。普通窗口未启用着色。

[围栏后台解析](iterations/F-024c-fence-worker.md)（F-024c，alpha.428，主窗实验，已代验）。用 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-worker` 启动测试包，打开含 JavaScript 围栏的文档，停下滚动后点击「采样缓存」。除下方解析统计外，还能看到当前后台实例、在途、完成和失败的视图数，以及 Worker 内部解析用时。切走或修改后需重新采样。尚未在普通窗口着色。

[可见围栏解析](iterations/F-024b-visible-fence-parsing.md)（F-024b，alpha.426，主窗实验，已代验）。在编辑模式下停下滚动后点击「采样缓存」，查看成功解析的块数、正文长度（UTF-16 码元）、可着色区间和失败数。只统计顶层无缩进且已闭合的 js 或 javascript 围栏，每个视图最多 4 块，每块最多 2,048 码元，合计最多 4,096 码元。跳过的块不算失败。切换文档、模式或视口后需重新采样。默认窗口尚未为这些区间上色。

[围栏语言按需加载](iterations/F-024a-fence-language-loading.md)（F-024a，alpha.424，主窗实验，已代验）。编辑模式下滚到 js 或 javascript 围栏正文，点击「采样缓存」查看解析器状态、需求视图数和加载、复用次数。切到源码或关闭末篇后，再次采样显示无需求。这里只验证模块可用性，普通窗口的代码块着色保持原样。

[源码高亮的释放](iterations/F-039au-source-highlight-lifetime.md)（F-039au，alpha.423，主窗实验，已代验）。点击「采样缓存」查看当前源码高亮实例数、着色区间数和累计创建、销毁次数。切回编辑模式或关闭最后一篇后，再次采样应看到实例和区间均为零。切换标签、重读或重新挂载都可能重建插件。这里统计 Markdown 着色区间，不计入缓存字节合计。默认窗口没有采样按钮。

[多标签回归](iterations/F-039s-multitab-tree-budget.md)（alpha.400）。实测打开五篇文档后，切回首篇可以撤销临时编辑。正常退出并重启，重新授权原目录后，五篇已保存文档按原顺序恢复，仍选中退出前的标签。此轮未更改缓存策略。

[分栏与后台文档计量](iterations/F-039r-tree-ownership-by-visibility.md)（alpha.400）。内部诊断能区分活动文档、其余可见文档和后台文档占用的语法树，用户无需设置。普通窗口切换标签、分栏实验窗口来回移动文档后，都能保留草稿和撤销历史。本轮未启用新的缓存淘汰策略。

[多文档内存计量](iterations/F-039q-shared-tree-accounting.md)（alpha.399）。内部诊断会对共用的语法树去重，无需额外设置。普通窗口已复验切换后草稿保留和一次撤销。本轮未调整缓存上限或自动关闭标签。

[长文移区](iterations/F-039n-reuse-ready-long-document-tree.md)（实验窗口 alpha.395 已代验）。在副区编辑长文，移回主区后仍可撤销。移区前已折叠的章节会保持折叠，点击「展开标题章节」可继续查看。

[长文语法刷新](iterations/F-039o-remount-parser-wakeup.md)（alpha.397）。长文刚打开就切走再回来，后台解析完成后会自动显示语法样式。慢回复用模拟场景验证，普通窗口已验证切换和撤销。

[长文编辑与撤销](iterations/F-039v-deferred-parser-unmount.md)（alpha.403）。修改长文标题后，切到另一篇再切回来，草稿仍在。撤销修改后，标题样式和折叠功能会随解析完成恢复。超过文档大小限制而被拒绝的修改不会打断原文解析。

[长文首屏折叠](iterations/F-039p-first-viewport-folds.md)（alpha.398 已代验）。修复首次打开长文后首节无法折叠的问题。后台解析完成后，光标在首行标题时按 ⌘⌥F 即可折叠首节，无需先滚到文末。再按一次或点击「展开标题章节」恢复正文。编辑和源码模式均可使用。

[副区压缩与恢复](iterations/F-039l-visible-cache-inventory.md)（实验窗口 alpha.392 已代验）。把副区文档压到只剩标题栏，切换到主区再展开，草稿和未保存标记仍在。重新激活这篇文档后可以继续撤销。标题折叠快捷键从 [alpha.393](iterations/F-035q-real-region-fold-commands.md) 起可用。

## 多文档中的本地图片（F-039b、F-039d、F-039f、F-039g、F-039h、F-039i、F-039j、F-039k）

同一篇文档可多次引用同一张本地图片。不同目录的文档即使都引用 `a.png`，也会各自按所在目录加载。切换或关闭标签后，另一篇文档仍显示自己的图片。见 [F-039d 迭代](iterations/F-039d-editing-image-pool.md)。

编辑模式下出现「图片资源空间不足」时，可以点击已显示的大图，改看它的 Markdown 原文。空间释放后，等待中的图片会自动尝试显示。连续释放少量空间时，应用会合并重读。见 [F-039f 迭代](iterations/F-039f-image-budget-retry.md)。

普通窗口仍按编辑视图分别管理图片缓存。跨文档共享预算的早期验证见 [F-039e 实验](iterations/F-039e-shared-image-budget.md)。

仅限[主副区实验窗口](iterations/F-039g-visible-image-ownership.md)（alpha.387 已代验）。打开两篇文档，把其中一篇移到副区，再点击任一文档的标题。两篇可见文档按各自的目录显示图片。普通窗口尚未开放副区。

[共享图片预算](iterations/F-039h-shared-view-image-budget.md)（alpha.389 已代验）。仅在实验窗口中，主副区共用图片缓存。空间不足时，已经显示的图片保留。把占用空间的文档切到源码模式或关闭它，空间足够时另一篇的图片会自动显示。实验和普通窗口都已修复多张等待图片互占空间、导致一张也无法显示的问题。

[副区压缩与展开](iterations/F-039i-collapsed-image-views.md)（实验窗口 alpha.389 已代验）。聚焦副区两篇文档之间的分隔线，用上下方向键调整高度。压到只剩标题栏时，该篇释放图片空间。重新展开后草稿和撤销记录保留，图片可能需要等待。

[编辑时的图片优先级](iterations/F-039j-retain-image-priority.md)（实验窗口 alpha.390 已代验）。两张大图无法同时显示时，在已显示图片的文档末尾短暂编辑或撤销，应用会优先恢复这张图。重新校验期间可能短暂显示原文。

[持续输入](iterations/F-039k-continuous-image-edits.md)（实验窗口 alpha.392 已代验）。连续输入超过一秒时，只要编辑器仍能在当前显示范围内确认原来的本地图片路径，例如 `![插图](B.png)`，就会继续为它预留空间。删除引用或图片定义后，其他文档中等待的图片可以补位。用单独一行定义地址的图片，或同屏图片过多时，可能无法保留原来的显示顺序。

切走主区标签后，应用清理旧视图的图片装饰；切回时按当前授权重新显示图片。草稿、模式、选区、折叠、位置和撤销历史保留。见[F-039b 迭代](iterations/F-039b-release-inactive-image-decorations.md)。

## 未知语言代码围栏（F-023b）

不识别的代码语言在编辑与独立阅读中按普通代码块显示，源码模式可看到完整围栏和信息行。alpha.292 已验证四波浪线样本中，修改代码正文后保存仍保留原围栏、BOM 和 CRLF。见[F-023b 迭代](iterations/F-023b-unknown-fence-roundtrip.md)。

## 主区会话元数据实验（F-037a）

隔离实验已验证标签顺序、固定状态、模式和活动项可以跨进程读回。实验使用合成文件，F-037b 已验证重新授权后的目录标签候选。F-037c 已验证主区在内存中采集已保存标签的状态。F-037d 已验证这些标签确由当前目录授权打开。F-037e 串联了写入、读回和重新授权后的候选匹配。同路径替换的文件不继承旧标签。正式会话恢复入口尚待接入。见[F-037a 迭代](iterations/F-037a-main-tab-session-metadata-probe.md)、[F-037b 迭代](iterations/F-037b-reauthorized-main-tab-candidates.md)、[F-037c 迭代](iterations/F-037c-capture-clean-primary-tabs.md)、[F-037d 迭代](iterations/F-037d-bind-main-tab-session-metadata.md)、[F-037e 迭代](iterations/F-037e-probe-main-tab-session-recovery.md)。

F-037f 已验证私有会话记录在目录授权仍有效时写入。记录不含正文或访问凭据；失效后保留原记录。该片未接普通窗口。见[F-037f 迭代](iterations/F-037f-guarded-main-tab-checkpoint.md)。

alpha.327 在普通窗口打开或切换标签后记录最近一组符合条件的目录标签，包括顺序、固定、模式和活动项。存在未保存内容或独立文件时保留原记录；当前重启不会自动恢复标签。见[F-037g 迭代](iterations/F-037g-record-clean-tabs-after-activation.md)。

alpha.328 固定、取消固定、重排或切换模式后，符合条件的标签组也会更新记录，无需再切换标签。未保存时仍保留上一份。见[F-037h 迭代](iterations/F-037h-record-clean-tab-layout-changes.md)。

alpha.329 关闭一个标签后，若还有符合条件的标签，更新为剩余标签组；取消关闭保留旧记录。见[F-037i 迭代](iterations/F-037i-record-remaining-tabs-after-close.md)。

alpha.330 显式关闭最后一篇后，如果当前窗口确实写过且仍持有匹配记录，会将权威记录设为空。其他运行留下的历史不受影响。见[F-037j 迭代](iterations/F-037j-invalidate-owned-checkpoint-after-last-close.md)。

F-037k 核对原生选择确实新增的目录，供后续恢复使用。取消和重复选择仍保持原有表现；当前不会因此自动打开标签。见[F-037k 迭代](iterations/F-037k-workspace-picker-root-receipt.md)。

F-037l 已验证单篇历史标签的受保护读取。目录重新授权后，文件身份匹配才可读取当前正文。普通窗口的恢复入口由下一片承接。见[F-037l 迭代](iterations/F-037l-authorized-single-tab-recovery-read.md)。

alpha.334 启动后，从「待重新授权的目录」选择原目录。如果当前窗口尚未发起打开文件或加入其他目录，且上次只记录了该目录中一篇身份匹配的文档，应用会恢复该标签、编辑或源码模式及固定状态，并读取磁盘上的当前正文。选错目录时照常加入新目录，取消则保留当前窗口。见[F-037m 迭代](iterations/F-037m-restore-one-tab-after-folder-reauthorization.md)。

alpha.335 显式关闭最后一篇恢复的标签时，会清空与本次恢复匹配的会话记录。清空提交后，下次重新授权仍能在文件树看到该文档，主区保持为空。取消关闭、直接退出或清空发出前开始退出，旧会话记录仍保留。见[F-037n 迭代](iterations/F-037n-invalidate-restored-tab-on-explicit-close.md)。

F-037o 在 alpha.336 验证了同目录两篇历史标签的受保护读取，包括原顺序、模式、固定状态和活动项。见[F-037o 迭代](iterations/F-037o-authorized-two-tab-recovery-read.md)。

alpha.337 从「待重新授权的目录」选回原目录后，尚未发起打开文档或加入其他目录的窗口也可恢复上次在同一目录中的两篇标签。两篇一起显示，保留顺序、编辑或源码模式、固定状态和上次活动项。任一文件失效时只加入目录。关闭其中一篇会记录剩余标签，关闭最后一篇会清空匹配记录。见[F-037p 迭代](iterations/F-037p-restore-two-tabs-after-folder-reauthorization.md)。

alpha.339 将同目录恢复扩到会话上限 64 篇。重新授权后，应用逐篇准备，整组就绪时一起显示。恢复时保留原顺序、固定状态、模式和活动项。见[F-037r 迭代](iterations/F-037r-restore-same-root-tab-group.md)。

alpha.341 支持恢复横跨多个目录的标签。从「待重新授权的目录」逐一重选原目录，选齐后应用恢复整组标签。重选顺序不影响标签的原顺序。取消一次选择后，可以继续选择余下目录。见[F-037t 迭代](iterations/F-037t-restore-tabs-across-directories.md)。

在已保存的目录文档中滚动后切换标签，主窗口会记录位置。自 alpha.354 起，主区标签均已保存时，用键盘或滚轮主动移动并停下也可记录位置。重启并重新授权目录后，首次显示恢复的标签时会回到保存位置。原源码坐标不可用时，按原滚动比例定位。见[F-037y 迭代](iterations/F-037y-main-window-viewport-checkpoint.md)、[F-037z 迭代](iterations/F-037z-restore-main-window-viewport.md)、[F-037ad 迭代](iterations/F-037ad-save-viewport-after-scrolling.md)。

自 alpha.355 起，显式关闭目录文档的标签时，即使其他标签有未保存修改，也会移除本窗口已确认的会话记录中对应的标签。其余标签保留上次记录的状态，草稿仍留在当前窗口。退出时放弃草稿后，重启恢复的是保留标签的磁盘正文。见[F-037ae 迭代](iterations/F-037ae-remove-closed-tab-with-dirty-survivors.md)。

独立文件仍可从欢迎页「最近独立文件」重新选择并打开。alpha.357 已回归旧目录记录的恢复和独立文件的普通打开。独立文件的标签、模式和位置随会话恢复的功能仍在开发。见[F-037af 迭代](iterations/F-037af-standalone-session-source-proof.md)、[F-037ag 迭代](iterations/F-037ag-mixed-main-tab-metadata-probe.md)。

alpha.358 已回归同一路径通过不同入口打开时复用标签，不同路径的同名文档各有一个标签。混合会话的正式保存和恢复仍在开发。见[F-037ah 迭代](iterations/F-037ah-bind-mixed-main-tab-sources.md)。

alpha.359 已回归旧目录的标签恢复。混合会话的写入保护仍在隔离验证阶段。见[F-037ai 迭代](iterations/F-037ai-guard-mixed-checkpoint-publication.md)。

alpha.360 在替换目录会话记录前复核磁盘内容。终检发现记录已变化时，本次写入会放弃。见[F-037aj 迭代](iterations/F-037aj-guard-directory-checkpoint-writers.md)。

alpha.361 已回归读取旧版更新的目录会话。混合会话的优先读取及旧版共存已完成隔离验证，普通窗口的混合保存和恢复仍在开发。见[F-037ak 迭代](iterations/F-037ak-mixed-checkpoint-coexistence.md)。

alpha.362 已验证混合会话的后台写入和跨进程读回。普通窗口仍可重新授权并恢复目录标签，独立文件继续从「最近独立文件」重新选择。见[F-037al 迭代](iterations/F-037al-guarded-mixed-session-checkpoint.md)。

alpha.363 已验证混合会话后台保留对应文档的滚动位置及已有块锚点。普通窗口已回归重新授权后打开目录文档时回到原位置。混合会话仍待接入普通窗口。见[F-037am 迭代](iterations/F-037am-preserve-mixed-session-positions.md)。

alpha.364 已验证混合会话后台能为目录和独立文档的新位置计算块锚点。普通窗口已回归目录文档恢复到上次位置，混合会话保存和恢复仍在开发。见[F-037an 迭代](iterations/F-037an-capture-mixed-session-block-anchors.md)。

alpha.366 已验证混合会话后台在确认检查点归属后，能清除单篇文档的旧位置并保留其他篇的位置。普通窗口的混合会话保存与恢复仍在开发。见[F-037ao 迭代](iterations/F-037ao-own-mixed-session-viewport-reset.md)。

alpha.367 已验证关闭标签后的混合会话后台更新，末篇关闭时保存空记录。普通窗口已回归逐篇关闭目录标签，混合会话保存和恢复仍在开发。见[F-037ap 迭代](iterations/F-037ap-update-mixed-session-after-tab-close.md)。

alpha.369 起，主窗口打开独立文件后可记录已保存的标签，包括同窗的目录文件。关闭标签会更新本窗口持有的会话记录。目录会话仍可在重启后重新授权并恢复，混合会话的重启恢复待接入。见[F-037aq 迭代](iterations/F-037aq-save-mixed-session-from-main-window.md)。

重新授权时，独立文件需要单独选择。即使它位于已授权的文件夹中，后台也不会凭目录权限把它当作已选文件。当前仅在后台验证这项规则，普通窗口仍不会自动恢复混合标签。见[F-037ar 迭代](iterations/F-037ar-reauthorized-mixed-session-candidates.md)。

后台恢复流程会检查重选后文件是否又被改写。选错文件或取消时，不会把这次选择加入最近记录。普通「打开文件」仍会记录成功打开的文件。见[F-037as 迭代](iterations/F-037as-guard-standalone-recovery-snapshots.md)。

混合会话的后台读取按原标签顺序返回整组文档。中途取消会释放本次已经取得的授权，原来打开的文件不受影响。普通窗口仍只支持自动恢复目录标签。见[F-037at 迭代](iterations/F-037at-mixed-session-group-recovery.md)。

混合会话的后台定位已通过代验。正文有变化时，优先找回原段落，再尝试相邻段落。无法可靠定位时保留原源码位置、偏移和滚动比例。普通窗口尚未应用这些混合会话位置。见[F-037au 迭代](iterations/F-037au-mixed-session-block-positions.md)。

alpha.351 开始随滚动位置保存可确认的 Markdown 内容块摘要，无需额外操作。重新授权并恢复主区文档时，即使在原位置前插入了内容，也能回到仍可辨认的原段落。原段落已删除时，优先定位到可辨认的邻近块，再按源码坐标和滚动比例回退。alpha.352 支持单篇恢复，alpha.353 扩展到成组标签。若组内有多篇正文变化，优先处理原活动标签，共用计算时限用完后，其余标签按源码坐标或比例恢复。见[F-037aa 迭代](iterations/F-037aa-checkpoint-markdown-block-anchors.md)、[F-037ab 迭代](iterations/F-037ab-restore-single-tab-by-markdown-block.md)、[F-037ac 迭代](iterations/F-037ac-restore-group-tabs-by-markdown-block.md)。

## 混合会话的重新授权提示（F-037av）

重启后，若会话记录包含独立文件，空白主窗口会提示独立文件数。涉及目录时，「待重新授权的目录」会标出会话中的目录。点击「重新选择」，在系统选择器中选中原目录，核对已重选数量。

打开文档后提示消失。重选进度只表示已选择目录，不保证目录下的文档仍可用。alpha.377 已代验。见[F-037av 迭代](iterations/F-037av-mixed-session-authorization-hints.md)。

## 新旧会话同时存在时的目录恢复（F-037aw）

重新选择原目录后，应用优先按新版会话恢复目录标签和位置。只有缺少新版记录时才会使用旧版。新版记录已清空、无法读取或包含独立文件时，旧版标签都不会自动打开。

如果上次会话包含独立文件，这次只手动打开目录内的文档，下次重新授权时就会恢复这次打开的目录标签。关闭最后一个标签后再重启，主区保持为空。alpha.378 已代验。见[F-037aw 迭代](iterations/F-037aw-authoritative-session-recovery.md)。

## 恢复一个独立文件标签（F-037ax）

如果退出时只开着一篇独立文件，重启后点击「会话记录」里的「重新选择并恢复标签」，在系统选择器中选回原文件。应用会打开当前磁盘上的正文，恢复固定状态、编辑或源码模式，并尽量回到上次的位置。关闭标签后，文件仍留在本次窗口的文件树里。

取消恢复或选错同名文件后，可以再试。请在加入其他目录或打开其他文档之前恢复。alpha.379 已代验。见[F-037ax 迭代](iterations/F-037ax-standalone-tab-recovery.md)。

## 一起恢复目录文档和一篇独立文件（F-037ay）

重启后，先在「待重新授权的目录」里逐个重选标有「会话中的目录」的原目录。扫描结束后，点击「重新选择并恢复标签」，选回上次单独打开的那篇文件。请在恢复前暂缓打开其他文档或添加其他目录。

取消选择或选错文件时，已选目录会保留，可以再试。整组核对通过后，所有标签按原顺序一起出现，恢复固定状态、各自的模式、上次的活动标签和可用的位置。关闭独立标签后，本次窗口的文件树仍保留它。再次启动时只恢复尚未关闭的标签。alpha.380 已代验。见[F-037ay 迭代](iterations/F-037ay-mixed-tab-recovery.md)。

## 逐篇选择独立文件，一起恢复标签（F-037ba）

上次单独打开了多篇文件时，先重新选择会话涉及的目录。如果没有目录，直接点击「选择独立文件」。每次选一篇，顺序不限。看到「独立文件已选 1/2」后，点击「选择下一个独立文件」继续。

在选择器里按 Esc、选错或选重，都可以接着选。选齐前主区保持为空。全部核对通过后，标签按上次的顺序一起出现。alpha.383 已代验。见 [后台验证](iterations/F-037az-stepped-file-reauthorization.md)和[窗口迭代](iterations/F-037ba-window-stepped-file-recovery.md)。

## 误点普通「打开文件」后继续恢复（F-037bb）

如果重启后误点「打开文件」，在系统选择器里按 Esc 取消，再用会话提示里的按钮继续。已选目录和独立文件的进度会保留。通过普通「打开文件」成功打开文档后，本次恢复结束。从「最近独立文件」重新打开的流程不在本次调整范围内。alpha.384 已代验。见 [F-037bb 迭代](iterations/F-037bb-cancel-ordinary-picker.md)。

## 主窗原生全屏（F-038a）

点击 macOS 窗口绿钮进入全屏，也可用「窗口 → 切换全屏」或 ⌘⇧F 切换。主窗的命令面板也可搜索并执行「切换全屏」。切换后保留活动文档、各标签的编辑或源码模式和未保存内容。退出全屏后，侧栏恢复原来的开合状态和宽度。即使在全屏状态退出后重开，无保存偏好时仍按普通窗口尺寸恢复侧栏默认宽度。见[F-038a 迭代](iterations/F-038a-native-primary-full-screen.md)、[F-038c 迭代](iterations/F-038c-fullscreen-restore-regression.md)。

从全屏状态退出应用后，重开仍是全屏。按提示重新选择原目录和独立文件，选齐后标签按原顺序恢复。切换全屏时，主区保留活动标签、固定状态、文档模式和正文位置。见 [F-038d 迭代](iterations/F-038d-fullscreen-mixed-session.md)。

## 主区标签跨组拖放（F-036d）

把主区常驻标签拖到另一组的目标标签前后，即可同时改变固定状态和位置。目标组为空时，拖动期间在标签行下方显示落点。左侧为「固定到此处」，右侧为「移到普通标签」。键盘可组合使用固定、取消固定和组内左右移命令。见[F-036d 迭代](iterations/F-036d-primary-tab-move-between-groups.md)。

## 恢复文件树展开状态（F-029c）

重启后通过系统选择器重新授权原目录，会恢复手动折叠的根和手动展开的子目录。同名目录分别记忆。临时定位或新建文档带来的展开仅在当前窗口生效。见[F-029c 迭代](iterations/F-029c-restore-directory-expansion.md)。

## 上次工作区目录（F-029b）

重启后，主面板可显示「待重新授权的目录」。通过「重新选择」打开系统目录选择器，选中原目录后即可在工作区使用。可用「移除记录」清除历史条目。见[F-029b 迭代](iterations/F-029b-workspace-root-roster.md)。

## 主区标签组内排序（F-036c）

在固定组或普通组内，把文件名拖到目标标签的左半或右半，插入线会指示放置位置。也可在命令面板执行「在组内左移当前标签」或「在组内右移当前标签」。排序在当前窗口会话内生效。见[F-036c 迭代](iterations/F-036c-primary-tab-order-within-group.md)。

## 主窗口编辑、源码与独立阅读（F-030b）

普通主窗打开 Markdown 默认进入编辑模式。按 ⌘⇧M 在编辑和源码之间切换，每个标签分别保留模式。要阅读，点击「在阅读窗口打开已保存版本」或「在阅读窗口打开当前未保存内容」。阅读窗内可切换纸页和墨夜主题，按 ⌘W 回到主窗。旧的内联阅读按钮和主窗阅读主题命令已移除。见[F-030b 迭代](iterations/F-030b-main-window-editing-and-source.md)。

## 独立阅读窗显示前两张本地图片（F-022e）

在已保存或未保存的阅读快照中，前两处符合条件的本地 PNG/JPEG 可分别显示。首图无法读取时仍会尝试第二张，后续图片保持占位。每张最多 8 MiB，两张共用 24 MiB 逻辑预算，按编码长度和像素数计费。超出任一上限的图片保留占位。见[F-022e 迭代](iterations/F-022e-two-authorized-images-in-independent-reader.md)和[F-022f 迭代](iterations/F-022f-larger-authorized-images-in-independent-reader.md)。

## 在独立阅读窗查看未保存正文（F-021h）

编辑或源码模式有未保存修改时，点击「在阅读窗口打开当前未保存内容」。子窗展示点击当时的只读正文并标记「未保存快照」。当前文档已获授权的本地 PNG/JPEG 可显示，包括草稿中新加的相对链接。授权失效、越界或超限时，该处图片保留占位。主窗可以继续编辑、保存或撤销。关闭后重开可以查看更新的内容。见[F-021h 迭代](iterations/F-021h-open-current-buffer-in-independent-reader.md)和[F-022g 迭代](iterations/F-022g-authorized-images-in-unsaved-reader.md)。

## 粘贴单张图片（F-053b）

在当前工作区中打开已保存、可写的文档，在编辑模式的普通单行段落或独立空行按 ⌘V，可粘贴单张不超过 1 MiB 的 PNG 或 JPEG。应用保存到同目录 `assets` 后插入相对链接。撤销会移除链接，图片仍留在磁盘。单独打开文件时，先加入其所在工作区才能写入资产。见[F-053b 迭代](iterations/F-053b-publish-pasted-raster-image.md)。

## 独立阅读窗显示本地图片（F-022d）

F-022d 在 alpha.274 验证了首张本地 PNG/JPEG 及安全边界。F-022e 随后接入第二处。图片需在现有授权内，无法读取的图片和远程资源保留占位。见[F-022d 迭代](iterations/F-022d-one-authorized-image-in-independent-reader.md)。

## 多标签切换与资源观察（F-039a）

普通 WK 已验证五个标签中切回后台文档可继续原来的编辑或源码模式。固定文档的草稿、文末位置、选区和撤销都在。本轮记录资源观察，没有新增用户操作或调整缓存。见[F-039a 迭代](iterations/F-039a-observe-wk-inactive-tab-resources.md)。

## 独立阅读窗复制选区（F-056a）

在独立阅读窗选中正文后按 ⌘C，剪贴板提供纯文本和保留基本排版的安全 HTML。复制包含可见链接名和代码正文，排除链接目标及应用按钮。富文本超限时复制完整纯文本并提示。若正文选区本身超限，请缩小选区后重试。见[F-056a 迭代](iterations/F-056a-copy-independent-reading-selection.md)。

## 图片粘贴（F-053a）

alpha.273 的隔离实验台验证了系统 PNG 入站。普通窗口的资产写入与链接插入随后由 F-053b 接入。见[F-053a 迭代](iterations/F-053a-paste-single-raster-image.md)。

## 按最近使用顺序切换主区标签（F-036b）

短按 Control+Tab 在当前标签和最近使用的另一标签之间往返。按住 Control 连按 Tab 可轮换候选，松开 Control 才激活，Esc 可取消。固定分组、视觉顺序和文件树保持原样。仅作用于当前窗口主区。见[F-036b 迭代](iterations/F-036b-recent-primary-tab-switch.md)。

## 固定主区标签（F-036a）

通过文档操作区或命令面板固定和取消固定当前标签。固定标签归到左侧，仍可单独关闭。关闭后重新打开会建立未固定标签。见[F-036a 迭代](iterations/F-036a-pin-primary-document-tabs.md)。

## 多标签性能基线（F-069a）

已建立 1、5、20、50 标签的合成观察脚本，验证切换后正文、模式、选区和撤销，并记录控制器耗时和内存。此轮没有界面变化。见[F-069a 迭代](iterations/F-069a-multitab-performance-baseline.md)。

## 独立阅读窗查找（F-041e）

在独立阅读窗按 ⌘F 打开右上角查找栏。可选区分大小写与全词，Enter 到下一项，Shift+Enter 到上一项，Esc 关闭。只查当前快照的可见正文，主窗查询保持独立。见[F-041e 迭代](iterations/F-041e-independent-reading-find.md)。

## 独立阅读窗复制代码（F-048d）

在独立阅读窗的代码块上使用「复制代码正文」。剪贴板只包含显示的代码正文，不包含 Markdown 围栏或语言标签。按钮可用键盘聚焦并激活。见[F-048d 迭代](iterations/F-048d-independent-reading-code-copy.md)。

## 独立阅读窗主题（F-021g）

打开已保存版本后，可在阅读窗上方选择纸页或墨夜。主题作用于当前阅读窗，重开默认纸页。切换时按原可见内容块保留位置。见[F-021g 迭代](iterations/F-021g-independent-reading-themes.md)。

## 在独立阅读窗打开已保存版本（F-021f）

文档已保存时，点击「在阅读窗口打开已保存版本」。阅读窗显示打开时的已保存版本，当前只打开一份，可用 ⌘W 或红灯关闭。主窗保留编辑位置和模式。有未保存修改时可按 F-021h 查看当前正文。见[F-021f 迭代](iterations/F-021f-open-saved-reading-window.md)。

## 独立阅读快照容量（F-021e）

alpha.264 实验入口覆盖已支持的单文件上限 1 MiB。需先打开已授权且无未保存修改的文档，阅读窗显示这次快照。普通启动的正式入口待下一片。见[F-021e 迭代](iterations/F-021e-full-size-reading-snapshot.md)。

## 草稿恢复（F-066）

F-066b 已验证私有检查点的排他发布与跨进程读回，目前是合成文件实验，尚无用户可用的草稿恢复入口。见[F-066b 迭代](iterations/F-066b-private-checkpoint-publication.md)。

## 独立阅读窗口的已保存快照（F-021d）

F-021d 在 alpha.263 实验入口验证当前已保存文档可投递到独立阅读窗口，首轮范围 64 KiB。打开后显示该次快照，主窗后续编辑独立进行。见[F-021d 迭代](iterations/F-021d-saved-reading-snapshot-probe.md)。

## 独立阅读窗口（F-021）

F-021c 在 alpha.262 实验开关下验证独立阅读窗口、安全只读渲染，以及子窗关闭和主窗未保存保护。实验展示固定合成文档。正式文档打开入口和主窗模式迁移待接入。见[F-021c 迭代](iterations/F-021c-isolated-reading-window-probe.md)。

## 主副分栏（F-031）

F-031a 在 alpha.258 隔离实验台验证文件树、主区和副区从左到右排列，两区各至少 160 CSS px。键盘调整、收起及实体鼠标拖动已验。正常文档工作区的副区入口和原生窗口下限待接入。见[F-031a 迭代](iterations/F-031a-primary-secondary-layout-probe.md)。

alpha.324 普通窗口的文档承载已接入主区容器，副区保持收起。侧栏显示、调宽及已打开文档的模式和草稿保持。见[F-031b 迭代](iterations/F-031b-ordinary-primary-region-shell.md)。

F-032a 已在隔离模型验证持久文档的区域路由，普通窗口的打开和移区交互还未接入。见[F-032a 迭代](iterations/F-032a-document-region-routing.md)。

alpha.304 的合成路由实验台可验证双击打开、显式移区、满载回退和最后一篇移出时收起。实验只用合成文档，普通窗口无此入口。见[F-032b 迭代](iterations/F-032b-document-region-workspace-lab.md)。

alpha.323 的真实文件移区实验可加入一个测试目录。单击只选中，双击或按 Enter 按最后活动区打开；已有文档留在原区，副区空间不足时在主区打开并提示。普通窗口没有新的副区入口。见[F-032c 迭代](iterations/F-032c-real-workspace-tree-region-open.md)。

普通窗口仍按文档保持当前位置。alpha.305 已复验切换标签、切换编辑与源码模式，以及重新读取后返回新位置。见[F-035a 迭代](iterations/F-035a-document-viewport-ownership.md)。 alpha.306 进一步复验滚动快照和故障后的安全源码位置，正常操作入口不变。见[F-035b 迭代](iterations/F-035b-editor-scroll-ownership.md)。 alpha.307 已复验两篇文档各自的撤销、重做、选区，以及重新读取后继续编辑。见[F-035c 迭代](iterations/F-035c-editor-dispatch-ownership.md)。 alpha.308 已复验中文候选期间阻止保存、切标签和切模式，上屏或取消后恢复。见[F-035d 迭代](iterations/F-035d-editor-interaction-ownership.md)。 alpha.309 复验普通窗口的列表续写、源码选区和缩进、自动换行。见[F-035e 迭代](iterations/F-035e-editor-command-target-ownership.md)。 alpha.310 复验快速打开后的编辑器焦点，以及窗口正文搜索打开并选中命中。见[F-035f 迭代](iterations/F-035f-editor-location-target-ownership.md)。 alpha.311 复验编辑器折叠快捷键、按钮和各模式限制。见[F-035g 迭代](iterations/F-035g-editor-folding-command-ownership.md)。

alpha.313 的隔离布局实验可同时查看两个只读合成编辑器，已核对选区、折叠、滚动锚点与后台视图重挂。普通窗口没有实验入口。见[F-035h 迭代](iterations/F-035h-dual-readonly-editor-lab.md)。

alpha.314 在同一隔离实验台可打开双草稿。只有活动文档可输入；⌘Z 各自撤销，退出不保存合成内容。真实双视图中文候选仍待补验。见[F-035i 迭代](iterations/F-035i-dual-active-editor-lab.md)。

alpha.315 的独立实验入口支持用系统选择器打开两篇 Markdown、把活动文档移到副区或移回、在副区实际保存。保存会修改原文件；普通窗口未开放副区入口。见[F-035j 迭代](iterations/F-035j-real-document-region-lab.md)。

alpha.316 同一隔离实验可打开三篇，其中最多两篇在副区纵向平铺。空间不足时保留原位置；副区文档缩到 33px 时只显示标题和分隔线。两篇可分别编辑保存，关闭后相邻文档接收空出的高度。见[F-035k 迭代](iterations/F-035k-real-secondary-document-stack.md)。

alpha.318 隔离副区分隔线可鼠标拖动，也可聚焦后用上下方向键按 8px 调整。缩到标题时仍保留草稿和选区，展开可继续编辑。见[F-035l 迭代](iterations/F-035l-real-secondary-document-divider.md)。

alpha.319 隔离副区可用 ⌘⇧M 切换活动文档模式，⌘F 打开活动源码文档的查找。各篇保持自己的模式和查询，移回主区仍可继续查找。见[F-035m 迭代](iterations/F-035m-real-secondary-mode-search-ownership.md)。

alpha.320 隔离副区可拖动文件名在副区内排序；聚焦标题后也可用 Option+↑/↓。文档带着自己的高度，活动文档和草稿保持。见[F-035n 迭代](iterations/F-035n-real-secondary-document-reorder.md)。

alpha.321 隔离窗口可把副区文件名拖到主区正文，原文档成为主区活动标签，保留模式、草稿和选区。最后一篇移回后副区收起。见[F-035o 迭代](iterations/F-035o-secondary-title-drop-to-main.md)。

alpha.322 隔离窗口可把主区标签拖入已展开的副区，文档追加到底部并成为活动文档。空间不足时会提示，松开后保留原布局；收起时不能拖入。见[F-035p 迭代](iterations/F-035p-main-tab-drop-to-expanded-secondary.md)。

alpha.393 隔离窗口已支持折叠。激活文档后，在编辑或源码模式下按 ⌘⌥F 可折叠或展开当前标题章节。用行左侧的按钮折叠代码围栏，编辑模式还可折叠 YAML 元数据。点击折叠处即可展开。副区文档缩到只剩标题栏再恢复时，原有折叠和草稿仍保留。见 [F-035q 迭代](iterations/F-035q-real-region-fold-commands.md)。

## 崩溃草稿恢复（F-066）

F-066a 已验证合成草稿的日志写入、检查点整理和重启读回。此轮沿用 alpha.257，现有 App 尚未写入真实草稿，也未提供恢复入口。见[F-066a 迭代](iterations/F-066a-recovery-journal-probe.md)。

## 窗口正文搜索与索引（F-064）

F-064bs 的 alpha.257 已验证「当前窗口」的筛选下拉框。多个文件夹和独立文件的已扫描条目合计在 256 以内时，可选择文件名、包含路径和排除路径。无筛选、筛选后正文及授权上限沿用现有规则。见[F-064bs 迭代](iterations/F-064bs-pick-filters-in-larger-windows.md)。

F-064br 的 alpha.256 已验证当前窗口可手动输入文件名或路径条件，从多个目录和独立文件的合计 256 个条目中缩小范围。去重后仍最多读取 32 篇、合计 128 KiB 正文。见[F-064br 迭代](iterations/F-064br-filter-larger-window-search.md)。

F-064bq 的 alpha.255 已验证独立文档命中定位。若目录已显示同一文件，拒绝从独立路径定位。关闭标签后的独立文件仍可从当前窗口搜索结果重开。见[F-064bq 迭代](iterations/F-064bq-locate-retained-standalone-search-entry.md)。

F-064bp 的 alpha.254 已验证单个大目录的筛选下拉框。可从已扫描条目选择文件名、包含或排除路径，选项会填入现有筛选语法。见[F-064bp 迭代](iterations/F-064bp-pick-filters-in-larger-folders.md)。

F-064bo 的 alpha.253 已验证单个超过 32 篇的文件夹可手动输入 file:、path: 或 -path: 缩小范围。最多检查 256 个已扫描条目，正文仍最多 32 篇、合计 128 KiB。见[F-064bo 迭代](iterations/F-064bo-filter-larger-single-root-search.md)。

F-064bn 的 alpha.251 已验证正文命中按目标文件核验。定位可以打开或复用目录中的指定文档，查询覆盖上限沿用现有设置。见[F-064bn 迭代](iterations/F-064bn-locate-one-search-entry.md)。

F-064bm 的 alpha.250 已验证连续修改并提交正文查询时，旧查询先收尾，等待中的只执行最新请求。旧进度不会覆盖最新结果。见[F-064bm 迭代](iterations/F-064bm-latest-window-search-query.md)。

F-064bl 使用 alpha.248 比较了两种有界查询。直接搜索在两档合成语料中的中位耗时均更低，普通窗口继续使用直接搜索。见[F-064bl 迭代](iterations/F-064bl-index-candidate-search-cost.md)。

F-064bk 的 alpha.248 已验证可信工作区可显式更新同根索引，并在符合条件时补齐清单。恢复需要当前观察和文件证明，普通窗口沿用直接搜索。见[F-064bk 迭代](iterations/F-064bk-refresh-observed-workspace-index.md)。

F-064bj 的 alpha.247 已验证内部补齐落后一代的清单。仅在完整授权名册匹配时补写，原生索引文件保持不变。见[F-064bj 迭代](iterations/F-064bj-reconcile-active-index-catalog.md)。

F-064bi 的 alpha.246 已验证同范围的内部索引更新。目标名册无变化时只读核验。有变化时先提交一批，再核对完整名册并替换清单。普通窗口仍沿用现有搜索路径。见[F-064bi 迭代](iterations/F-064bi-refresh-active-index.md)。

F-064bh 的 alpha.245 已验证可信工作区可为已授权、已建立观察的一个根目录显式建索引。观察失效、取消或正文变化会拒绝迟到结果。普通窗口仍沿用现有搜索路径。见[F-064bh 迭代](iterations/F-064bh-prepare-observed-workspace-index.md)。

F-064bg 的 alpha.244 已验证内部空槽准备。写入和只读重开共用一个租约，核对完整文档名册后才发布清单。普通窗口仍沿用现有搜索路径。见[F-064bg 迭代](iterations/F-064bg-prepare-cold-index-cache.md)。

F-064bf 的 alpha.243 已在隔离夹具验证内部释放已收尾的索引槽。新授权范围可以重新使用该槽，旧请求无法修改新索引。窗口继续沿用现有搜索路径。见[F-064bf 迭代](iterations/F-064bf-release-finalized-index-slot.md)。

F-064be 的 alpha.242 已在隔离夹具验证内部按序清理名册和确认记录。每次只清理指定的一份，v4 继续保留。见[F-064be 迭代](iterations/F-064be-index-reclaim-remove-sidecar.md)。

F-064bd 的 alpha.241 已验证固定 v4 收尾清单可记录两份旁车的身份。此时两份旁车仍保留，槽位继续拒绝重新启用。见[F-064bd 迭代](iterations/F-064bd-index-reclaim-finalizing-catalog.md)。

F-064bc 的 alpha.240 已在隔离夹具验证内部移除已确认的空待回收目录。私有槽和三份控制记录继续保留。见[F-064bc 迭代](iterations/F-064bc-remove-confirmed-empty-index-directory.md)。

F-064bb 的 alpha.239 已验证内部持久确认待回收目录已空。确认后目录、原清单和名册仍保留。见[F-064bb 迭代](iterations/F-064bb-staged-index-empty-confirmation.md)。

F-064ba 的 alpha.238 已在隔离夹具验证内部显式清理单个待回收成员。同一序号重试只复核原成员，目录和两份控制记录继续保留。见[F-064ba 迭代](iterations/F-064ba-staged-index-remove-one-member.md)。

F-064az 的 alpha.237 已验证内部缺失审计可核对待回收索引的现存成员和字节。审计只读取控制记录和元数据。见[F-064az 迭代](iterations/F-064az-staged-index-purge-progress-audit.md)。

F-064ay 的 alpha.236 已验证待回收索引可生成固定文件名册，并在占用中单列其字节。原清单和索引文件保留。见[F-064ay 迭代](iterations/F-064ay-staged-index-purge-roster.md)。

F-064ax 的 alpha.234 已验证有效待回收索引仍计入内部逻辑占用。统计会在位置、清单或文件失配时拒绝给出数值。见[F-064ax 迭代](iterations/F-064ax-staged-index-cache-footprint.md)。

F-064aw 的 alpha.233 已验证内部显式移动可把准备后的私有索引移入待回收位置。保留清单和文件，未释放磁盘空间。见[F-064aw 迭代](iterations/F-064aw-retired-index-stage.md)。

F-064av 的 alpha.232 已验证内部退役槽可记录回收准备状态，并在新进程复核。记录保留索引原目录和文件。见[F-064av 迭代](iterations/F-064av-retired-index-reclaim-intent.md)。

F-064au 用合成索引验证了同槽目录排他移动。产品缓存仍只提供内部退役和预检。见[F-064au 实验](iterations/F-064au-retired-index-exclusive-stage-probe.md)。

F-064at 的 alpha.231 已验证内部回收预检，可核对退役摘要、原生格式和实际文件名册。预检保留文件，普通窗口继续使用直接搜索。见[F-064at 迭代](iterations/F-064at-retired-index-reclaim-preflight.md)。

F-064as 的 alpha.230 已验证私有索引可在内部退役时记录文件身份摘要。摘要用于后续核对，索引文件仍保留。见[F-064as 迭代](iterations/F-064as-retired-index-inventory-seal.md)。

F-064ar 的 alpha.229 已验证内部私有索引逻辑退役。退役槽不会再被读取或更新，保留文件仍计入缓存占用。见[F-064ar 迭代](iterations/F-064ar-retire-private-index-cache.md)。

F-064aq 的 alpha.228 已验证内部只读索引可同时要求观察凭据和显式预算。普通窗口继续使用直接搜索。见[F-064aq 迭代](iterations/F-064aq-observed-budgeted-index-search.md)。

F-064ap 的 alpha.227 已验证内部工作区的观察失效凭据。普通窗口自动观察与直接搜索继续沿用现有行为。见[F-064ap 迭代](iterations/F-064ap-workspace-watch-invalidation-hint.md)。

F-064ao 的 alpha.226 已验证内部只读索引的显式逻辑字节预算。缓存超预算时不会打开原生会话。窗口仍使用直接搜索。见[F-064ao 迭代](iterations/F-064ao-index-read-byte-admission.md)。

F-064an 的 alpha.225 将普通直接搜索正文合计提高到 128 KiB。筛选前最多 32 篇，单文件和定位仍限 64 KiB。见[F-064an 迭代](iterations/F-064an-direct-search-128-kib.md)。

F-064am 的 alpha.224 将普通直接搜索扩大到筛选前 32 篇。正文合计 64 KiB，文件夹、当前打开绑定和独立文件句柄各最多 16。见[F-064am 迭代](iterations/F-064am-direct-search-32-documents.md)。

F-064al 的 alpha.223 将直接搜索的覆盖、句柄和字节预算与原生索引分开。窗口现有上限仍为筛选前 16 篇、查询正文合计 64 KiB。见[F-064al 迭代](iterations/F-064al-separate-content-search-budgets.md)。

F-064ak 用同一授权工作区对照了直接搜索和严格热重开。两档合成语料命中一致，普通窗口仍使用直接搜索。见[F-064ak 迭代](iterations/F-064ak-authorized-search-cost-comparison.md)。

F-064aj 的 alpha.222 已验证内部工作区可以查询匹配的现有私有索引，命中使用当次扫描条目。普通窗口仍使用直接搜索。见[F-064aj 迭代](iterations/F-064aj-trusted-workspace-readonly-index.md)。

F-064ai 的 alpha.221 已验证严格重开时核对原生索引实际保存的全部行。名册失配时拒绝查询，普通窗口仍使用直接搜索。见[F-064ai 迭代](iterations/F-064ai-verify-native-index-roster.md)。

F-064ah 的 alpha.220 已验证现有私有索引的严格只读重开。范围和正文名册一致才启动原生查询，普通窗口仍使用直接搜索。见[F-064ah 迭代](iterations/F-064ah-exact-index-readonly-reopen.md)。

F-064ag 用合成文件连验了授权快照与私有索引的冷建、热重开、单行更新和失效结果处理。沿用 alpha.219，普通窗口仍使用直接搜索。见[F-064ag 迭代](iterations/F-064ag-authorized-private-index-integration.md)。

F-064af 的 alpha.219 已验证已授权单根的内存正文快照。逐篇核对原始字节，文件变更、授权失效或超限时整批拒绝。普通窗口仍使用直接搜索。见[F-064af 迭代](iterations/F-064af-single-root-index-rows.md)。

F-064ae 的 alpha.218 已验证单个授权目录的索引范围身份。同一目录重扫可沿用范围键，旧扫描凭据会失效。普通窗口暂无新增入口。见[F-064ae 迭代](iterations/F-064ae-single-root-index-scope.md)。

F-064ad 的 alpha.217 已验证私有索引槽的只读占用统计。统计按逻辑字节计，目录变化、租约或异常布局会阻止发布计数。普通窗口无新增入口。见[F-064ad 迭代](iterations/F-064ad-private-index-cache-footprint.md)。

F-064ac 的 alpha.216 在隔离 App 数据目录验证私有索引槽。合成快照热重开保持代数并跳过写入。普通窗口继续使用直接搜索。见[F-064ac 迭代](iterations/F-064ac-private-app-index-cache-slot.md)。

F-064ab 的 alpha.215 会在查询中显示已核对的篇数和暂定片段，查询完成后才提供定位。已打开文档的磁盘片段在暂定阶段遮蔽，最终采用核验后的正文和未保存覆盖。取消或范围变化会清除暂定片段。见[F-064ab 迭代](iterations/F-064ab-stream-window-search-previews.md)。

F-064aa 的 alpha.213 已验证逐篇进度的窗口消息协议，进度只属于当前查询。窗口流式显示由下一片接入。见[F-064aa 迭代](iterations/F-064aa-window-search-progress-transport.md)。

F-064z 的 alpha.212 验证了逐篇读取后的内部进度，以及取消、范围失效和打开文档片段遮蔽。窗口在收到最终回执后展示可定位结果，流式界面由后续接入。见[F-064z 迭代](iterations/F-064z-bounded-per-file-search-progress.md)。

F-064y 的 alpha.211 将正文结果按文件分组。每篇最多显示前三处和上下文，更多命中另有提示。可单独点开或用键盘定位每处，未保存正文替换该文件的整组磁盘结果。见[F-064y 迭代](iterations/F-064y-group-content-search-fragments.md)。

F-064x 的 alpha.210 修复了普通目录文档关闭标签后无法从搜索重开的问题。重新查询并点击命中时，通过原目录授权核对内容并定位。见[F-064x 迭代](iterations/F-064x-reopen-retained-directory-search-result.md)。

F-064w 的 alpha.209 在「搜索正文」中用「当前窗口」搜索已加入的目录和顶层独立文件。只有独立文件时可以直接搜索，`root:` 仍优先限定目录。结果区分来源，点击可重开已关闭的独立标签。独立文件被父目录吸收后仍只出现一次，点击目录结果可定位。已打开文档的未保存正文优先。见[F-064w 迭代](iterations/F-064w-window-content-search-with-standalone.md)。

F-064v 的 alpha.208 验证了混合查询与独立文件定位的传输，并沿用现有取消和收尾。普通窗口仍提供原目录搜索，下一片接入全窗口范围。见[F-064v 迭代](iterations/F-064v-mixed-content-search-transport.md)。

F-064u 的 alpha.207 验证了独立文件的内部定位准备。打开的标签复用原版本，关闭的标签通过原句柄准备快照。两种路径都要核对查询所用的正文摘要。独立文件搜索及定位入口仍待窗口接入。见[F-064u 迭代](iterations/F-064u-prepare-retained-search-location.md)。

F-064t 的 alpha.206 验证了目录与保留授权的独立文件可共用一次内部有界查询。可见父目录已有同一文件时只搜索一次。普通窗口仍使用现有的文件夹搜索，独立文件入口和定位由后续接入。见[F-064t 迭代](iterations/F-064t-bounded-mixed-workspace-search.md)。

F-064s 的 alpha.205 验证了独立文件关闭标签后可用原授权读取稳定正文。读取限 64 KiB，保持原文档版本和正文基线。独立文件仍可从文件树重开，普通窗口搜索继续覆盖文件夹。见[F-064s 迭代](iterations/F-064s-retained-standalone-search-snapshot.md)。

F-064r 的 alpha.204 在普通窗口有界查询中直接查找已授权读取的正文，省去每次临时建索引。单根、多根、筛选、未保存覆盖和定位使用相同入口。现有范围仍是 16 个根、筛选前 16 篇、正文合计 64 KiB。见[F-064r 迭代](iterations/F-064r-direct-bounded-window-search.md)。

F-064q 用同一组已读取的 64 KiB 合成正文对照临时重建、热重开和直接匹配。直接匹配在当前有界样本中的成本最低，产品接入由后续切片验证。见[F-064q 迭代](iterations/F-064q-bounded-search-cost-comparison.md)。

F-064p 的 alpha.203 验证了隔离持久索引复用。同内容重开跳过索引写入，单篇变更提交一次增量。默认窗口沿用现有临时索引，复用成本和产品接入另行验证。见[F-064p 迭代](iterations/F-064p-bounded-index-reuse.md)。

F-064o 的 alpha.202 在「搜索文件夹正文」里提供两种范围。默认用选中的文件夹，也可选「所有已加入的文件夹」。输入 `root:` 会缩到指定根，清空后恢复范围选项。同名结果用所属根和相对路径区分，点击即可打开定位。多根查询同样优先使用已打开文档的未保存正文。此轮覆盖已加入的文件夹，最多 16 个根、筛选前 16 篇及正文合计 64 KiB。见[F-064o 迭代](iterations/F-064o-window-folder-content-search.md)。

F-064n 的 alpha.201 在内部传输增加有界多根请求，沿用现有取消和退出收尾。新协议已通过包内原生验证。普通窗口的多根范围控件由后续切片接入。见[F-064n 迭代](iterations/F-064n-multi-root-search-transport.md)。

F-064m 的 alpha.200 加入内部多根查询，一次核对参与查询的已授权目录并共享索引会话与总预算。该能力已经包内原生验证，界面仍使用单文件夹查询。见[F-064m 迭代](iterations/F-064m-bounded-multi-root-content-search.md)。

F-064l 的 alpha.199 把入口改为「搜索单个文件夹正文」。可使用文件树选中的顶层文件夹，也可加 `root:笔记` 指定当前窗口的根。同名根用完整路径区分，选择器会填入该路径。换根会保留其他筛选条件。见[F-064l 迭代](iterations/F-064l-content-search-root-selector.md)。

F-064k 的 alpha.198 支持在同一个筛选栏混用 `path:`、`-path:` 和 `file:`。例如 `path:"项目 甲/" -path:草稿 file:纪要`。路径相对于本次搜索的顶层文件夹，选择器也可以加入包含或排除条件。同名结果附相对路径。见[F-064k 迭代](iterations/F-064k-content-search-path-filters.md)。

F-064j 的 alpha.197 增加文件名筛选。在正文搜索面板输入 `file:笔记` 或 `file:"会议 纪要"`，也可以用文件名选择器填入同一栏。多个条件同时生效，按区分大小写的文件名包含匹配。筛选改变后需要重新查询。见[F-064j 迭代](iterations/F-064j-content-search-file-filter.md)。

F-064h 的 alpha.195 提供单文件夹正文搜索。选中文件树顶层文件夹，扫描完成后点「在此文件夹中搜索正文」。查询区分大小写，每篇显示首个匹配，最多 16 篇、正文合计 64 KiB。已打开文档的未保存正文优先，结果标注来源及 UTF-16 区间。查询状态无法确认时会提示范围不完整。见[F-064h 迭代](iterations/F-064h-single-root-content-search.md)。

F-064i 的 alpha.196 支持点击命中或在结果上按回车，从主区打开或切换到对应标签，并滚动到命中位置、选中文字。定位保留操作焦点和原有未保存内容。文档或目录发生变化时，请重新查询。见[F-064i 迭代](iterations/F-064i-open-content-search-result.md)。

F-064g 的 alpha.193 加入内部查询准入票据。文档授权或写屏障变化后，旧查询的迟到命中会被拦截。已通过隔离实验窗口及授权交错测试。见[F-064g 迭代](iterations/F-064g-document-search-admission.md)。

F-064f 的 alpha.192 加入了默认关闭的合成数据查询实验。实验面板可准备测试目录、查询字面量、取消和关闭。已验证实际窗口通过 RPC 返回命中区间，并在退出时释放测试夹具。见[F-064f 迭代](iterations/F-064f-authorized-search-transport.md)。

F-064e 的 alpha.191 支持对一个已完成扫描的授权目录根发起内部正文查询。包形态验收覆盖中文命中、UTF-16 位置、过期或撤销的授权和缓存清理。当前仍是内部入口，适用 16 个文档和 65,536 字节正文的快照限额。见[F-064e 迭代](iterations/F-064e-authorized-workspace-index.md)。

F-064d 的 alpha.190 支持关闭既有内部缓存后重新打开并继续更新。正式包内已验证恢复提交代数、更新和查询，仍采用 limited-v1 容量。用户可用的工作区全文搜索由后续切片承接。见[F-064d 迭代](iterations/F-064d-index-writable-reopen.md)。

F-064a有限研究已受托Agent代验通过，非用户亲验；真实36篇与合成三档的固定同义验证及有限成本支持Tantivy作为下一持久索引集成候选，尚未交付搜索功能。SQLite初建／长查询回退仍有优势，Rust应用集成成本尚未验证，原200次超时证据保留。授权、未保存内容覆盖、搜索界面及完整F-064仍开放。见[唯一迭代](iterations/F-064a-fulltext-index-evaluation.md)与[可追溯研究物料](../research/f064a/README.md)。

F-064b固定桥可行性实验亦经两轴复核及主线批准受托代验通过：自建小缓存的Rust稳定C ABI→NodeAPI8→Bun worker持久CRUD、重开和严格自然退出六组通过，非用户亲验／正式app验收。原实验未定义close调用及漏观测首红保留；正式typed构建／包内资源接入由后继F-064c方案推进，尚无搜索入口。四项索引服务／调度／缓存／schema义务仍deferred。见[F-064b唯一迭代](iterations/F-064b-tantivy-native-bridge.md)及[持久研究证据](../research/f064b/README.md)。

F-064c已实现内部原生构建、资源完整性核验及有类型的后台会话。环境变量前缀及尾空格清理后的alpha189已完成包内正式资源自建CRUD、19项定向测试及独立空窗口启动／正常退出，主线批准有限受托代验通过，无新增用户入口。1799项全量绿属于上一包alpha187同runtime代码证据，不冒189全量重跑；源码原FINAL002超时仍保留。当前内部 `limited-v1` 容量档仅供小缓存验证，不是产品文档数量或大小限制；不读取用户目录、不覆盖未保存内容、不提供完整搜索。正常运行不下载工具链；开发构建需显式准备固定Rust工具，CI供给与产品运行分开。见[F-064c唯一迭代](iterations/F-064c-index-native-integration.md)。

## 完整目录移入系统废纸篓（F-059b，alpha186有限可用）

最终独立Spec与交叉Standards均0必要有限阻断，主线批准有限非离线受托代验通过；以下实测阶段“待复核”为历史收据，不改变未测边界。

已实现授权目录根和可信子目录，先逐一保护未保存文档，再确认真实完整目录（含隐藏文件、非Markdown文件和附件）一次移入系统废纸篓；取消保留全部内存，先保存结束整次操作，成功后才关闭相关标签。不跟随内部符号链接、不清空废纸篓、不永久删除。alpha186真实WK已验证两篇逐一取消、先保存取消、子目录与根回收、无关源码选区/撤销及浅深/正常退出，待最终独立复核；非用户亲验。当前测试环境可用Option+Tab将取消焦点移到确认，再Return；普通Tab未移动焦点。自然IME/真实OS拒绝或未知/跨卷/离线未测，完整父保持开放。见[唯一迭代](iterations/F-059b-trash-directory.md)。

## 单文件移入系统废纸篓（F-059a，alpha185有限可用）

独立最终 Spec 及交叉 Standards 均0必要有限验收阻断，主线已批准有限非离线受托代验通过。下方待批准为实测阶段原记录，不改变其未测范围。

文件树选中已授权单个 Markdown 文件后，可通过“移入废纸篓”按钮或命令面板进入显式确认，覆盖目录内文件和独立文件。先处理未保存内容，再确认实际 canonical 磁盘目标；“先保存”会取消本次操作，需正常保存后重新确认。系统成功后才移除对应标签与树投影。取消或失败保留原内容；结果未知时保留内存并提供查询，不自动重复移动。链接入口须明确展示实际目标。没有永久删除或清空废纸篓；alpha185历史范围不含整目录，后续目录能力见上方F-059b。

alpha185 已有限真实 WK 受托代验：取消/先保存取消、dirty 放弃后确认、只读与独立文件、无关文档源码/精确选区/撤销、浅深及正常退出；尚待独立最终复核与主线批准，非用户亲验。三份自建文件在系统废纸篓可恢复，未清空。一次 Tab+Return 仅关框未移动，不算键盘确认成功；实际成功路径为重新确认后直接点击。真实 unknown、OS NO、别名并发、自然 IME 与离线未测，详见[唯一迭代](iterations/F-059a-trash-markdown-file.md)。离线留最终人工。

## 最近文档（F-062a，alpha184有限可用）

当前实现记录最近真正激活的20个持久文档，供快速打开空输入展示，并仅在匹配质量相同后使用最近顺序。只展示当前窗口已授权且可复验的文件；关闭标签或移出窗口不删除历史，历史不自动授予访问权限。alpha184有限真实WK已核同名排序、关闭标签、只读/源码/选区/撤销、普通保存后身份保持、重启重新授权恢复、移除过滤和浅深显示，经独立最终复核与主线批准通过，非用户亲验。元数据不可确认时降级提示，不改变正文保存或新增退出确认。新建/复制MRU、自然IME、OS故障/极端规模和离线未实际验，完整根授权恢复及区域路由不冒完成。见[唯一迭代](iterations/F-062a-recent-documents.md)。

## 快速打开（F-063a，alpha183有限可用）

下段为alpha183历史交付范围；alpha184起空查询和MRU同分排序已由上节F-062a接入，替代“空输入暂提示”和“MRU后续”描述，完整主副区路由仍未完成。

`⌘P` 可查询当前窗口已发现文件的文件名和路径，区分同名文件所在根；折叠目录不减少已载元数据范围，确认后在当前主区持久打开，已有文档复用原标签。空输入暂提示输入，不表示最近文档已完成。扫描未完成或快照无法确认会明确提示。alpha183 深色实际补验覆盖跨轮询选择稳定与既有源码/只读聚焦、直接撤销重做；折叠路径鼠标、45 项滚动、浅色、独立查询及命令面板沿用 alpha182 有限证据，不是最新包全矩阵重跑。已通过独立最终复核及主线有限批准，非用户亲验；自然 IME、离线和极端实际大树未测，MRU 同分/空态与完整主副区路由后续接入。见[唯一迭代](iterations/F-063a-quick-open.md)。

## 未保存文档复制（F-058b，alpha180有限可用）

普通未保存文档复制时须显式选择“当前未保存内容 / 磁盘版本”，未选择不能提交；复制后原文档保持未保存、原身份与撤销历史。clean仍默认磁盘，若输入期间变dirty则要求显式选择。alpha180真实WK有限受托代验及最终独立复核通过，主线批准本片，非用户亲验；两版本字节、源状态/选区/历史、取消、浅深与退出保护已核。只读dirty组合、真实1MiB桥接、自然IME和跨卷未实际验；冲突、缺失、保存失败及恢复中的复制消费者留后续，离线留最终人工，完整父保持开放。见[唯一迭代](iterations/F-058b-duplicate-buffer-document.md)。

## 新建文件夹（F-057b，alpha179有限可用）

通过“新建文件夹”按钮或命令面板进入：先确定已授权位置和名称，不补扩展名，成功后在树中选中目录、不打开新标签。只对本 App 当前会话新建的空目录保留展示，重扫及目录同步不使其消失，可继续新建 Markdown 或子目录。其他空目录仍过滤；隐藏关闭时拒绝隐藏名称，开启后可创建。根移除重加及跨重启不恢复例外；可靠确认删除或替换后，原例外永久撤销。

排他创建不覆盖已有项目；失败可能留下私有暂存目录，不自动删除。未知结果只能查询，已创建但未定位只重试原目录定位，不重复创建。alpha179已完成有限非离线受托Agent代验及最终独立复核，主线批准本片通过；中文/嵌套/重扫/隐藏/dirty与undo/创建文件保存/根重加和重启/主题及正常退出有实际证据，非用户亲验。精确选区、自然IME、真实OS故障与跨卷未实际验证；手动目录接受仅正式自动测试覆盖，离线留最终人工，完整父不关闭。见[唯一迭代](iterations/F-057b-create-folder.md)。

## 复制已保存文档（F-058a，alpha178有限可用）

以下为 alpha178 历史范围；当前普通未保存文档已由本页 F-058b 承接，命令统一为“复制当前文档”。冲突、缺失、保存失败与恢复状态仍留后续，不能把下文旧“留 F-058b”理解为这些异常状态已实现。

通过“复制当前文档”按钮或“复制当前已保存文档”命令进入，侧栏隐藏时可用 `⌘⇧P`：仅对已打开、没有未保存变更且磁盘版本可靠的文档提供，复制磁盘原始字节，保留 BOM 与换行格式；原标签、身份、状态和撤销历史不改。对话框固定显示源文件名，建议 `原名 copy`，重名递增，允许修改名称并明确选择已授权目标目录。可读的只读源也可复制；单文件授权不扩大为父目录写权限，没有已授权父目录时须明确选择目标。图片等资产不搬运，相对链接不改写。

副本排他发布、不覆盖；结果未知只查询原操作，已创建但未打开只按原身份重试。失败可能留下私有临时文件，不自动删除。alpha178 已完成源身份/选区/撤销历史、重名、只读独立源、其他 dirty 文档、取消、浅深主题及正常退出的有限受托 Agent 代验，非用户亲验；独立最终两轴 0 必要有限验收阻断，主线批准本片通过，Git 待执行。真实 OS 故障/unknown、自然 IME、跨卷与离线未验；dirty/冲突/恢复版本选择留 F-058b，完整父功能未完成。完整证据及限制见[唯一迭代](iterations/F-058a-duplicate-disk-document.md)。

## 新建 Markdown 文件（F-057a，alpha177有限可用）

通过“新建 Markdown 文件”按钮或统一命令进入：选中文件树目录时使用该明确位置，没有目录选择时先选择已授权根。输入名称后显示最终文件名并后台检查冲突；缺扩展名补`.md`，已有`.markdown`保留。空文件排他创建，不覆盖同名文件、目录或链接，不自动保存其他文档；创建后定位并以编辑模式打开。侧栏隐藏时仍可从命令面板进入。

创建结果不明时查询原操作，不重复创建；已创建但未打开时可按原身份重试，关闭提示不删除磁盘文件。隐藏名要求先开启对应根隐藏显示；没有模板、未命名文档或文件夹创建。alpha176/177组合真实WK验证与最终独立双轴复核通过，主线批准有限非离线受托Agent代验，非用户亲验。中文名、根/子目录、保存重开、旧dirty/源码/选区/撤销、冲突取消、命令入口及浅深有限路径已核；自然IME、跨卷和真实OS故障未测，离线留最终人工。详细证据和失败历史见[唯一迭代](iterations/F-057a-create-markdown-file.md)。

## 目录根移除（F-061c，alpha175有限可用）

真实选中顶层目录后，通过“从窗口移除选中目录”入口查看受影响的打开文档清单；可统一选择保留为独立文件、关闭所列文档，或取消。关闭有未保存内容的文档仍需放弃确认；原本独立打开的文件只关闭标签，不撤销独立授权。磁盘文件与最近记录不删除，成功移除时清除该根的隐藏文件设置。

结果未知时保留原内存并冻结相关操作，主区域提供重试入口；已确认结果后再同步更新文件树与标签。alpha175经真实WK及独立最终两轴复核，主线批准有限非离线受托Agent代验通过，非用户亲验，Git待执行。保留与撤销、关闭与dirty取消、只读、隐藏侧栏命令、隐藏设置重置、无独占打开文档确认及取消、欢迎页最近入口和正常退出已核；精确选区、自然IME及真实剩余根迁移未GUI验证。完整父功能、输入集中回归与最终离线等边界见[唯一迭代](iterations/F-061c-remove-folder-root.md)。

## 独立文件根移除（F-061b，alpha174有限可用）

真实选中文件树顶层独立文件后，可通过“从窗口移除选中文件”按钮或命令解除窗口引用；已打开标签随成功结果一同关闭，磁盘文件和最近记录保留。未保存内容先确认，取消保留；目录及目录内文件不适用。结果未确认时保留内存并冻结相关操作，主正文区域提供“重试确认移除结果”，不依赖侧栏展开；已确认结果但ack失败只禁用新的移除。alpha174已受托Agent完成非离线有限代验，非用户亲验。真实隐藏侧栏正常命令路径已核，失联恢复为controller/service及结构测试组合，不冒真实断链注入；完整目录根移除、自然IME及离线等边界见[唯一迭代](iterations/F-061b-remove-standalone-root.md)。

## 顶层根展示排序（F-061a，alpha173有限可用）

文件树顶层目录与独立 Markdown 文件可混合排序：拖到另一顶层标题行的上/下边缘，或选择根后使用“上移选中根”“下移选中根”按钮及命令。目录中部、子节点、外来拖入和行内按钮不是排序目标。排序仅改变展示，不移动磁盘文件、不改变文档内容或标签；同一窗口隐藏重显侧栏保持顺序，新根追加，已被目录吸收的独立文件不重复展示。

本片仅当前窗口会话，正常退出后的恢复仍待F-029，不持久化临时授权句柄。alpha172用户确认实体根拖动有效，清理版alpha173完成命令排序、未保存正文/撤销保持、折叠/侧栏隐藏、覆盖去重和正常退出补验；最终独立两轴复核通过，主线批准有限片。不是全部用户亲验：清理包实体拖动、外来/非法落点、Escape中断及浅深插入线仍待集中回归，工具拖动失败根因未定；见[唯一迭代](iterations/F-061a-top-level-display-order.md)。根移除、完整键盘汇总与最终离线责任仍开放。

## Emoji 按需候选（F-047d，alpha168有限可用）

编辑模式在可写、单空光标及可靠合法上下文输入`:smi`等前缀时，按需加载固定名称索引。候选显示Emoji与短码；方向键明确选择后Enter或鼠标接受，插入原始`:name:`，一次撤销恢复前缀。仅冒号不弹出，Tab保留原行为；没有选中项时Enter仍按正文/列表原规则处理。源码/只读/safe/多光标不提供入口，不改变已验短码显示语义。

alpha168清理版经真实WK核心补验、最终独立双轴复核及主线批准，非离线有限片受托Agent代验通过，非用户亲验。源码及包内Bun仓库各1522项通过；候选键盘/鼠标、列表Enter、撤销、原文复制、Tab、只读、跨标签与浅深证据分属alpha166及168，具体范围见[唯一迭代](iterations/F-047d-emoji-completion.md)。本轮迟到权限、Esc旧回调及确定性循环依赖已修并回归；偶发ji交互/退出阻断和全量长空白超时按用户允许登记FINAL-ISSUE-001/002，仍未定位或修复，留最终集中处理。自然IME、阅读子窗口、完整父及最终离线保持开放。

## Emoji shortcode（F-047c，alpha165有限可用）

编辑模式把固定gemoji8.1.0已知且满足词法资格的 `:name:` 显示为系统Emoji；触及该结构或有关行内祖先时恢复全部原文，源码始终保留shortcode。代码、Frontmatter、URL/title不转换，未知名称及资格/局部显示预算不足时保留原文。只读显示不授予写入；没有改写磁盘、自动下载图像或新增快捷键。

alpha165源码与包内Bun运行仓库各1489项通过，真实WK短码修改/一次撤销、揭示原文复制、源码隔离与查找、标题折叠、只读两模式拒写、浅深显示和正常退出已取得有限证据；最终独立双轴0必要阻断，主线批准非离线受托Agent代验通过，非用户亲验。完整及部分令牌格式操作均保守拒绝；AX首次选偏等失败保留。自然IME、直接glyph拖选复制、合法Sup真实组合、密集真实视口/完整竞态及RSS未验。按需候选入口由F-047d alpha168有限片承接，旧阅读profile不变，阅读子窗、完整F-047、外观义务和最终离线仍开放，见[唯一迭代](iterations/F-047c-emoji-editing.md)。

## 上下标方言（F-047b，alpha164有限可用）

最终独立Spec/Standards均0必要阻断，主线已正式批准非离线有限片受托Agent代验通过，非用户亲验。以下有限范围不扩大；完整父项与未测边界保持开放。

编辑模式识别 `^上标^` 与 `~下标~`，保留合法内部行内组合；未转义空格/tab及换行不成上下标，转义空格/tab仅在成功结构内显示为空白。选区触及该结构或上下标祖先时显示原标记与反斜杠；源码完整原文、不缩小或偏移基线。GFM仍只有双波浪线删除线，代码和Frontmatter不解析上下标，旧阅读profile不变。来源不可靠或超本地显示预算时保留原文，不改正文/历史。没有新增格式按钮、快捷键或Worker。

alpha163真实窗口暴露普通视口后半段预算不足；窄修后alpha164源码/包内仓库全量各1462项通过，实际WK原样本前后段、引用/列表/Callout、合法组合、源码隔离、浅深主题、折叠恢复、可见选词复制/替换撤销及两模式只读拒写已取得有限证据。正常退出后两份自建正文SHA原样，本有限片经最终两轴复核及主线批准通过，非用户亲验；首次选词重排选错和快捷键未切换事实保留。自然IME、密集真实viewport、完整竞态、图片实际交互、完整F-047、阅读子窗口和最终离线未关闭，失败史及具体范围见[唯一迭代](iterations/F-047b-subsup-editing.md)。

## 固定高亮方言（F-047a，alpha162有限可用）

编辑模式识别 `==高亮内容==`，用当前主题背景强调；光标/选区触及内容时显示双等号，离开后隐藏。源码保留完整原文且不套高亮背景。围栏、行内代码内部及Frontmatter不解释高亮；合法嵌套与链接/图片标签沿固定语法处理。没有新增格式按钮、快捷键或颜色属性，旧阅读仍不启用该方言；完整方言父项与阅读子窗口待后续承接。

alpha162源码/包内Bun仓库全量各1410项通过；实际WK已检查浅深绘制、marker显隐、源码隔离、标题折叠、选词复制/替换与撤销、两模式只读拒绝输入和正常退出，自建样本原样。最终独立双轴0必要阻断，主线正式批准非离线有限片受托Agent代验通过，非用户亲验。自然IME、极端成本、完整竞态、真实图片呈现、完整父项及最终离线未由本片关闭；边界及失败史见[唯一迭代](iterations/F-047a-highlight-editing.md)。

## Frontmatter 编辑原文折叠（F-046a，alpha161 有限可用）

文档首部闭合的 YAML Frontmatter 以原文保留，编辑模式提供箭头、摘要及独立中文命令折叠；源码始终完整显示，切换源码只解除 Frontmatter 折叠，不影响已有标题与代码折叠。独立诊断只检查 YAML 语法，错误不阻止编辑/保存；超操作预算或诊断失败明确提示暂不可用，不转换字段值或执行内容。阅读呈现仍待对应窗口设计，不受本片变更。范围及验证限制见[唯一迭代](iterations/F-046a-frontmatter-editing.md)。

alpha161 经上述真实 WK、正常退出/五份样本 SHA 原样及权限恢复、最终独立双轴0必要阻断，获主线批准非离线有限片受托 Agent 代验通过，非用户亲验。旧阅读仍使用 legacy 语义，不代表新阅读呈现已设计。自然 IME、完整主题矩阵及极端/竞态本批未测，完整父项、阅读专项与最终离线仍保留。

## 编辑/源码围栏代码折叠（F-048c，alpha160有限可用）

2026-10-15，alpha160经真实WK及独立双轴最终复核，主线批准非离线有限片受托Agent代验通过，非用户亲验。提供围栏开行左侧箭头及命令面板“折叠/展开当前代码块”；折叠保留开围栏行并显示语言与代码正文逻辑行数，摘要可展开。标题与代码可嵌套，展开标题保留内部代码折叠，定位隐藏正文展开必要范围；编辑/源码及标签往返保持。只读可操作显示，选区、组合输入与安全降级沿用标题折叠保护。空正文不提供折叠，未闭合或部分解析范围须可靠后才开放。

不包含缩进代码、语法高亮、行号、Enter专项或阅读子窗口；自然IME、多光标真实UI及完整竞态等未测边界和最终离线保留。证据与边界见[唯一迭代](iterations/F-048c-editor-code-folding.md)。

## 编辑/源码标题折叠（F-040a，alpha159有限可用）

2026-10-15，alpha159经真实WK受托Agent代验及独立双轴最终复核，主线批准非离线有限片通过，非用户亲验。编辑与源码共享标题章节折叠：标题左缘箭头在标题 hover/focus 时显示，折叠后常显；点击箭头或省略占位符可切换，命令面板“折叠/展开当前标题章节”及 `⌘⌥F` 提供键盘入口。无正文的标题不显示入口，引用/列表不越过容器，Setext 保留完整标题及下划线行。

只读可折叠，不修改正文、保存状态或正文撤销历史。显式折叠时单空光标若位于被隐藏内容中，会移到标题末尾；多光标或非空选区相交则拒绝并提示。组合输入期间不执行；后续查找/选区进入隐藏内容自动展开。标签往返与编辑/源码切换保留，正文修改及安全降级优先展开。结构尚不可靠时暂不提供入口，部分树仅开放有可靠下一标题边界的章节。阅读子窗口、大纲、代码折叠及跨重启恢复不在本片。证据与限制见[唯一迭代](iterations/F-040a-editor-heading-folding.md)。

## 迁移决定记录：阅读独立子窗口（2026-10-15）

用户已决定阅读模式改为独立子窗口，主窗口（主区及副区）文档仅切换编辑/源码。当时 alpha.158 的阅读仍在主窗口。alpha.279 已完成当前普通主区的双模式迁移，后面的旧入口说明留作历史记录。阅读临时预览规则待调整；预览落点、子窗口数量/文档容量、未保存内容来源与同步、关闭/退出、查找衔接及恢复在对应轮最小设计中处理，不预设行为。

F-041d 未提交跨模式 nearest 候选冻结保留、不自动回滚，暂停按旧模式发布，之后重评跨窗口需要；继续推进不受该决定影响的未完成项。关联 F-021/F-030/F-032/F-041/F-068，完整父项和义务不关闭。

## 阅读同模式查找（F-041d，alpha158有限可用）

阅读正文就绪后按`⌘F`查找可见文字，支持大小写、全词、完整计数、上下项、当前项与视口高亮；只读可查、不修改正文、不提供阅读替换。条件逐文档保留，阅读跨标签重挂沿同语义段恢复当前项。代码只查正文，Callout可见标题、净化HTML及当前实际显示的图片alt纳入；隐藏URL/Markdown标记/App状态文案不纳入，不跨图片物体、块或表格cell拼词。图片状态变化重算，真正超出有限视口高亮数量时显示受限，映射或准备失败明确重试。

alpha158同模式非离线有限片经独立最终双轴复核与主线批准，受托Agent代验通过，非用户亲验；已提交推送 `4184df9` 并核对远端一致。跨模式nearest候选因阅读独立子窗口决定冻结保留，后续衔接在[唯一迭代](iterations/F-041d-reading-visible-search.md)重评；完整F041d/F041/OBL056不关闭。首次未就绪按键不承诺立即生效，自然物理IME及最终离线仍未验。

## 阅读行内代码换行修正（alpha155，F-041d 前置窄修）

阅读模式的行内代码将 LF、CRLF、CR 换行分别呈现为一个空格，不修改 Markdown 原文、canonical 位置或撤销历史；代码块和 HTML 原文回退不受影响。有限自动测试、实际 CRLF 样本和独立最终复核已通过，其他未实测边界见[F-041d 唯一迭代](iterations/F-041d-reading-visible-search.md)。此窄修随alpha158同模式有限片交付，不代表跨模式查找已经完成。

## 系统默认应用打开（F-060b，alpha147 有限可用）

当前文档操作区及命令面板提供“用系统默认应用打开”，只打开磁盘版本，不自动保存 App 内修改；只读文档也可打开，未保存内容及撤销历史保留。无文档、丢失或不安全状态禁用。alpha147已通过有限非离线代验，见[唯一迭代](iterations/F-060b-open-current-default-app.md)；不修改默认关联或提供自定义程序/参数，默认应用可能就是本 App。

## Finder 定位（F-060a，alpha146 有限可用）

F-060c（alpha169）提供文件树选中项的“在 Finder 中显示选中项”按钮及统一命令：支持根目录、含 Markdown 的子目录、文件节点和独立文件；定位本身不打开标签、不保存或改正文。当前单击选中，双击或 Enter 打开；也可方向键选中后移到定位按钮执行。失效或替换目标拒绝；SDK 返回只代表请求已发出，不承诺 Finder 一定展示。本片已完成真实 WK/Finder 非离线受托代验，非用户亲验；既有长空白超时仍留最终处理，详见[本轮记录](iterations/F-060c-reveal-workspace-item.md)。

F-060d（alpha170）提供“用默认应用打开选中文件”按钮及统一命令，仅对文件启用，根和子目录禁用。打开磁盘版本，不自动保存当前修改，也不新增本 App 标签；与 Finder 定位共用在途保护。系统默认关联可能是本 App，返回仅表示请求接受。已完成真实WK/Xcode非离线有限受托代验（非用户亲验），见[本轮记录](iterations/F-060d-open-workspace-default-app.md)。

当前文档操作区提供“在 Finder 中显示当前文档”，也接入统一命令；支持编辑、阅读、源码、只读和未保存文档，不保存或改正文。按钮可通过键盘聚焦并按回车；无文档、文件丢失或不安全状态禁用。alpha146 已通过非离线有限代验，范围与限制见[唯一迭代](iterations/F-060a-reveal-current-document.md)。SDK调用不代表系统一定展示成功，不显示成功提示。系统默认编辑器、目录消费者和跨重启授权不在本片。

## 最近独立文件（F-029a，alpha.145 非离线有限片已代验）

真正空窗口（无根、文件条目和标签）显示最多20条最近独立文件记录；成功通过系统选择器打开时按规范路径去重并排到首位，重启仍保留。支持逐项移除和清空，仅删除最近记录，不删除正文。记录仅包含必要元数据，不含正文。点击“重新选择并打开”需系统选择器重新授权；取消不更新记录，选择另一文件不会将旧项改指向它。记录不可用会明确提示，普通打开仍可用。此功能不等同自动恢复工作区或标签，单纯关闭标签也不清除文件树条目。实际代验与未测边界见[唯一迭代](iterations/F-029a-recent-standalone-files.md)：最小窄高度、自然IME及离线最终人工未由本轮覆盖；完整根/树/组合恢复仍后续。

前轮 F-048b 已实际提交推送 `fb56f2701fa785dbbfb487b5f5583a20e6903053`，远端 main 已核一致；下方该片待 Git 为此前历史。

## 编辑模式复制代码块正文（F-048b，alpha144）

在编辑模式的代码块上右键选择“复制代码块内容”，准备完成后点击或用方向键配合Enter/Space复制纯正文；不包含围栏标记与语言。只读文档也能复制。失败可重新准备，不会自动复制；普通正文及源码保留原生菜单，阅读入口不变。菜单聚焦时，误送到其背景正文的可取消文本输入会被阻止；关闭后正常编辑不受影响。复制关闭后保留原选区、正文与历史，菜单期间浏览器可能临时显示命中词选区。

本片经实际WK及最终独立双轴复核，主线批准非离线受托Agent代验通过，非用户亲验。失败历史、工具输入与自然IME区别及未实测边界见[唯一迭代](iterations/F-048b-editing-code-copy.md)。完整F-048、高亮/折叠/行号、专项与offline-final仍开放；Git待主线执行。

## 编辑模式本地图片（F-022c，alpha142非离线有限能力已通过）

本轮已交付编辑模式的本地静态 PNG/JPEG 有限能力：保留当前资产授权边界，图片或占位点击后显露 Markdown 原文；键盘选区触及图片语法时同样显原文，只读文档仍不可写。引用式路径及 alt 内引用使用同代后台语义。源码模式不渲染图片，阅读模式沿既有行为。仅视口附近加载资源，离屏释放资源需求；远程、SVG 等未开放格式不加载。

alpha142实际WK有限验收、最终独立Spec/Standards均0必要阻断后，主线已批准受托Agent代验通过，非用户亲验；Git待执行。沿用编辑器既有超长行保护，受保护行保留图片原文；后台解析失败保留原文并提供重试，全文 canonical 的已知极端成本尚未优化。自然物理IME、完整竞态/RSS、完整父功能、其他格式/插入能力与最终离线人工验收继续开放。实现与实际验证维护于 [F-022c 唯一迭代](iterations/F-022c-local-editing-images.md)。

前轮 F-048a 已实际提交推送 `37ec4f08e82abaab0cef1f9801555ad31bdd895b`；下方待 Git 为历史收据。

## 当前收据补记（2026-10-15）

F-048a alpha141阅读代码正文/复制非离线有限片已获两独立最终复核及主线批准受托Agent代验通过，非用户亲验；正文行为及未测边界见下方功能条目和[唯一记录](iterations/F-048a-reading-code-content-copy.md)，Git待执行。F-051b alpha140已实际提交推送`c8654a9`（主线收据），下方旧待Git为历史；两者完整父功能、专项及最终离线仍开放。

## F-045h alpha138本片正式通过（2026-10-14）

主线正式批准F-045h alpha138非离线有限片受托Agent代验通过，**非用户亲验**。最终独立Spec0必要阻断、Standards14项/938断言通过；源码及包内Bun运行仓库各1056/30750/167，type/full lint/docs通过。Git待主线实际执行，未预写提交或推送。

本片交付固定编辑Table结构、源码纯颜色、可靠cell格式/真实空gap模板及整Table引用兼容，并完成只读原生surface窄修与临时诊断清理。实际动态权限证据为chmod后重新读取，不是watcher实时切换；自然物理IME、完整焦点/系统动态外观/大规模UI性能及首次拒绝后React挂载等未实操边界保留。完整S-02/F-045/F-054、协作义务与offline-final仍开放；135失败、137修复复验及138清理包证据均保留，以下待最终复核记录为历史。

## F-045h alpha138收尾补证（2026-10-14，待最终复核）

同alpha138用既有faultflag启动exec91711，打开tables编辑，呈现故障注入后立即进入安全源码、clean且完整原文保留；选择alpha有AX明确选区证据，CmdShiftB无变化。CmdQ后CUA App quit、exec退出0、PID消失。readonly已恢复644，三样本SHA全部原样，无保存、无网络改动。新增临时诊断已清理，原fault实验仍仅依既有flag存在。此前普通Tab未移焦不等于功能损坏，完整焦点矩阵未验证；本条补足上条待做safe/权限恢复事项，不改写历史。当前仍待最终独立审核与主线批准，不得Git。

## F-045h alpha138待最终复核（2026-10-14）

[F-045h](iterations/F-045h-gfm-table-editor-structure.md)：alpha138/hash `1h5nydskwv1b7`直接解包`/tmp/agentic-direct138.elBVZD`，无faultflag启动exec22897；两独立轴诊断清理0必要阻断，源码及包内Bun运行仓库各1056项/30750断言/167文件，type/full lint/docs通过。当前仅待最终复核，未正式验收、不得Git；完整S-02/F-045/F-054、协作义务及offline-final开放。

无实验UI的真实只读编辑/源码、动态权限重读、工具组合输入取消/提交、退出取消与正常退出、表格单cell格式及历史/跨标签已取得局部证据；三fixture磁盘SHA原样，无正文保存或网络修改。Tab后焦点仍editor，不计遍历成功；readonly权限444尚待恢复644，同包safe实验回归仍待做。自然IME、首次controller拒绝后React挂载等未WK覆盖。OBL-030/064/068/069仅消费者协作，不迁移主责或关闭整项；下方alpha135待验与137局部证据为历史，不改写版本，详见唯一。

## F-045h 已实现待真实验收（alpha135，2026-10-14）

[F-045h](iterations/F-045h-gfm-table-editor-structure.md)：编辑/源码仍显示可编辑Markdown原文，源码仅颜色；可靠cell格式/空gap模板、引用完整表格层级和列表表格内容保护已实现。不是可视化单元格编辑器，暂不列为已验收能力。

两独立代码轴0必要阻断；主线全量1054项/30709断言/166文件及type/full lint/docs/lock检查通过。alpha135/hash `ojkq48m8uyy3`已构建并直接解包启动exec40200，真实WK待验；包内Bun运行仓库测试exec46543进行中，尚无完成结论。未正式验收、未Git。完整S-02/F-045/F-054、协作义务及offline-final保持开放。

## 已代验通过：F-013d 阅读故障恢复（2026-10-14）

[F-013d](iterations/F-013d-reading-fault-recovery.md)已接入文档会话持有的故障通知：阅读没有EditorView时，允许恢复后进入安全源码，保留原文、dirty与撤销历史；busy/frozen/组合输入阻挡时等待解除，不通过关闭未保存文档恢复。源码自动验证与独立代码两轴通过，alpha134经最终独立两轴0必要阻断及主线正式批准，非离线有限片受托Agent代验通过，非用户亲验；Git待实际执行。已有红证据来自opt-in实验注入，不冒称自然故障覆盖；父F-013、完整OBL-070及offline-final保持开放。

## 已代验通过：F-045g 阅读表格（alpha133）

[F-045g](iterations/F-045g-gfm-table-reading.md)在阅读模式呈现GFM表格：表头、对齐、少列补空、多列按表头截取显示，宽表可横向滚动；编辑/源码仍保留完整Markdown，不提供单元格编辑。alpha132已有有限真实WK证据，发现边框误随App主题后已窄修为阅读主题变量，alpha133完成边框复验，独立Spec/Standards均0剩余必要阻断，主线正式批准非离线有限片受托Agent代验通过，非用户亲验；Git待主线执行。完整S-02/F-045、F-054与离线最终人工仍开放。

另发现阅读无EditorView时注入解析故障可能停在安全源码pending提示；这是后续F-013恢复责任，不称已修。本次clean自建样本关闭重开已实际恢复编辑，编辑模式注入故障可进入安全源码；最终正常退出、两样本hash原样、只读样本恢复644。不建议关闭或丢弃未保存内容，完整故障生命周期另行验证。

## 已代验：F-045f 阅读自动链接（2026-10-13）

[F-045f](iterations/F-045f-gfm-autolink-presentation.md) alpha130阅读有限片经真实WK及最终独立两轴复核、主线批准受托Agent代验通过，非用户亲验。阅读模式裸 URL/邮箱按官方 GFM 识别，复用非活动下划线样式；不提供点击打开、预取或邮件执行。实体/转义按官方转换语义解释，中文邻接字符可能纳入链接范围但不丢正文。编辑/源码暂未新增对应识别，完整 S-05、主题包矩阵、自然IME及最终离线保留后续。

组合边界：阅读中的 `~~https://a.b~~。` 按官方 GFM 将末尾 `~~。` 识别为网址部分，不形成删除线；改为英文句点或在结束标记后结束文档则不同。编辑解析尚未接入自动链接，所以此类组合暂有模式差异；不自动改写原文、不以自定义裁剪改变规范。该边界由官方完整组合和独立复跑核实，非三模式一致性已完成。

## 已验收：F-045e 任务项结构缩进（alpha.129）

[F-045e](iterations/F-045e-task-list-indentation.md)允许普通编辑/源码通过既有缩进命令移动可靠任务项及其子项，保留勾选状态、原标记与编号；提升中间项仍按既定规则保留正文顺序，尾随兄弟归入提升项。复杂或不可靠结构整次拒绝，阅读只读。非离线有限片经真实WK、独立最终两轴及主线批准受托Agent代验通过，非用户亲验；工具组合与自然IME、源码多范围及浅色本轮未实操等边界见唯一记录，完整结构与最终离线仍开放。

## 已验收：F-045b / F-045c 任务列表与续写（alpha.128）

[F-045b](iterations/F-045b-gfm-task-list.md) 增加编辑模式下的任务状态切换，以及阅读模式的只读状态显示。有限编辑范围为列表项首个正文段落、标记后同一行有正文的 `[ ]`、`[x]`、`[X]`；源码仍为原文，点击仅改变标记中间一字符并可撤销。本机 Option+Tab 可进入复选框，空格或 Enter 切换一次，普通 Tab 的遍历差异保留。alpha.127有限验收及alpha.128合包鼠标/键盘/阅读/只读回归通过；独立最终两轴与主线批准受托Agent代验通过，非用户亲验。

本批 [F-045c 任务续写](iterations/F-045c-task-list-continuation.md) alpha.128非离线有限范围已通过受托Agent代验：编辑/源码模式在可靠任务首行正文中按 Enter 新建未完成任务；空任务退出或提升，Shift+Enter 在当前项内换行。有序连续编号沿既有规则顺延，原任务 x/X 大小写保留。源码多范围遇任务处理失败时整次普通换行，不部分续写；任务标记内部、复杂或不可靠范围保守回退。真实WK与自动测试各自覆盖范围、自然IME/浅色128等未实操限制见唯一迭代，最终离线仍留人工。

[F-045d 标签过滤](iterations/F-045d-gfm-tagfilter.md) 已完成有限接口及真实WK实验；直接接入现有安全管线仍回退原文，尚未提供标签过滤呈现功能，保持待实现。alpha.131仅为临时实验包，诊断入口已从源码移除，不是新增产品功能。跨行正文任务的编辑控件、完整结构操作仍留后续。

## 已交付：F-045a GFM 删除线（2026-10-13）

[F-045a](iterations/F-045a-gfm-strikethrough.md) alpha.126 支持双波浪线删除线：编辑呈现划线且触及时显露标记，源码保留完整原文仅着色，阅读只读划线。归属固定整体GFMExtension，不提供子语法开关；单波浪线仍为原文，其余GFM能力未交付。非离线有限片经真实WK及工具驱动组合补验、独立最终两轴与主线批准受托Agent代验通过，非用户亲验。自然键盘全矩阵、完整主题/性能及最终离线限制见唯一迭代。

## 已交付：F-043j 星号选区强调（2026-10-12）

[F-043j](iterations/F-043j-selected-emphasis-completion.md) alpha.125：普通编辑/源码中选择合法非空单行正文，输入单个 `*` 包裹为斜体；源码多个范围全部合法才一起包裹，支持一次撤销。不解包已有强调，不扩展空光标配对或粗体升级；首尾空白等不支持的选择回到普通输入，可能替换所选文字，并非禁止输入。非离线有限片经独立最终复核及主线批准受托Agent代验通过，非用户亲验；实测限制、完整父/义务及最终离线保持开放。

## 已交付：F-043i 反引号选区包裹（2026-10-12）

[F-043i](iterations/F-043i-selected-inline-code-completion.md) alpha.124 支持普通编辑/源码选择合法非空单行正文后输入反引号自动包裹为行内代码，只包裹、不解包已有代码。源码多选区全部合法才一起包裹、一次撤销；不支持时回到普通输入（可能替换所选文字），不是禁止输入。空光标配对及完整Markdown补齐仍未交付。非离线有限片经独立最终复核及主线确认受托Agent代验通过，非用户亲验；组合输入与其它未实测限制见唯一迭代，完整父/义务及最终离线保持开放。

## 已交付：F-042b 原生格式菜单（2026-10-12）

[F-042b](iterations/F-042b-native-inline-format-menu.md) alpha.123 已实现原生“编辑 → 切换粗体 / 切换斜体 / 切换行内代码”。普通编辑/源码中聚焦合法选区时使用；阅读、安全源码、只读、组合输入和其它输入框焦点下禁用。既有快捷键与命令面板不变。非离线本片经独立最终复核及主线确认受托代验通过，非用户亲验；父功能及最终离线仍开放，SDK与未实測限制见唯一迭代。

## 已代验：F-043h 文档末尾围栏补齐（2026-10-12）

[F-043h](iterations/F-043h-explicit-fence-completion.md)alpha.122在普通编辑/源码的文档末尾、独立顶层开围栏行末按Enter时补齐内容行与同型同长度闭围栏，首次光标位于内容行。仅单空光标；其他位置、选区、多光标、Shift+Enter保留原行为。补齐可一次撤销，redo沿既有历史光标行为，不承诺回到首次补齐位置。非离线有限片已由受托Agent代验通过，非用户亲验；完整补全及离线验收仍开放。

## 已交付：F-043g 引用段落缩进（2026-10-12）

[F-043g](iterations/F-043g-commonmark-quote-indentation.md) alpha.121非离线有限片经最终独立两轴0阻断、主线确认受托Agent代验通过，非用户亲验。普通编辑/源码中用Tab、Shift+Tab或⌘]、⌘[，按完整触及的引用段落增减一层，同段多光标去重；最外层反缩进成为普通段落。必要时插入结构分隔保持段落独立，未选块内容、层级和顺序不变，支持一次撤销。独立空引用行、lazy/结构Tab、复杂混选及无法可靠验证的邻接结构整次拒绝；即使未选中的邻接lazy内容也可能触发拒绝。只读不修改，安全源码不增加此能力（原有默认空格缩进保持）。源码及包内Bun运行仓库各946项通过，真实证据/限制见唯一迭代。完整父F-043、OBL-058/064与F-043g-offline-final开放。

前轮F-041c已实际提交推送`bbf1ead2e8e8cfa9cf2810906950782e1c44899c`并核远端一致；下方待Git为历史。

本片通过（2026-10-11）：[F-041c](iterations/F-041c-source-replace-all.md)普通源码全部替换alpha.120已由受托Agent代验通过，非用户亲验；最终独立Spec及Standards均0剩余阻断，主线正式确认。源码与包内Bun运行仓库各936项通过，真实WK普通/同文/多行/删除、历史选区、只读/安全/IME工具路径、成本拒绝后恢复、浅深外观及退出已记录，三样本磁盘未变。查找栏展开替换后可点“全部替换”，作用当前文档全部匹配，单次撤销；结果显示匹配数和实际改变数。高开销、结果超既有字节上限或过期操作整次拒绝，不部分修改，不自动保存。Git待实际执行；F-043f已推送231f2eb。父F-041、完整OBL-056、F-028c待决及最终离线仍开放，Worker竞态/自然物理IME/RSS未实操边界见唯一迭代；下方旧状态保留历史。

## 本片通过：F-043f CommonMark 列表结构缩进（2026-10-11）

用法：在普通编辑或源码模式，把光标放在列表正文中，按 `Tab` / `⌘]` 缩进、`Shift+Tab` / `⌘[` 反缩进；也可选择连续同级列表项，连同其完整子树一起调整。源码模式支持多个互不相交的合法组，编辑模式仍为单选区。首项无前兄弟时缩进、顶层项反缩进不改变正文；只读、输入法候选或其他写入守卫期间不执行。需要离开正文键盘焦点时沿用 `⌥⇧M` 焦点出口。

提升中间项时不会重排后续项：例如提升 B 后，原来未选中的后续 C 可能按 Markdown 结构归入 B。数字与列表标记保持原样；有序子列表必要时插入空行，可能呈现松散布局。复杂结构 Tab、无法可靠剥离的 lazy 延续、任务项或含任务项的移动子树、混合不支持结构以及过大的相关列表上下文会整次拒绝并提示，正文不部分修改。此限制针对本次结构调整，不是普通文档大小上限；未拒绝的空格结构、常见 lazy 缩进和代码子树按已验证范围处理。

[F-043f](iterations/F-043f-commonmark-list-indentation.md) alpha.119非离线本片经最终独立verifier确认0剩余阻断，主线正式批准受托Agent代验通过，非用户亲验；Git待实际执行。普通编辑/源码列表结构缩进已局部可用，保持正文物理顺序，提升B及其原后代，尾随未选C按Markdown归入B；必要时增加结构空行而保留marker/数字，首项缩进与顶层反缩进为no-op。复杂Tab、无法可靠处理的lazy延续、任务项及过大的相关结构窗口整次拒绝，不部分修改；引用等完整结构缩进仍未交付。OBL-058局部承接、OBL-064消费者协作，父F-043、完整义务与F-043f-offline-final继续开放；实际证据和未实测边界见唯一迭代。

实际Git收据：F-043e已提交推送`e242e92b1414ea27a2e6647ddf4cd89e37067363`，主线核验远端main同SHA、当时clean。下方F-043e待Git为此前历史，不声明本片已提交。


## 本片通过：F-043e 编辑模式围栏内容缩进与段落 Tab（2026-10-11）

[F-043e](iterations/F-043e-editing-fence-indentation.md) alpha.118非离线本片经最终独立verifier确认0剩余阻断、主线正式批准受托Agent代验通过，非用户亲验；本片编辑模式消费者已可用，Git待实际执行。源码912/26382、包内Bun仓库912/26383分别记录；真实默认编辑装饰/缩进/原子拒绝/历史/焦点出口/系统中文输入源/只读/主题/退出证据及限制见唯一。PID12145已退出，A/B磁盘原样、B644，无当前现场；工具代验非用户自然亲验。父F-043、完整OBL-058/064及F-043e-offline-final开放。

实际Git收据：F-043d已提交推送`3a6213aa02867dd1a90949071b83d9a7e33294f0`，主线核验远端同SHA、当时clean；下方F-043d“Git待执行”为此前历史，不声明F-043e已提交。


## 本片通过：F-043d 普通源码围栏内容缩进与段落 Tab 规则（2026-10-11）

本片用法：在普通源码模式，将光标或选区放在完整顶层代码围栏的内容行，用 `Tab` / `⌘]` 增加一个缩进单位，`Shift+Tab` / `⌘[` 减少一个单位；默认两空格，不删除围栏基线。多行和多光标一次修改、一次撤销；混选围栏标记或不支持结构时整次不改，可能提前关闭围栏的反缩进会明确提醒。普通段落的 `Tab / Shift+Tab` 保持焦点但不改内容。按 `⌥⇧M` 切换焦点模式后，可用 `Tab / Shift+Tab` 离开编辑器；回到编辑器再次按 `⌥⇧M` 恢复上述缩进规则，只读文档也可使用焦点出口。编辑模式、嵌套列表/引用等缩进不属于本片。

[F-043d](iterations/F-043d-source-fence-indentation.md) alpha.117非离线本片经最终独立verifier确认0剩余必要阻断、主线正式确认受托Agent代验通过，非用户亲验；Git待主线实际执行。基线感知普通源码围栏内容缩进、段落Tab规则及必要lazy raw内部热路径已实现；116焦点逃逸与提示文案问题修正后，117真实WK范围/历史/只读/输入法工具路径/退出等证据见唯一迭代。源码908/26239、包内Bun仓库908/26237分别记录；PID9762已正常退出，A/B磁盘原样，无当前运行现场。工具代验非用户自然键盘亲验，未实测边界保留。OBL-058局部、OBL-064消费者协作，完整父F-043/两义务及F-043d-offline-final开放；F-041c成本保护现已用户确认，后续技术方案另轮推进，不随本片交付。

实际Git收据：F-014c已由主线提交推送 `e492c6fb5c39a94268949f85558a3d5a43b24cc8`，远端核验一致、当时工作树为空；本次文档补记本身不声明已提交，下方F-014c待Git为此前历史，既有验收边界不变。

## 本片通过：F-014c 原文独有变化的历史与提交保护（2026-10-11）

[F-014c](iterations/F-014c-raw-only-history-guards.md) alpha.115经最终独立verifier确认0剩余代码及必要验收阻断、主线确认非离线本片受托代验通过，非用户亲验，本片修复可用，Git待实际执行。源码及包内Bun仓库测试均893/20929/143文件；精确raw-only字节/上限由生产seam测试证明，窗口回归不冒称字节或写盘实测，详细证据与未实测限制见唯一迭代。仅局部承接OBL-064，父F-014、完整义务及F-014c-offline-final保持开放。

F-041c隔离实验结果保留，成本保护已获用户确认：极端高开销整次拒绝，普通输入全部替换一次undo，不增加普通大小限制或部分替换；技术方案待继续，尚未生产，OBL-056及完整父/离线仍开放；其他已授权任务不暂停。通用插入路径问题不等同F-041b替换已证实失败，原逐项替换验收范围不被无证据改写。下方F-041c实验待回收为此前检查点。

## 下一片计划：F-041c 普通源码全部替换（2026-10-11）

[F-041c](iterations/F-041c-source-replace-all.md) 隔离公开API PoC已获主线批准，独立Spec/Standards各0隔离实验阻断，executor已获委派启动临时实验，结果尚未返回，不宣称成功；生产未批准、未实现、未验收，不列可用。完整父F-041、OBL-056及F-041c-offline-final开放，离线留最终人工。

F-041b 已提交并推送 `678000d9e0b1a526973f3a42bbfa87d13b4a461a`，主线核验远端 main 同 SHA、当时工作树为空；本次文档补记本身不声明已再次提交。下方F-041b待Git为提交前历史，既有验收及未实测边界不变。

## 可用：普通源码逐项替换（F-041b）

[F-041b](iterations/F-041b-source-single-replacement.md) alpha.114非离线本片经最终独立verifier 0剩余阻断、主线确认受托Agent代验通过，非用户亲验；Git待实际执行。关闭旧意图及113无后续项提示P2修正后两轴无代码阻断，源码/包内Bun仓库均885/20840；实际证据与未实操限制见唯一迭代，PID266已退出、三样本SHA原样。已确认 `⌘H` 继续隐藏 App，替换通过查找栏按钮进入，替换快捷键以后统一设计；本轮不是编辑模式或全部替换交付。完整父F-041/OBL-056及F-041b-offline-final开放，仅本片可用，不以切片完成完整父功能。

- 普通源码中 `⌘F` 打开查找，点击“展开替换”，填写替换文字后点击“替换当前”；`⌘H` 仍隐藏 App，不是替换快捷键。可用 Option+Tab 聚焦按钮，再按 Space/Return 操作；普通 Tab 跳过的观察保留，不宣称普通 Tab 已实测可用。
- 每次只改当前一项，不对多个光标分别替换。替换内容按字面处理，`$1` 和反斜杠不是模板；空文本删除，替换框 Return 输入换行而不执行替换。
- 变更后自动定位下一项，暂时跳过本次插入区间；没有其他候选时提示“替换完成，没有下一匹配项”，可手动上下导航重新选择。相同内容不制造 dirty 或空撤销步骤，真实修改可一次撤销。
- 替换条件及展开状态按文档保留，收起不清空，关闭文档释放；只读可查找和填写但不能替换。编辑、阅读及安全源码不提供本片替换，全部替换尚未交付。IME组合期间禁止替换。

alpha.113的字面、多行、删除和只读实证与alpha.114提示寿命修正复验分列，不能冒称全部旧路径在114重跑。未实操边界见唯一迭代；完整父/OBL-056及F-041b-offline-final保持开放。

## 可用：普通源码文内查找（F-041a）

[本片](iterations/F-041a-source-document-search.md) alpha.112 于2026-10-11经最终独立复核与主线确认非离线受托Agent代验通过，非用户亲验，Git待实际执行。

- 在普通源码正文中按 `⌘F` 打开右上角悬浮查找栏，输入普通文字，可切换区分大小写和全词；支持粘贴多行、查找Markdown标记及URL，不支持正则或替换。
- 查看全文计数，用上下项按钮、`Return` / `Shift+Return` 循环导航；显式导航选择正文匹配范围。`Escape` 关闭并恢复文档焦点，输入法组合期间不抢取消或导航。
- 只读普通源码也可查找，不写正文。查询、选项、当前项及开闭状态按文档分别保留；切换标签不共用，关闭文档清除，不保存搜索历史到磁盘。
- 全词按字符类别边界，不是中文自然语言分词；除大小写选项外不增加兼容字符等价，如 `1` 不匹配 `①`、ASCII字母不等同全角字母。匹配高亮按视口生成，当前项单独强调；受限时不假称全部高亮。
- 离开普通源码隐藏查找并保留条件，返回重算；编辑/阅读可见正文查找及安全源码查找尚未交付，不将源码结果冒充其他模式结果。

完整 F-041、OBL-056 仍实现中，`F-041a-offline-final` 留最终人工。实际竞态、Worker超时、RSS、物理自然输入与系统动态主题等未实操边界见唯一迭代，不扩大本片证据。

## 可用：基础行内格式命令（F-042a）

在普通编辑或源码正文中，按 ⌘⇧B 切换粗体、⌘⇧I 切换斜体、⌘E 切换行内代码；也可从正文按 ⌘⇧P 打开命令面板选择对应中文命令。保留原 ⌘B 侧栏行为。

- 合法单行文本选区可包裹；恰好选择完整同类节点或其内容、或光标在其内容内，可去掉该节点的格式。合法空位置插入并选中“文本”模板。
- 源码多选区一次处理；任一范围不合法则整体拒绝，不只修改部分选区。跨行、半个已有结构、解析未就绪等显示不可用；从树或设置打开面板不借用正文选区。
- 只读、阅读、安全源码及输入法候选期间不执行格式写入。行内代码去格式保留内部 padding 空白；若需精确恢复格式操作前的字符，使用撤销。操作复用文档撤销/重做历史。

[本片](iterations/F-042a-inline-format-commands.md) alpha.111 非离线本片已获最终独立复核及主线确认受托代验通过，Git 待实际执行。普通编辑/源码粗体、斜体、行内代码统一命令及现有面板已实现；未新增完整 Markdown 重写或浮动工具栏。真实证据、历史失败及未实测边界见唯一迭代，非用户亲验；父、完整 OBL-057/064 与最终离线保持开放。

## 可用：CommonMark 列表续写（F-043c）

[本轮](iterations/F-043c-commonmark-list-continuation.md) alpha.109 非离线本片已受托 Agent 代验通过，非用户亲验，Git 待实际执行。编辑与普通源码模式中，Enter 续写 CommonMark 无序/有序列表，保留标记及嵌套；连续后项自动顺延，手写不连续编号不强行归一。空项 Enter 退出当前层级，Shift+Enter 在当前项内换行；操作可撤销，多选区在同一事务处理。中文候选由 CM 原生组合保护先处理；只读、阅读及安全源码不执行本片列表命令。

任务项留 F-045，不含引用续写、结构 Backspace/Tab。解析覆盖不足或结构冲突安全回退普通换行，不承诺任意跨结构选择；失败历史、未实测边界、完整父义务与最终离线保持开放。当前无运行现场，临时诊断已撤除，未保存验收样本文档。

## 已验收：括号与引号配对（F-043b，alpha.104）

[本轮迭代](iterations/F-043b-contextual-pairing.md) 于 2026-10-10 非离线本片受托 Agent 代验通过，独立最终复核 0 阻断、主线确认，非用户亲验；Git 待实际执行，父及最终离线开放。

编辑/普通源码输入 `(`、`[`、`{`、ASCII 单双引号时按邻近文本配对；选中正文输入开启符可包裹选区。空光标前方已有相同闭合符时跳过；引号前奇数个反斜杠表示转义，只插入一个引号。词内撇号正常插入，不增加配对。源码混合多范围在一次事务内分别处理，共用历史；不改变未触及正文行尾。

阅读/只读不写入，安全源码不启用配对，中文候选期间避让原生输入。没有反引号、三引号或 Backspace 成对删除，也不增加设置。具体邻域规则与实际/受控证据、未归因工具批量差异及未实测范围见唯一迭代，不承诺所有语言字符串语义。

## 已验收：普通源码多选区（F-044b，alpha.103）

[本轮迭代](iterations/F-044b-source-multiple-selections.md) 于 2026-10-10 非离线本片通过，独立两轴 0 阻断、主线确认；自然中文 IME 与非候选 Escape 为用户亲验，其余为受托代验。Git 待执行，父与最终离线仍开放。

普通源码使用 ⌘点击或 ⌘⌥↑/↓ 添加光标，配合 Shift 选择形成多范围；输入、删除、替换共用单步历史。复制多个范围使用原生组合，粘贴行数与范围数相同时逐范围分配，否则各范围插入同一文本。Escape 保留主选区，再按可收敛非空主范围。离开普通源码进入编辑、阅读或安全降级仅保留主范围，undo 不恢复这些模式的多范围；普通只读文档仍可选择/复制，禁止写入。IME、冻结及失效编辑器遵循上下文守卫，快捷键不作用于设置或树。

本片不提供矩形/列选择、⌘D 或新设置。旧批量工具 Escape/typeText 差异保留未归因，不把其结果描述为自然键盘行为；详见唯一迭代。前轮 F-043a 已实际提交推送 `e1361e17a8a9d18081cfa3e92b3a0edfd9ed02f6`。

## 已验收：源码自动换行设置（F-043a，alpha.102）

[本轮迭代](iterations/F-043a-source-line-wrapping.md) 于2026-10-10非离线本片受托 Agent 代验通过，非用户亲验，Git待实际执行。

设置 → 通用 → 编辑器中的“源码自动换行”默认开启。关闭后普通源码长行不自动折行，可横向滚动；重新开启恢复软折行，行号始终按逻辑行计算。偏好全局持久化，已开文档显示时与新开文档遵循同一设置；切换不改正文、选区或撤销历史，重排维持内容位置但不保证像素位置完全不变。

编辑、阅读和安全降级源码仍保持既有换行行为。普通源码中的围栏行随全篇偏好，编辑/阅读围栏内部专项不在本片。设置可鼠标切换；本次 macOS 实测可从通用标签按 Option+Tab 进入面板、再 Option+Tab 到复选框，Space 切换。普通 Tab 曾跳过该控件，不宣称该路径已支持。保存设置未确认时显示中文提示，可重新读取，不将失败当作已持久化。

自然 IME、动态改变系统主题及最终离线检查保留未实测边界；父功能及完整义务未关闭。

## 已验收：源码行号与当前行（F-044a，alpha.101）

[本轮迭代](iterations/F-044a-source-line-navigation.md) 在普通源码模式默认显示逻辑行号、当前逻辑行与行号提示，软折行不重复编号；编辑、阅读和安全降级不附加。无新设置、命令或多光标，alpha.101 非离线本片已受托 Agent 代验并经最终独立复核、主线确认通过，非用户亲验；故障隔离、选区/历史和实际同步缺陷修复证据见唯一迭代。

使用 `⌘⇧M` 进入普通源码模式即显示逻辑行号和当前行；软折行不重复编号，长逻辑行可见部分整体提示。切回编辑或阅读不显示行号；安全降级保留无装饰隔离。没有新增设置或多光标。跨标签/模式保持选区与历史，本轮修复了恢复 viewport 后首次撤销/重做正文已变却误报命令失败的状态同步问题。完整父范围与离线最终人工仍开放。

## 已验收：目录自动观察（F-027e，alpha.97）

[本轮迭代](iterations/F-027e-descriptor-directory-watch.md) 已完成非离线本片受托 Agent 代验并经最终独立复核、主线确认通过，非用户亲验。加入目录、完成扫描后无需新增按钮，根状态显示建立中、自动观察中或“自动观察受限，请手动重新扫描”；允许目录内增删 Markdown 后自动安全核对树，不把观察中等同磁盘实时同步。隐藏策略及 `.git`/目录符号链接排除保持；未变化节点尽量保留选择/展开，正文及未保存编辑、选区/历史不自动刷新。Root 身份变化时受限，不接纳同路径替代目录；恢复原授权对象后可手动重扫恢复。本轮自动增删、恢复及编辑状态保持已有实际证据，限制详见唯一迭代。

关闭观察资源异常且无法确认全部清理时，停止目录后台并明确提示重新启动应用；这种异常不宣称仅点击重扫即可恢复。该故障路径由受控测试覆盖，未在真实窗口制造。EV_ERROR 仅源码错误分支核对，未实际注入。Git 待实际执行，离线最终人工及完整父范围继续开放。

## 已验收：目录安全重扫（F-027d，alpha.96）

在文件树根目录右侧点击“重新扫描”（按钮获得焦点后也可用Return）。已完整扫描的目录会先安全核对候选，保留当前树，待完整结果校验后一次更新；未完成扫描的目录继续使用恢复扫描途径。未变化节点尽量保持原句柄及有效选择/展开状态，删除或身份变化的节点不按同路径强行复用。

重扫不重新读取打开文档正文，不保存或清除未保存编辑，不重置选区/撤销历史；长目录核对不会全程冻结编辑器，必要保存结算仅在开始前短暂保护。失败时保留上次可见结果并显示提示，普通轮询不会让显式重扫失败提示自行消失；恢复目录后成功重扫会清除提示。操作结果未知时只核对原操作，不自动重新提交；当前目录仍可独立刷新，不能据树变化推断原操作成功。

本节 F-027d 的历史范围仅手动重扫；当前自动观察见上方 F-027e。仍没有可靠重命名跟随或正文自动刷新。离线最终人工、完整父功能与未实操边界仍开放。

[F-027d](iterations/F-027d-atomic-folder-rescan.md)alpha.96非离线本片已受托Agent代验通过，最终独立verifier 0剩余阻断、主线确认，非用户亲验；源码/包内各777项及真实WK证据保留，Git待实际执行：complete根现有重扫接候选/接受，所有refresh统一完整分页暂存后原子发布；noncomplete保留恢复途径，无自动watch/正文刷新，不绕过F-028c，不新增全局编辑冻结。实际重扫、失败恢复及编辑状态回归已验证；未实操边界与alpha.95未知toast保留。OBL-005/016局部、011延期，父/离线开放。前轮F-027c已提交推送`d80171040089facd4950790814eeeb69cff34012`，远端main同SHA、当时干净；权限测试历史未归因观察保留。

## 内部服务已通过：目录候选安全接受（F-027c，无用户入口）

[F-027c](iterations/F-027c-directory-candidate-acceptance.md)alpha.94 非离线内部服务已受托Agent代验通过，最终独立复核0剩余阻断、主线确认，非用户亲验，Git待实际执行。后台复扫确认与指定候选一致后安全接受，并提供有界幂等结果确认；无UI/RPC/watch，不自动刷新正文，不改变现有重扫/隐藏操作。前端分页一致性后续F-027d承接，内部服务通过不代表当前用户可操作自动更新；父功能及离线余项保持开放。F-027b已提交推送`de027433f1d350d0a4adc0ee6086434fbde602b1`，远端main同SHA、当时干净。

## 内部基础已通过：目录核对候选（F-027b，无用户入口）

alpha.93非离线内部服务本片经独立verifier 0阻断及主线确认，受托Agent代验通过，非用户亲验。此能力只有后台私有候选/核对结果，不接受发布，不改变当前文件树/授权/正文，无UI/RPC/自动watch，因此不是用户可操作的自动刷新功能。首次权限测试红作为未归因非阻断观察保留，未宣称修复。父功能、完整义务与最终离线人工仍开放，Git待实际执行。以下规划段为历史。

[F-027b](iterations/F-027b-controlled-directory-reconciliation.md) 主线已批准内部候选方案，待独立核对后实现；只提供后台私有候选及核对，不提供UI/命令/RPC/自动watch，不接受发布、不刷新当前文件树或打开正文。F-027c后续接接受发布与分页一致性，不能把内部基础写成当前用户可用功能。前轮F-026c已实际提交推送 `e1e792ce26024fd5df935a5e2f0f55933280fa5e`，远端main同SHA，当时干净。

## 已通过：统一多根文件树（F-026c，非离线本片）

alpha.92 非离线本片正式通过：用户自然Space路径亲验，其余受托Agent代验，最终独立verifier 0剩余阻断并经主线确认。目录根与独立文件在同一树中显示；单击选择、文件双击/Enter打开或激活，方向键/Home/End导航、Space仅选择、目录Enter收展；根按钮切换隐藏文件或重新扫描。已有文档的模式、选区及历史按已验证路径保持。未新增临时预览、拖放或最终排序；诊断不属于正式产品能力。父范围、最终离线人工及记录中的未实测限制仍开放；Git待实际执行。下方候选说明保留历史。

alpha.92 用户亲验点击目录名后自然Space不改正文、文件或目录，必要复验通过；结合其他Agent代验，本片非离线验收完成候选，待最终verifier，不预写可用验收或Git成功。统一树在一个滚动区域呈现目录根与独立文件；单击选择，文件双击/Enter持久打开，已开文档仅激活并保持模式/选区/历史，目录Enter展开/收起。方向键导航，Home/End到首尾，Space仅选择；根按钮控制隐藏文件与重扫，隐藏规则下的独立文件例外仍保留。诊断实验台不属于正式产品能力；不新增预览、拖放或最终排序。父范围、离线最终人工和自然IME等未实操限制继续开放。以下alpha.87记录为历史，不能替代当前alpha.92结论。

[F-026c](iterations/F-026c-unified-workspace-tree.md) alpha.87 仅增加 opt-in 内存焦点诊断辅助，目前已打开 cover 并取得一次16条诊断记录，采集已停止；部分实读事件表明工具Space输入路径不能当作自然Space激活验证，根因未知、未修复。诊断不是正式产品功能，统一树完整代验仍未完成，不列入可用能力；旧版本局部结果不替代新版验收。沿用单击仅选择、双击/Enter持久打开，不新增预览、拖放或最终排序。父功能、离线最终人工及F-028c撤销历史待用户保持，未验收、不得Git。

## 内部服务基础：接受与结果确认（F-028b，非离线本片已受托代验）

F-028b 已由主线实际提交推送 `3ef744de93d7eae34707fc9ff10441d1ed192946`，ls-remote 核验远端 main 同 SHA，当时 git status 为空。下方待 Git 状态保留为提交前历史；本片非离线内部服务受托代验范围、F-028c 待用户决定及父项/离线开放状态不变。

[F-028b](iterations/F-028b-external-refresh-acceptance.md) alpha.84 非离线内部服务本片经独立最终 verifier 核对 0 阻断，主线确认受托 Agent 代验通过，非用户亲验；Git 待执行。仅更新服务内存基线，不写磁盘、不等同 durable 保存；无 UI/RPC/用户命令，不自动刷新当前正文。F-028c 撤销历史选项已询问用户、待决定，不默认清空或仅处理无历史文档绕过；自动刷新仍不是可用功能。完整父范围与 F-028b-offline-final 保持开放，不断网；F-026c 仅调查未启动。

## 内部服务基础：外部刷新候选（F-028a，非离线本片已受托代验）

F-028a 已由主线实际提交推送 `37e35ee7cedc82cf297520352b79e76b0aa93893`，ls-remote 核验远端 main 同 SHA，当时 git status 为空；下方待 Git 文案为提交前历史。非离线内部服务受托代验结论不扩大，父 F-028 与 F-028a-offline-final 继续开放。

[F-028a](iterations/F-028a-external-refresh-candidates.md) alpha.83 内部候选读取、绑定检查与丢弃服务非离线本片经独立最终 verifier 核对 0 阻断，主线确认受托 Agent 代验通过，非用户亲验；Git 待执行。不提供自动刷新操作或改变当前窗口正文；窗口仅做启动/退出 smoke，自动刷新与冲突流程仍未交付，不列入可用功能。F-028a-offline-final 留最终统一人工，不执行网络隔离，父 F-028 保持开放。

前两片 F-026b/F-027a 已提交推送 `ef1768d2cbde5b85027c54d7cac8d584924ea811`，主线 ls-remote 核验远端同 SHA；当时仍有本片草案未跟踪，不宣称全工作树干净。下方待 Git 文案为提交前历史，验收执行者和非离线范围不变。

## 当前主窗口侧栏布局（F-026b，非离线本片已验收，2026-10-05）

通过“显示文件树”/“隐藏文件树”按钮、查看菜单或 `⌘B` 切换侧栏；拖动侧栏与正文之间的分隔线调整宽度，也可聚焦分隔线用方向键调整。隐藏保留文件树展开/选择、已打开文档、未保存正文和模式；再显示恢复上次主动展开宽度，空间不足时临时夹取，窗口扩大后恢复。正常退出并重启恢复当前主窗口的显隐和宽度，但本片不恢复根授权或文档会话。

用户本次仅确认分隔线指针验证通过；既有非指针路径及新进程布局恢复为 Agent 代验，不改写为用户逐项亲验。详见 [F-026b 唯一迭代](iterations/F-026b-window-sidebar-layout.md)。父 F-026、副区和多窗口等后续范围开放，F-026b-offline-final 留最终人工、不执行。alpha.82 组合的指针待验 Git 阻碍已解除，提交推送仍待主线实际核验。下方 2026-10-04 待验/暂缓记录为历史，以本节为准。

## 外部变化提示（F-027a，alpha.82 非离线本片已受托代验）

[F-027a](iterations/F-027a-open-document-external-changes.md) 非离线本片已受托 Agent 代验通过，非用户亲验。2026-10-05 用户确认 F-026b 分隔线通过，组合指针待验阻碍解除，Git 待主线核验；此前暂缓历史保留于唯一迭代。打开文档后，外部修改、删除、替换或暂无法检查会显示中文提示；不自动刷新当前正文，不改变编辑 dirty、历史或模式。自身成功保存经身份/hash 复核后不当成外部修改；随后真实外改仍提示。即使正文未编辑，尚未接受的外部变化也会在关闭、清空、重读或退出等丢内容动作前要求确认，取消保留内存；明确重开接受新正文后旧提示清除。本片不提供自动刷新、可靠 rename 或完整冲突处理。父 F-027 / 完整 OBL-005/016 开放，OBL-011 延期；F-027a-offline-final 留最终人工，不断网。

F-026b 并列保持 alpha.81 指针拖动待确认、整片未通过、不得 Git，范围及失败历史见下方与唯一迭代；不得用 F-027a 启动覆盖其待验责任。

## 历史：并列待验：F-026b 主窗口侧栏布局（2026-10-04）

[F-026b](iterations/F-026b-window-sidebar-layout.md) alpha.81 非指针路径及新进程布局恢复已实证，独立最终代码复核 0 阻断；指针拖动仍待确认，整片未通过、不得 Git，当前包保留运行，详细证据见唯一迭代。仅当前窗口显隐/主动宽度记忆和布局恢复，不恢复根授权或文档会话、不实现副区/多窗口；手册本片仍为规划，未记作可用。父 F-026 开放，本片无主承接义务，F-026b-offline-final 留最终人工、不执行。前轮 F-026a 已提交推送 `9f26ab027a46af40c5c6759357eb7420baf07e66`，远端一致、当时干净。

## 前轮结论：F-026a 非离线本片已代验（2026-10-04，历史）

[F-026a](iterations/F-026a-root-hidden-files.md) alpha.76 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立最终 verifier 0 阻断，主线收尾检查通过。每根隐藏开关、持久偏好及来源/状态保持已实证，alpha.75 partial 失败与授权修复、未实操边界保留。父 F-026 仍实施中，OBL-008 协作余项开放且主承接不变，F-026a-offline-final 留最终人工、不执行。Git 待主线实际核验。

## 每根显示隐藏文件（F-026a，alpha.76 非离线本片已受托代验）

每个目录根标题旁有“隐藏：显示 / 不显示”开关，默认不显示；可点击或聚焦后按 Space / Enter 切换，行为经统一命令处理。开启后渐进扫描隐藏 Markdown 及有效目录分支，关闭后隐藏；各根独立，`.git` 目录与后代始终排除。

偏好保存在 App 数据区，不写工作区。清空后重新选择同一目录，或重启后再次显式授权该目录，会读取上次偏好；不会自动恢复根或授权。显式打开的隐藏文件被扫描覆盖时去重，关闭隐藏后恢复原独立入口；仅从目录打开的隐藏文件关闭显示后仍保留标签、正文及授权，但不变成独立入口。已打开文档的未保存内容、模式与历史保持。

本片不包含完整侧栏宽度/隐藏、根恢复或搜索/索引消费者；离线测试留最终人工。详细证据、失败修复与限制见 [F-026a 唯一迭代](iterations/F-026a-root-hidden-files.md)。

## 前轮结论：F-022b 非离线本片已代验（2026-10-04，历史）

[F-022b](iterations/F-022b-directory-reading-images.md) alpha.74 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立最终 verifier 0 阻断，主线收尾检查通过。实际目录覆盖/子根吸收扩权、跨根隔离、隐藏独立文件例外及状态保持见唯一迭代；验证限制保留。父 F-022 / OBL-010/031 仍实现中，F-022b-offline-final 留最终人工。Git 待主线实际核验。

## 目录范围内的阅读图片（F-022b，alpha.74 非离线本片已受托代验）

加入文件夹并实际扫描覆盖文档后，阅读图片可使用所属目录根内的 PNG/JPEG。例如 `root/notes/a.md` 的 `../assets/a.png` 仍相对 `notes` 解析，但允许读取 `root/assets`；授权根不是链接解析基准。先打开独立文件再加入根，或先加入子根再加入父根时，图片授权和失败缓存自动更新，无需重新读取正文，未保存内容、模式及位置保留。

独立文件原有父目录边界不变；显式打开的隐藏 Markdown 因未被默认目录扫描覆盖，仍保留独立文件及原资产授权，不自动扩大范围。越界文件或 symlink 继续拒绝，跨文档同名图片隔离；切阅读主题复用图片。其他格式、远程加载、编辑模式消费者及离线专项未由本片提供或验收。证据与限制见 [F-022b 唯一迭代](iterations/F-022b-directory-reading-images.md)。

## 前轮结论：F-025a 非离线本片已代验（2026-10-04，历史）

[F-025a](iterations/F-025a-safe-folder-workspace.md) alpha.73 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立 verifier 最终 0 阻断，增量 33 项 / 208 断言及主线收尾检查通过。实际多根覆盖、派生打开保存、状态保持和设置隔离/正常退出证据见唯一迭代，alpha.71/.72 失败保留历史。单击仅选择，非最终预览；父 F-025 与 OBL-004/007/008/015/023/039 完整责任仍实现中，F-025a-offline-final 留最终人工，不断网。Git 待主线实际核验。

## 安全多根工作区（F-025a，alpha.73 非离线本片已受托代验）

从欢迎页、侧栏或命令面板“加入文件夹”选择目录，可在同一窗口并列加入多个目录和独立 Markdown 文件。目录渐进扫描，只展示有效 Markdown 分支；加入外层目录会吸收覆盖的子根与普通独立文件，已打开标签的模式、未保存正文及历史保留。单击树中文件仅选择，双击或聚焦后 Enter 常驻打开；再次打开已有文档只激活。

默认不显示隐藏项、`.git`、空目录或非文档分支，不递归目录链接；显式打开的普通隐藏 Markdown 保留独立文件例外，隐藏目录根无此例外。遇到坏链接等局部错误，会提示“部分项目无法访问，结果未完整”；不将部分结果称为扫描完成。派生文档复用现有编辑、保存与阅读模式，保存后仍可继续加入目录；设置打开期间阻止编辑输入，避免设置键盘动作改动正文。

正式移除根、监听、恢复、完整树交互和单击临时预览尚未由本片提供；图片授权不随目录根扩大。离线验证留最终人工。实际验证与资源保护边界见 [F-025a 唯一迭代](iterations/F-025a-safe-folder-workspace.md)。

## 前轮结论：F-023a 非离线本片已代验（2026-10-04，历史）

[F-023a](iterations/F-023a-safe-reading-html.md) alpha.70 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立 planner 与 verify_html_acceptance 最终均 0 阻断，Git 待主线实际核验。真实 WK 安全呈现/完整源码降级、dirty 撤销及模式/主题/外观和退出证据已记录；WK 未实测 sentinel/网络探针或新开第二文档，Chrome/集成证据不冒充 WK。首开失败与工具超时保留历史；F-023a-offline-final 留最终人工，不断网，父 F-023/完整 OBL-032 及后续范围开放。

## 有限安全 HTML 块（F-023a，alpha.70 非离线本片已受托代验）

阅读模式可显示独立完整的零属性安全 HTML 块，例如小写 p/strong/em/列表/引用等；编辑和源码仍保留原文。危险标签、任何属性、不完整写法、行内 HTML 或净化/规范化改变内容时显示原始源码，块级降级另给中文原因，不改写正文。

HTML 图片、链接、SVG、脚本及其他资源/交互均未开放；源范围与 Canonical 内容不同也保守回退。单块/正文/块数与结构有限额，第257个HTML块起显示源码；主题切换复用安全内容。alpha.70 非离线本片于2026-10-04受托Agent代验通过，非用户亲验；性能限制、失败记录与实际证据边界见 [F-023a](iterations/F-023a-safe-reading-html.md)，离线专项仍未验收、留最终人工。

## 前轮结论：F-022a 非离线本片已代验（2026-10-04，历史）

[F-022a](iterations/F-022a-local-reading-images.md) alpha.69 非离线本片于 2026-10-04 经受托 Agent 代验通过，非用户亲验；独立 Spec / Standards 最终均 0 阻断，Git 待主线实际执行核验；已补齐关闭 B 返回、浅/深/当前系统外观、主题复用及正常退出实证，临时文件校验未变。晚回执/释放由单测覆盖，不冒称 UI race 或 RSS；超时和首次测试失败历史保留。F-022a-offline-final 留最终人工，不断网，父 F-022/完整 OBL-010/031 及后续消费者开放。

## 历史入口：本地阅读图片（F-022a，alpha.69）

在单独打开的 Markdown 中使用相对 PNG/JPEG 图片链接或引用式图片，再切到阅读模式；接近视口的图片才加载，同一阅读代际重复引用合并，换阅读主题复用图片。编辑/源码仍显示原文，不修改正文或 dirty。

当前仅支持父目录子树内静态 PNG 与单帧 8-bit 常规 JPEG；授权内 symlink 可用，越界、硬链接、SVG/动画/其他格式及超限或损坏资源显示中文占位。远程图片只显示域名占位、不加载；没有图片点击导航或导入。缓存限当前阅读代际，离开释放，不代表完整跨文档缓存。具体安全资源值、首次测试失败及真实 WK 证据边界见 [F-022a](iterations/F-022a-local-reading-images.md)；alpha.69 非离线本片于2026-10-04受托Agent代验通过，非用户亲验，离线专项仍未验收、留最终人工。

## 前轮结论：F-021b 非离线本片已代验（2026-10-04，历史）

2026-10-04 F-021b alpha.66 非离线本片经用户授权由 Agent 代验通过，非用户亲验；独立 Spec / Standards 最终复核均无阻断。用户要求不修改系统网络、不再尝试断网，真实 WK 离线子项 `F-021b-offline-final` 留最终统一人工确认，仍未验收、不阻塞本片提交及后续推进。唯一证据见 `docs/iterations/F-021b-window-reading-themes.md`；父 F-021/完整 OBL-029、窗口恢复及副区余项保持开放，失败及未证实边界保留。Git 待主线实际执行并核验，不预写成功。

## 历史入口：窗口阅读主题（F-021b，alpha.66）

在 `⌘⇧P` 命令面板执行“阅读主题：纸页”或“阅读主题：墨夜”。纸页为浅暖白衬线排版，墨夜为深蓝灰无衬线排版；只改变阅读正文，App 外观、编辑和源码模式不随之改变。也可先在编辑模式选择，进入阅读时应用。

同一窗口的阅读文档共享选择，切换标签和模式不重置；窗口只在内存保存该选择，新实例默认纸页，重启恢复留后续。切换主题保留同内容块附近位置、不重新解析正文；冻结或输入组合期间不应用切换。不提供外部安装、主题编辑或全局持久化，副区接入尚未实现。实现及证据边界见 [F-021b 唯一迭代](iterations/F-021b-window-reading-themes.md)，非离线本片已于2026-10-04受托Agent代验通过且独立双轴无阻断，非用户亲验；离线专项按用户要求暂不执行，子项 F-021b-offline-final 留最后统一人工确认，不宣称已通过。

## 历史入口：主区阅读与三模式（2026-10-03，alpha.62）

本批三片已由用户授权 Agent 代验通过，非用户亲验；独立复核与临时内容清理完成。下方说明记录 alpha.62 的使用方式。alpha.279 起使用本手册开头的双模式与独立阅读窗入口。

- 普通打开文档默认编辑。右上角无文本按钮可切换编辑/阅读，悬停提示目标模式；命令面板“切换编辑 / 阅读模式”走相同命令。每篇文档独立保持模式，重新打开已有文档只激活，不重复创建标签。
- `⌘⇧M` 进入源码，再次快捷键返回进入源码前的编辑或阅读模式；源码时隐藏右上角切换按钮，不提供额外可见源码入口。模式切换保留原文、编辑选区与撤销历史；位置按当前原文块及相对视口偏移尽量保持，不承诺像素完全一致或跨重启恢复。
- 阅读显示当前内存正文，包含未保存修改；正文不可编辑，撤销/重做不会在阅读中改变正文，但已有未保存内容仍可 `⌘S` 保存。回编辑后继续使用原撤销历史。中文输入组合期间模式切换和保存受保护，确认输入后恢复。
- 阅读支持当前基础 CommonMark 标题、段落、引用、列表和行内样式。HTML 显示不可执行源码，图片显示占位，链接为不可打开的文本；代码块当前保留原文展示。不能将此理解为完整 HTML、资源、链接或扩展语法能力。
- 关闭有未保存修改的文档或退出会确认；取消保留当前正文与状态，放弃不写回临时修改。权限尚未确定时显示“权限确认中”，继续拒绝写入；确认只读才显示“只读”。

本批只提供主区基础阅读，独立阅读主题仍延期；副区、临时预览、会话恢复及完整稳定锚点等未交付。实际证据、版本差异和限制分别见 [F-020b 安全呈现](iterations/F-020b-safe-commonmark-reading.md)、[F-021a 阅读模式](iterations/F-021a-basic-reading-mode.md)、[F-030a 模式与位置](iterations/F-030a-mode-lifecycle-foundation.md)。本片验收不替代完整父功能或义务验收；已提交推送 `b94c5e17177d22858ebca69d2dcbd7628beb1d0d`，远端 main 核验一致；本条后续文档同步尚未提交。

## 当前开发提示（2026-10-03）

当前结论：F-020b/F-021a/F-030a alpha.62 于 2026-10-03 经用户授权由 Agent 代验通过，非用户亲验；独立复核及临时内容清理完成。以下未验收/待 IME 等检查点保留历史，不覆盖当前结论；真实版本及失败边界见唯一迭代。完整父功能、OBL-030/047 仍开放，OBL-029 延期，其他义务不关闭。连续自动推进及验收后 Git 授权保持，已提交并推送 `b94c5e17177d22858ebca69d2dcbd7628beb1d0d`，远端 main 核验一致、当时工作树干净；不预写本条文档同步的提交结果。

当前包已更新 alpha.62，源码/包内各 617 项测试通过，权限文案修正独立复核无阻断，新包已启动并打开 A；实际新版复验仍在进行，未全验收、不提交。alpha.61 跟随系统设置及阅读画面有实际证据，后续恢复深色动作未单独复核设置值；不混作新版证据。以下旧版本检查点保留历史，详细边界见唯一迭代，父功能/义务不关闭。

最新交付为 alpha.61：源码/包内各 615 项测试通过，长文经命令面板编辑→阅读→编辑位置保持已实际复测，alpha.60 跳顶缺陷的该路径已修复；Escape 后焦点及其他剩余 UI 验收仍开放，未总体验收、不提交。alpha.60 浅色截图为旧版局部证据，已恢复深色。历史失败不删，版本及真实证据见三份唯一迭代，完整父功能/义务不关闭。

最新局部进展：alpha.60 已实际打开 reading-a、进入阅读并复验正确只读文案，规范解析 20 块、DOM 诊断 68 个受控元素且无编辑 DOM，深色截图样式可辨；第二文件及剩余必需代验仍被工具超时阻塞，未验收、不提交，运行现场保留。常规自动推进仍由 Agent 执行，不用工具异常替代验收；详细证据见 F-021a，以下检查点为历史，完整父功能/义务继续开放。

最新检查点：alpha.59 已取得临时文档打开、未保存阅读呈现、三模式往返、阅读撤销不改正文及普通退出的局部实证；发现阅读状态文案缺陷后修正交付 alpha.60，源码/包内各 612 项测试通过。新版首次连接仍超时，尚未复验、未验收、不提交；选区保留未实证。多实例和工具延迟未归因，完整父功能/OBL 开放。继续自动推进，不逐轮要求用户手动打开文件，仅真实无法克服的阻塞保留协助例外。下方 alpha.59 初次阻塞状态保留历史，当前包与证据以三份唯一迭代为准。

当前检查点：三片已交付 alpha.59，全量源码/包内测试各 611 项、17215 断言通过，构建及独立双轴复核完成；真实 UI 仅观察到欢迎页和选择器，后续工具持续超时，尚未验证阅读/三模式/DOM，未验收、不得提交本批。保持连续授权，先恢复桌面交互完成本批代验；不推断锁屏或应用故障。恢复路径与证据见三份唯一迭代，父功能和完整义务仍开放，OBL-029 延期。下方启动记录保留历史。

F-019b 已代验、提交并推送。F-020b/F-021a/F-030a 正按已记录方案开发安全呈现、阅读视图和模式生命周期，尚未验收，不能据此使用或宣称正式阅读能力；交付后另补实际使用条目。主题责任 OBL-029 仍延期，其他完整父功能/义务不关闭。下方历史检查点不覆盖此状态。

## F-019b 当前文档规范解析（2026-10-03，alpha.58 已受托代验）

这是开发实验能力，不是正式阅读模式。以 `AGENTIC_MARKDOWN_EDITOR_FAULT_LAB=1` 启动应用后，打开 Markdown 文档，点击“实验：解析当前文档”，可查看当前内存 revision、顶层块数量和 Worker 内解析耗时；包含尚未保存的修改，不改写磁盘。未开启实验开关时不显示这些诊断按钮。

正文变化、切换文档或重新读取会使旧结果失效；需要时再次点击解析。“取消当前解析”用于取消派生任务，不丢弃未保存正文。切回已有文档后不会复用另一文档的解析结果；退出取消后仍可重新解析。此功能不渲染 HTML、不加载图片或其他资源、不打开链接，也不显示阅读正文。

本片由用户授权 Agent 代验通过，非用户亲验。真实运行中取消未捕获，由受控测试覆盖；主题专项与实际最终退出未实操，历史工具延迟/通信失败未归因。完整解析调度和缓存能力仍未完成，操作、证据与限制见 [F-019b 唯一迭代](iterations/F-019b-current-document-canonical-parsing.md)。下方旧检查点中的待验收状态保留历史，不覆盖本条当前结论。

## 维护说明：连续 MVP 迭代（2026-10-02）

2026-10-03 当前结论：F-019b alpha.58 本片经用户授权由 Agent 代验通过，独立 verifier 无阻断，并复跑 18 项测试 / 149 断言、真实 Vite Worker 4 合法＋1 非法请求及文档/义务检查通过；不是用户亲验。下方“阻塞”“未验收”“待独立复核”等检查点均为历史，当前以此结论及 F-019b 唯一迭代为准。真实运行中取消、主题专项、实际最终退出未实操及工具通信失败未归因的局限保留；完整父 F-019、OBL-013/021 不关闭，后续三片仅方案。当前 Git 尚待主 Agent 执行并核验，不预写提交推送成功，连续批次授权保留。

2026-10-03 最新代验检查点：F-019b alpha.58 已补齐主要真实窗口路径：B 解析成功，切回 A 结果失效且未保存正文保留、重新解析成功；关闭脏 A 取消后保留正文/dirty/结果，关闭 clean B 无弹窗；退出取消后保留正文/dirty 并取消派生结果。本片为“Agent 受托代验完成候选、待独立验收复核”，不记作用户亲验或已验收，复核前不提交。运行中 Worker 取消未实际捕获，由受控测试覆盖；工具延迟/通信失败历史仍未归因。完整父 F-019、OBL-013/021 开放，后续三片仅方案，连续授权不变。下方阻塞检查点为此前记录，最新证据以 F-019b 唯一迭代为准。

2026-10-03 继续代验补充：alpha.58 真实窗口成功打开临时样本并解析，粘贴未保存标题使旧结果失效，重新解析看到新增标题且保留未保存状态。下方“尚未实证实际文档解析/未保存内容”为前次检查点，已被本次局部证据更新；切换、关闭、运行中取消及退出仍因工具超时未验证，本片尚未验收，不列为已验收能力。

2026-10-03 当前交付检查点：[F-019b](iterations/F-019b-current-document-canonical-parsing.md) alpha.58 已实现、构建并通过自动验证与独立复核，但真实窗口代验受桌面工具延迟/超时阻塞，尚未验收。本片只有显式实验入口，可观察解析/取消按钮；尚未实证实际文档解析、未保存内容、切换和关闭路径，不作为已验收可用功能。此前“尚无交付”的启动记录已被此检查点更新；连续批次保留，后续三个阅读相关切片仍仅方案。

用户补充：明确留待专项设计的产品选项暂不自动开发，先推进不受其阻碍的已确认 MVP 功能。保留待设计项及其依赖、承接责任；已确认且独立的子范围可以推进，不得虚构默认方案绕过待设计决定，也不得自动验收或关闭这些待设计项。

用户已授权连续实施及 Agent 自动代验、修复；本手册仍只把有真实实现与验收证据的功能列为可用，并注明代验而非用户亲验。F-019b 当前文档 Canonical 解析管线已交付 alpha.58，真实窗口代验仍阻塞，不新增已验收可用功能条目；HTML、资源加载、链接导航及正式阅读模式不在该片范围。每轮交付后更新使用方式、限制与唯一迭代链接，无法验证的必要项保持待验收。用户随后授权每轮验收及独立评审通过、相关检查完成后自动提交推送；F-020a 基线已推送并核验，不重复提交基线，不提前提交未验收 F-019b。不等于发布，不允许强推、历史改写或 tag。本说明不覆盖下方既有版本事实。

## F-020a 富内容安全基础（2026-10-01，alpha.56本片已验收）

隔离实验可运行8个固定样本，2项呈现安全结构，6项完整源码加降级原因；URL只分类不打开，不提供正式阅读或用户文件处理。2026-10-01用户总体验收alpha.56本片通过；此前Agent未实操边界与退出残留未归因记录保留，不补造逐项亲验。净化后规范化变化也保守降级，不相等不代表恶意；原生风险及完整后续责任保留。[入口、步骤与证据](iterations/F-020a-rich-content-security-foundation.md)。

## F-019a 最小规范解析与共享语料基础（2026-10-01，alpha.55本片已验收）

显式隔离实验入口提供10个固定CommonMark样本，可点击运行查看规范与编辑解析的计数、标题层级、引用目标与范围检查，提供取消及重新运行；正常窗口不自动进入实验，不读取用户正文、不新增阅读模式。用户于2026-10-01总体验收alpha.55本片通过；此前Agent未实操运行中取消、键盘触发及浅色/系统主题的边界保留，不补造用户逐项操作。OBL-013局部承接、OBL-021延期，完整父功能开放；[入口、步骤与证据](iterations/F-019a-canonical-commonmark-foundation.md)。

## F-012p 复杂语法组合回归（2026-09-29，alpha.53用户总体验收通过）

F-012p alpha.53本片于2026-09-29获用户明确总体验收通过；此前Agent受托代验记录保留，不补造用户逐项亲验。修复仅对已确认Setext+Blockquote下划线单行做有界前缀补偿，不改原文或解析语义；真实窗口验证下划线行修复、模式选区往返、历史与跨标签内容/模式保持及实际保存字节读回。未证实跨标签选区、自然IME或OS主题跟随，首行前缀按触及规则已复验正常，alpha.52未归因文件系统失败保留。OBL-068及三项延期、父F-012/F-042完整余项开放，本片授权结束，下一项未选择，无Git。详见[F-012p](iterations/F-012p-composed-syntax-regression.md)。

## F-018k 连续空格与硬换行（2027-01-01）

从 alpha.416 起，编辑器解析大段连续空格时，只检查一次这串空格是否构成硬换行。行尾两个或更多空格、反斜杠的写法和显示方式保持不变。切到源码模式可以查看原始标记。见 [F-018k 迭代](iterations/F-018k-linear-hard-break.md)。

## F-012o 硬换行标记显隐（2026-09-29，已验收，用户接受自动验收、免人工）

编辑模式只隐藏未触及HardBreak的反斜杠/行尾空格标记，物理换行保留；触及标记含边界或Setext父块后恢复。soft break、Enter、原文/保存与既有排除保护不变。实现及本机自动验证完成，alpha.51构建及包内测试通过，未启动窗口；用户于2026-09-29接受自动验收作为本片完成依据、明确免人工，本片已验收，不补造亲验或窗口操作。后续清单与限制见[F-012o](iterations/F-012o-basic-hard-break-presentation.md)，完整父功能余项开放。

## F-012n 转义与字符实体（2026-09-29，本片已验收）

用户于2026-09-29确认alpha.50本片总体验收通过；不补造逐项操作，历史首轮失败与未实操边界保留。本轮授权结束，下一项尚未选择，无Git。

编辑模式未触及的普通转义/实体以对应纯文本字符呈现，触及源范围或Link/Setext父块恢复原文；复制、保存与历史仍为Markdown。空白/控制/零宽/双向结果保留原文，代码/HTML/URL/title/ref/Image等排除，源码/安全源码不替换，不执行HTML或加载资源。实现及定向验证完成，全量复跑通过，alpha.50构建及包内测试通过，已启动并完成有限呈现/模式验证，本片已于2026-09-29获用户总体验收通过；[步骤与限制](iterations/F-012n-basic-escape-entity-presentation.md)。

## F-012m Setext标题基础呈现（2026-09-29，本片已验收）

编辑模式等号/短横线下划线标题按解析结果呈现H1/H2，多行正文逐可见行装饰。光标/选区未触及整块时仅隐藏下划线字符，标记行高度及换行保留；触及后恢复包括嵌套行内标记的完整原文。源码/安全源码和长行/IME保护不变，无新命令或加载。alpha.49构建及包内测试通过，已启动并做有限外观检查，2026-09-29用户总体验收alpha.49本片范围通过，不补造逐项操作，完整余项开放；步骤见[F-012m](iterations/F-012m-basic-setext-heading-presentation.md)。

## F-012l 链接基础呈现（2026-09-29，本片已验收）

编辑模式单行明确行内链接与尖括号自动链接以标签/地址文字强调；光标或选区触及后恢复完整原文。引用式链接及定义、多行、空标签、图片相关均保留原文；源码与安全源码不隐藏。不支持跳转、网络加载、GFM裸链接或新命令。alpha.48本片已于2026-09-29获用户总体验收通过，不补造Agent启动新包或逐项操作；操作与边界见[F-012l](iterations/F-012l-basic-link-presentation.md)，历史未实操边界保留，父功能余项仍开放。

## 当前 F-018j：alpha.47 本片已验收（2026-09-28）

F-018j alpha.47 已于2026-09-28获用户总体验收通过，真实磁盘24组正确性证据保留。内部Text.length路由达到512000 UTF-16单位进入、低于256000退出，非文件字节限制；首次打开440k仍同步，从大文档缩回则可保持后台至退出边界。800k普通大段落同步阻塞降低，mixed仍有波动，不宣称全面优化。1 MiB、长行呈现、wait与语义不变，父F-018/OBL-003完整余项开放。本片总体验收不补造用户逐项操作；用户已授权提交并推送，尚不据此宣称Git执行完成。

### F-018j 本片已验收，授权结束（2026-09-28）

本片已验收：用户已选择 [F-018j 多行大文档后台解析](iterations/F-018j-responsive-multiline-editing.md) 方向并确认最小方案；alpha.47已于2026-09-28获用户总体验收通过。本片仅扩展后台解析选择条件，复用固定Worker与wait；Text.length的UTF-16总量判断独立于1 MiB磁盘字节上限，不改变长行呈现条件。使用alpha.43正确基线，父F-018/OBL-003余项开放，保留历史与实测边界。本片实施授权结束；用户本次另已明确授权提交并推送，执行结果以实际操作为准。

## 当前 F-018i：alpha.43 本片已验收（2026-09-28）

F-018i alpha.43 已于2026-09-28获用户总体验收通过，范围为真实磁盘打开分段观测与BOM增量语法正确性修复。本轮没有提速结论：普通多行大段落首次交互性能仍有余项；生产 wait、1 MiB、语义和软换行不变。父 F-018 / OBL-003 完整余项保持开放，不自动进入后续迭代或执行 Git。 本次总体确认不补造逐项操作，历史证据限制保留。本轮授权结束，下一轮尚未具体选择或启动。

## F-018i 方案与边界（2026-09-28）

[1 MiB 内大文档打开与首次交互保护](iterations/F-018i-large-document-open-interaction.md) 已完成真实磁盘观测与BOM增量语法正确性修复，alpha.43于2026-09-28用户总体验收本片范围通过；大段落首次交互性能余项保留；不改 wait、语义、软换行或文件上限。父 F-018 / OBL-003 余项开放，不把正确性修复写成提速，不授权 Git。

### L2 A → B 本片总体验收通过，批次结束（2026-09-28）

2026-09-28 用户明确确认“已完成验收”，A / F-012j 与 B / F-012k alpha.40 本片范围获用户总体验收通过；不补造逐项亲验，保留所有历史验证限制。A 未取得稳定策略收益，生产继续 `wait`，`quiet-restart` 仅实验；B 是自有派生成本与软预算，不代表 RSS 下降、内存节省或硬封顶。父 F-012 与完整 OBL-012 / OBL-020 / OBL-041 / OBL-068 保持开放。批次授权结束，恢复逐轮选择；用户另提“打开文件后再次点击打开文件是否失去响应”正在独立排查，不记作本批验收失败或已修复，无 Git。

## F-018h 长行输入响应：本片已验收（2026-09-28）

2026-09-28 用户明确确认“已验收。进入下一步”，F-018h alpha.38 在本片范围获用户总体验收通过；不补造逐项亲验，保留既有测试、实测及未实操边界。仅长行文档使用固定后台 Worker，普通文档保持同步；原文、保存、软换行及 1 MiB 不变。有限合成输入收益不等于完整性能解决，父 F-018 / OBL-003 余项开放。本轮授权结束，恢复用户逐轮选择；尚未开始新迭代，不自动提交或推送。

长行输入与保存不等待语法树，解析期间允许暂时未呈现语法；后台结果只更新当前文本的派生呈现，不改正文、选区或撤销历史。失败沿用安全源码保护，不静默退回昂贵同步解析。无新增用户开关。显式 `AGENTIC_MARKDOWN_PERF_LAB=1` 与 `AGENTIC_MARKDOWN_PERF_RESPONSIVE=1` 才进入合成输入对照实验，不是自然键盘或 IME 延迟。具体构建、验证与限制见 [F-018h](iterations/F-018h-responsive-dense-line-editing.md)；以下 F-018g 为历史诊断行为。

## 当前 F-018g：诊断范围授权代验通过（2026-09-28）

F-018g 已随 alpha.34 交付显式诊断能力与有限归因证据，2026-09-28 已在用户授权下由 Agent 代验通过并独立复核，不是用户逐项亲验；未交付生产优化，完整性能问题仍未解决。真实诊断 96/96 正确性通过，密集 200k 就绪后状态更新仍约 129ms，插桩显示主要同步成本在解析推进内；只针对本次插入/撤销重复样本，不代表自然输入、IME 或绘制延迟。普通生产行为、软换行、1 MiB 与语义/保存边界不变；OBL-003 和父 F-018 完整余项开放，改变关键路线须再次确认，无 Git 或自动下一轮。

使用方式：普通 App 行为不变；只有显式同时设置 `AGENTIC_MARKDOWN_PERF_LAB=1` 与 `AGENTIC_MARKDOWN_PERF_DENSE=1` 才进入隔离诊断。点击“运行密集长行诊断”，按“成功/不支持/失败”查看各项结果；计时不是性能门槛。临时报告只包含固定合成样本标量，无用户正文。包路径、隔离命令及实际代验记录见 [F-018g](iterations/F-018g-dense-line-performance.md)。受托 Agent 已实际验证运行中取消、清理和完整重跑；深色、IME、长行视觉与安全源码本次未另实操，不能由自动报告替代。

变更记录（2026-09-28）：alpha.34 密集长行诊断及有限归因范围已在用户授权下由 Agent 代验通过并独立复核，不是用户逐项亲验；无生产优化，完整性能问题仍未解决。本轮结束，无代码/版本/构建或 Git 收尾操作。

## L2 长行与跨模式保护批次已验收（2026-09-28）

2026-09-28 用户明确确认“验收通过”，alpha.33 的 A / F-018f 源码长行 token 保护、B / F-015b 保存回执跨模式回归、C / F-016b 运行时权限跨模式回归、D / F-017b 关闭退出跨模式回归均在本片范围获总体验收，本批授权结束，恢复用户逐轮选择。该确认不补造逐项亲验；此前 529 项 / 4630 断言、B/C/D 37 项 / 749 断言、13/13 WKWebView 正确性报告及真实窗口证据和未实测边界保留。密集 200k 行合成 dispatch 编辑/源码 128/125ms 的性能余项仍开放。现有软换行及普通 1 MiB 不变，父功能与 OBL-003 / OBL-065 / OBL-066 / OBL-067 完整余项、未来消费者不关闭。本次仅文档收尾，无代码、版本、构建、提交或推送；不自动开始下一轮。

本批唯一迭代（alpha.33 于 2026-09-28 用户总体验收通过，仅本片范围），历史操作步骤、包路径、样本和证据边界见[集中验收结论](iterations/2026-09-27-l2-protection-acceptance.md)：

- [F-018f：源码长行 token 保护](iterations/F-018f-long-line-rendering-protection.md)
- [F-015b：当前模式保存回执回归](iterations/F-015b-cross-mode-save-regression.md)
- [F-016b：当前模式权限保护回归](iterations/F-016b-cross-mode-permission-regression.md)
- [F-017b：当前模式关闭退出回归](iterations/F-017b-cross-mode-close-regression.md)

当前使用方式：普通打开 Markdown，`⌘⇧M` 进入源码。达到既有 10,000 UTF-16 单位长行保护边界时暂停该行语法颜色并显示中文提示，缩短后恢复；自动折行、原文、保存和普通邻行颜色不变。当前模式沿用 `⌘S` 保存、权限变化禁写及 `⌘W` / `⌘Q` 关闭保护；安全源码仅用于已有故障隔离，不新增常规模式按钮。具体样本、隔离实验入口及人工步骤见上方集中清单。

变更记录（2026-09-28）：用户总体验收 alpha.33 四片范围通过，批次结束；不补造逐项亲验，密集长行 128/125ms 同步成本及未来消费者保持开放，未放宽 1 MiB 或关闭完整父功能。本次仅文档收尾，无代码/版本/构建或 Git。

## 已结束的 L2 补证批次（2026-09-27，以下保留历史）

用户已授权按 A → B → C → D 推进本批至集中人工验收：F-013c 源码 CommonMark 颜色补齐、F-018d 超长行真实 EditorView（编辑器视图）交互测量、F-012i 当前解析调度与销毁取消实测、F-018e 传输观测补证。四片已随 alpha.32 完成实现与自动验证；2026-09-27 用户确认 A / F-013c 验收通过，B/C/D 在用户授权下均已由 Agent 代验通过，B/C 已补齐实际运行中取消和重跑，D 仅研究边界；本批切片范围验收结束；真实 WebView 报告 7/7 成功，两套 Bun 各 487 项测试 / 3831 断言通过，独立规格/规范复核无剩余问题。用户对 A 的总体确认不补造逐项操作；受托代验不改写为用户亲验；集中清单见 `docs/iterations/2026-09-27-l2-followup-acceptance.md`。研究中不可测指标须如实保留未知，不关闭完整余项；普通 1 MiB 生产边界不变。父 F-012 / F-013 / F-018 仍未完成，OBL-003 / OBL-012 / OBL-069 本批仅局部承接，OBL-020 / OBL-041 / OBL-068 / OBL-070 等延期保持开放。此前全部已验收切片与证据保留。批次已结束，下一轮由用户选择，不自动进行 Git 操作或后续新功能。

### 本批交付（本片范围已验收）

- [F-013c：源码 CommonMark 颜色补齐](iterations/F-013c-commonmark-source-highlighting.md)：2026-09-27 用户验收通过（alpha.32）；仅本片局部责任，不关闭父功能或完整 OBL。
- [F-018d：超长行真实 EditorView 交互测量](iterations/F-018d-long-line-view-probe.md)：2026-09-27 授权 Agent 代验通过（alpha.32，本片范围）；仅本片局部责任，不关闭父功能或完整 OBL。
- [F-012i：当前解析调度与销毁取消实测](iterations/F-012i-parser-lifecycle-probe.md)：2026-09-27 授权 Agent 代验通过（alpha.32，本片范围）；仅本片局部责任，不关闭父功能或完整 OBL。
- [F-018e：传输观测补证](iterations/F-018e-transport-observability.md)：2026-09-27 授权 Agent 代验通过（alpha.32，本片研究边界）；仅本片局部责任，不关闭父功能或完整 OBL。

使用方式：普通窗口打开 Markdown，`⌘⇧M` 切换源码；本片仅补充颜色，语法原文与统一字号/字重保留。浅深色和中文输入手感留人工验收。B/C 是隔离合成实验，不是普通文档新入口：显式启用 `AGENTIC_MARKDOWN_PERF_LAB=1` 与 `AGENTIC_MARKDOWN_PERF_EDITOR=1`，使用“运行 B/C”及“取消”按钮；提交报告后取消可能已经留下匿名合成报告。D 仅运行 `bun apps/desktop/scripts/probe-transport-envelope.ts`，没有新增窗口按钮，且不测真实线传。步骤及最终包见[本批集中清单](iterations/2026-09-27-l2-followup-acceptance.md)。

变更记录（2026-09-27）：alpha.32 补源码 CommonMark 颜色、真实长行/解析生命周期探针与 SDK 内存 JSON 证据；A 用户总体验收通过，B/C/D 授权 Agent 代验通过。B/C 实际取消后清理并重跑 7/7 成功，D 仅研究边界。普通 1 MiB、父功能及开放 OBL 不变；本批结束，不自动下一迭代或 Git。

## 前批已验收记录（历史结论）

2026-09-27 本批 A / F-012f、B / F-018c、C / F-012g、D / F-012h 已获用户总体验收通过。用户确认 CommonMark 允许的引用语法无需空格，忽略该问题；不采用此前针对此问题的 A/B 修改提议，不改解析行为。详见[集中验收结论](iterations/2026-09-27-l2-batch-acceptance.md)。这是用户总体确认，不补造逐项深色、IME、启动或其他操作，不宣称 Agent 已启动 alpha.29；此前构建/测试/未启动记录保留为当时证据。F-012 / F-018 父功能仍部分完成，OBL-003 / OBL-012 / OBL-020 / OBL-041 / OBL-068 仅本片范围已验收，余项全部开放。批次授权结束，下一轮由用户选择；本次仅文档收尾，无代码、版本、构建或 Git 操作。

### alpha.29 当前行为（2026-09-27 本片总体验收通过）

用户确认的新规则已随 alpha.29 交付：引用连续区块、所在容器满宽水平线、正确引用/围栏组合，以及超长行保留基础代码/引用容器、仅简化行内装饰。用户已总体验收通过；不据此补造 Agent 启动或逐项视觉/IME 操作，alpha.27 旧行为与证据留历史记录。

- [F-012f](iterations/F-012f-basic-quote-rule-presentation.md)：编辑模式按解析引用区块连续显示边框、背景与次级文字色，含 lazy continuation/空行；触及物理行恢复已解析原标记，代码 literal 的 `>` 不吞掉。水平线铺满所在容器并保留引用/列表缩进；源码模式完整显示。
- [F-018c](iterations/F-018c-long-line-local-protection.md)：达到临时 10,000 UTF-16 单位的行简化行内装饰并提示，但保留基础代码背景/边界与引用区块结构；其他行继续排版，缩短后恢复行内装饰，撤销可再次触发。软换行、正文、保存及 1 MiB 限制不变；不是完整长行解析/token 保护。
- [F-012g](iterations/F-012g-editor-lifecycle-regression.md)：无新增按钮；当前保存、撤销、模式等命令继续按候选/只读上下文保护，旧事务与旧文档会话拒绝提交。
- [F-012h](iterations/F-012h-inactive-parser-cache.md)：无新增设置；非活动标签暂停并释放可重建解析状态，返回时恢复原模式/内容/选区/历史，安全源码不解除隔离。重新激活允许重建；不淘汰正文或撤销、不承诺系统内存具体下降。

集中验收不需实验入口，样本、正常启动和逐模块预期见[清单](iterations/2026-09-27-l2-batch-acceptance.md)。

## 先前批次记录（以下保留当时结论）

本节以下为历史，当前 alpha.29 使用方式以顶部说明为准。

2026-09-27 本批已验收结束：用户明确确认“验收通过。进入下一轮迭代”。A / F-012e alpha.26 语言展示通过；B / F-013b 由用户接受受托 Agent 代验结果通过，不改写为用户逐项亲验；C / F-014b 与 D / F-018b 的此前验收保留。未补造真实 IME 候选自然故障、深色或键盘按钮本轮复验。OBL-068 / OBL-069 / OBL-070 / OBL-064 / OBL-003 的未来消费者及余项继续开放，父功能不提前完成。批次授权结束，恢复用户逐轮选择；下一轮尚未选择，未开始新功能，未提交或推送。详细构建、窗口验证与限制仍见各唯一迭代及统一清单。

2026-09-26 历史修订交付（以下为当时证据）：A 围栏显隐修订已构建为 `0.1.0-alpha.25`（hash `1i19cut7t322i`，canary），归档版本已核对；alpha.24 为中间包，不交付。本机全量 451 项 / 3305 断言 / 68 文件通过，Lint/类型检查及独立规格/规范复核通过；仅检查围栏首尾标记，避免按长代码块行数遍历。新包 `/private/tmp/agentic-markdown-batch25.6spzk9/Agentic Markdown-canary.app` 尚未启动或完成窗口复验，A 待复验；C 已验收，D 已由用户总体验收通过；B 待授权的 Agent 实际代验。alpha.23 的 448 项测试、46 行实验报告和窗口证据保留为历史，不作为 alpha.25 实测；父功能及开放 OBL 不关闭。

本手册用于记录 Agentic Markdown 当前实际可用的功能与操作方式，随每轮迭代维护；不把产品规划或已有草稿当作已交付能力。

范围与优先级见 [MVP 产品规格](mvp-product-spec.md)，实现、验证与人工验收证据见[迭代记录](iterations/README.md)。本手册不替代上述文档，也不另行定义产品需求。

## 当前状态

以下条目按迭代阶段保留历史；当前能力以最新条目及对应功能章节为准。

2026-09-26 当前批次：A F-012e、B F-013b、C F-014b、D F-018b 统一交付 `0.1.0-alpha.23`（hash `3ukcs6yqf2ef9`），当前 C 已由用户总体验收通过；A 其余项通过，围栏显隐调整随 alpha.25 交付后已获认可，语言标签已随 alpha.26 交付并于 2026-09-27 用户验收通过；D 已由用户总体验收通过；B 受托 Agent 核心路径实操结果已于 2026-09-27 获用户接受并验收通过；alpha.23 历史自动验证为 448 项测试 / 3195 断言 / 68 文件通过。真实实验 46 行（45 成功、1 不支持），六条下行均成功；A 浅色与 B 两类故障隔离/继续编辑保存已做窗口验证，这些为 Agent 历史验证边界，C 总体确认不补造逐项用户操作。按[统一验收清单](iterations/2026-09-26-batch-acceptance.md)进行，父功能与开放责任不关闭。

2026-09-26 更新：[F-012c 基础即时排版与语法标记显隐](iterations/F-012c-basic-live-formatting.md) 的 `0.1.0-alpha.18` **已验收**；标题缩进修复 `0.1.0-alpha.19` 已由用户验收通过。仅标题、粗体、斜体和行内代码呈现，不是完整编辑模式；OBL-027 本片基础装饰及标题修复范围已关闭，未来扩展外观由 OBL-068（F-012 主承接、F-042 协作）继续验证，F-012 / F-042 父功能未完成。

2026-09-25 更新：用户确认 [F-012b 保存消费者增量通道与失配重同步](iterations/F-012b-incremental-save-channel.md) `0.1.0-alpha.17` **人工验收通过**；既有自动测试与窗口证据保留，不补造逐项用户操作。OBL-001 保存消费者范围关闭，未来解析消费者版本生命周期仍后续承接；非每键同步或自动保存。普通 1 MiB、F-018 余项、四项延期与 OBL-062 既有验收保持，父 F-012 未完成。

2026-09-25 更新：用户确认 [F-018a 大文档与超长行早期验证](iterations/F-018a-large-document-probe.md) `0.1.0-alpha.16` **人工验收通过**，不是正式大文档能力。两套 Bun 各 382 项测试、原始报告和既有窗口证据保留，不补造逐项用户操作；普通生产读写仍限 1 MiB。OBL-003 的余项保持实现中，父 F-018 部分完成。

2026-09-25 更新：用户确认 F-017a 当前工作区关闭与退出确认 `0.1.0-alpha.15` **人工验收通过**；两套 Bun 各 368 项测试及既有窗口证据保留，不补造逐项用户操作。OBL-046 当前工作区范围关闭，正式模式、副区域及恢复记录消费者仍需后续接入复验，父 F-017 部分完成。

2026-09-25 更新：用户确认 F-016a `0.1.0-alpha.14` **人工验收通过**，含深色选区修复复验；此前其他项目结论及 alpha.13 历史证据保留。OBL-045 当前单文件原文底座范围关闭，完整目录工作区、正式模式与未来写交互仍由后续切片接入复验，父 F-016 部分完成。

2026-09-22 更新：F-014a 撤销与中文输入基础 `0.1.0-alpha.12` **已通过人工验收**，详见下方已验收功能；用户明确确认中文候选期间无法保存和切换标签符合预期。OBL-043 当前底座范围关闭，父 F-014 仍部分完成，不代表完整 CJK 或正式模式已完成。

2026-09-22 更新：用户明确确认 F-015a / F-012a 验收通过，包含手动保存与选区修复复验；两轮行为见下方“已验收编辑与保存基础”。OBL-002 / OBL-009 / OBL-044 / OBL-062 / OBL-063 已关闭，父 F-012 / F-015 仍部分完成。保存会真实修改磁盘文件，建议用一次性样本体验。

2026-09-22 更新：用户确认 Electrobun 2.0.1 迁移包 `0.1.0-alpha.4` **人工回归验收通过**，归属 [F-012a 前置迁移](iterations/F-012a-memory-editing-foundation.md)。当前读取、标签及快捷键用法不变，仍无编辑或保存；官方关闭确认仅在隔离程序验证，不是主应用已交付的未保存保护。仅记录用户结论，不追加具体操作证据。

2026-09-22 更新：F-011 常驻文档标签已通过用户人工验收，验收包 `0.1.0-alpha.3`；当前仍为只读原文，后续编辑、模式与稳定锚点、恢复及缓存能力不随本轮验收完成。

2026-09-22 更新：F-009a 欢迎页与独立文件列表已通过用户人工验收；F-009 父功能仍部分完成，文件夹与最近项入口继续由 OBL-039 / OBL-040 追踪，未随切片验收关闭。

2026-09-21 批次更新：用户确认“模块 1～6验证通过”，按方案 A 收敛后的 L1 基础能力已 [集中验收通过](iterations/L1-module-acceptance.md)。下文既有切片中“完整父功能未完成”指重划前范围；后续能力转由 [规格 6.1](mvp-product-spec.md)列出的消费者实现，不视为已交付。F-008a 的使用与限制见下方已验收功能。

截至 2026-09-21，F-001 macOS 可运行应用外壳和 F-003a 只读文档服务验证入口已验收。当前仍是开发中的验证界面，还不能作为正式 Markdown 阅读器或编辑器使用，尚未正式发布。

F-004a 单文件路径识别与只读授权已于 2026-09-20 通过人工验收，详见下方已验收功能；完整 F-004 仍为部分完成。

F-006a 现有操作的统一命令与键盘入口已于 2026-09-20 通过人工验收；详见下方已验收功能，完整 F-006 仍为部分完成。

F-007a 现有界面简体中文与 App 外观已于 2026-09-21 通过人工验收，详见下方已验收功能；完整 F-007 仍为部分完成。

[F-005a：现有文档读取任务的取消与有界调度](iterations/F-005a-document-task-cancellation.md)已于 2026-09-21 通过人工验收，详见下方已验收功能；完整 F-005 仍为部分完成。

starter（初始项目模板）附带能力除下方已验收或待验收的明确范围外，仍为**继承草稿**：保留已有代码和入口，但尚未按本产品规则测试或验收，不作可用性承诺。强调色、更新等业务不因本轮翻译而升级为已验收。

## 已验收功能

### F-001：应用启动与窗口基本操作

| 操作 | 当前行为 |
| --- | --- |
| 启动应用 | 在已验证的 macOS 环境中打开本地构建的 Agentic Markdown，显示侧栏和正文区域；正文现由下述 F-003a 验证入口替代占位内容。 |
| 移动窗口 | 拖动窗口红黄绿按钮右侧或正文顶部的空白区域，可连续移动窗口，无需反复切换焦点。 |
| 调整布局 | 可调整窗口大小、拖动左右面板之间的分隔线；面板与分隔线延伸至窗口顶部。 |
| 显示或隐藏侧栏 | 按 `⌘B` 切换侧栏，再按一次恢复显示。 |
| 离线启动 | 已准备好的本地构建无需开发服务器，断网后退出并重新打开仍可显示外壳、使用 `⌘B` 切换侧栏。 |

当前边界：

- 面板布局不代表文件树或正式主副文档区域已经实现。
- 下述 F-003a 仅提供只读验证入口，尚未提供正式 Markdown 打开、阅读模式、编辑或保存流程；不能据外壳离线启动推断这些后续流程已离线可用。
- 当前保留临时图标；固定中文界面与 App 外观的本轮变更见下方已验收 F-007a。测试渠道的系统应用名称可能带 `-canary` 后缀。
- 本轮使用本地未签名构建，不包含正式分发、签名、公证或自动更新验收。

人工验收日期：2026-09-19。详细环境、验证结果与交互修复见 [F-001 迭代记录](iterations/F-001-app-shell.md)。

### F-003a：只读文档服务验证入口

已于 2026-09-20 通过人工验收。正文区显示“文档服务验证”；这不是正式阅读/编辑模式，F-003 整体也未完成。

| 操作 | 当前行为 |
| --- | --- |
| 选择 Markdown 文件 | 通过系统选择器选一个本地 `.md` 或 `.markdown` 文件，只读显示原文；Markdown 与 HTML 不渲染、不执行。取消或选择失败保留原显示。 |
| 核对身份与版本 | 文件名、`documentId` 与 `revision` 显示在原文上方。同一文件对象未变时重复读取保留身份；发现原地内容变化时版本增加。 |
| 重新读取 | 主动读取当前文件，不自动监听外部变化；文件被替换、删除或读取失败时提示，并保留明确标为旧快照的原内容。 |
| 清空 | 清除显示并释放只读授权；重新选择仍可恢复本次运行内已知文件对象的身份。 |

当前限制：

- 本轮验证入口仅接受有效 UTF-8、至多 1 MiB 的普通 Markdown 文件；超限失败，不截断。这不是最终产品容量承诺。
- 身份仅在本次运行内维护；不保证重命名、移动或重启后延续。编辑器若采用原子替换保存，需要重新选择文件。
- 受 Electrobun 1.18.1 选择器路径编码限制，含逗号的路径暂时安全拒绝，不把拆分出的路径片段用于读取。
- 页面耗时为本次请求等待时间，选择操作包含人在对话框中的停留时间，不作为性能基准。
- 2026-09-20 用户已确认基础交互、断网读取及外部修改后文件替换分支通过；原地修改递增版本分支有自动测试覆盖，未另记为人工操作通过。自动 UI 锁屏记录不追改为自动通过。

验收样本见 [F-003a-sample.md](iterations/fixtures/F-003a-sample.md)，方案、自动检查与人工验收步骤见 [F-003a 迭代记录](iterations/F-003a-document-read-service.md)。

### F-004a：单文件路径识别与只读授权

已于 2026-09-20 通过人工验收。本轮沿用 F-003a 的选择、重新读取和清空入口；只读原文、1 MiB、UTF-8、含逗号路径安全拒绝等限制不变。界面标识更新为 F-004a，新增“仅当前文件只读，不授权父目录或相邻文件”的权限说明。

| 操作或场景 | 本轮新增或强化行为 |
| --- | --- |
| 不同路径写法选择同一文件 | 按真实磁盘规则识别大小写和 Unicode 写法，实际指向同一文件时复用会话身份；真实不同的文件不合并，不修改磁盘文件名。 |
| 明确选择文件符号链接 | 只授权其解析到的单个 Markdown 文件，显示真实目标文件名；不会因此扫描或授权父目录、相邻文件。系统选择器可能先自行解析链接，实际校验以其返回入口为准。 |
| 入口或目标发生变化后重新读取 | 选择入口链接改向、目标或已记录的父目录被替换时拒绝旧授权，提示重新选择并保留明确标为旧快照的原文。 |
| 同目录新增或修改其他文件 | 不因此撤销当前文件授权，也不会自动获得其他文件的读取权限。 |
| 清空、切换文件或退出 | 延续上轮行为：清空、成功切换及退出撤销对应读取授权；取消或选择失败不丢弃原显示。 |

本轮仍不支持目录根授权、资产读取、写入、重命名移动跟踪或跨重启身份恢复。不同规范路径的硬链接暂不合并；只读描述符与前后检查不构成抵御所有瞬时文件替换竞态的保证。

自动验证已通过，用户已明确确认本轮验收通过。窗口内符号链接选择未完成自动验证的历史记录保持不变；自动操作中曾出现选择器长时间停留后取消导致通信失败的现象，原因尚未确认，不因人工验收通过而宣称已修复。完整方案、测试结果与验收记录见 [F-004a 迭代记录](iterations/F-004a-single-file-authorization.md)。

### F-006a：现有操作的统一命令与键盘入口

已于 2026-09-20 通过人工验收。正文只读验证区仍显示 F-004a 标识；本轮新增或统一其命令入口，不新增阅读、编辑或保存模式。

| 操作 | 入口与使用方式 |
| --- | --- |
| 选择 Markdown 文件 | 按 `⌘O`，或使用原按钮、文件菜单、命令面板，进入系统选择器；仍只读打开单个文件。 |
| 重新读取当前文件 | 使用原按钮、文件菜单或命令面板；本轮无独立快捷键。 |
| 清空当前验证内容 | 使用原按钮、文件菜单或命令面板；仅清除验证内容，不删除磁盘文件，本轮无独立快捷键。 |
| 切换侧栏 | 按 `⌘B`，或使用查看菜单、命令面板。 |
| 打开命令面板 | 按 `⌘⇧P`，或使用查看菜单；搜索命令名称，方向键选择，Enter 执行，Escape 关闭并合理恢复焦点。 |

按钮、菜单和命令面板共享可用状态，执行前也会校验：正在选择或读取时不能重复打开或重新读取；无快照时不能重新读取；有快照或忙碌时可以清空。禁用命令不会执行。清空不承诺关闭已弹出的系统选择器，过期结果不会恢复正文。

本轮产品命令使用中文名称；设置中的强调色、更新、缩放等其他业务仍保留为继承草稿，不代表完整 F-006 已验收。当前界面中文化与 App 外观已由下述 F-007a 单独验收。`⌘O`、`⌘B`、`⌘⇧P` 由 macOS 原生菜单触发，避免重复执行。

使用示例：用 `⌘O` 打开文件 → `⌘⇧P` 搜索“重新读取”并 Enter → 执行“清空”并核对重新读取不可用 → 用 `⌘B` 切换侧栏 → Escape 关闭面板并确认焦点。用户已明确确认本轮验收通过。此前真实窗口自动验证覆盖部分键盘、菜单和面板路径；搜索自动操作使用设置输入值，不作为中文输入法组合输入验证。完整方案与证据见 [F-006a 迭代记录](iterations/F-006a-command-entrypoints.md)。

### F-007a：现有界面简体中文与 App 外观

已于 2026-09-21 通过人工验收；沿用现有只读文档验证入口，不新增正式阅读、编辑或源码模式。

| 操作 | 当前实现与使用方式 |
| --- | --- |
| 查看当前界面 | App 自有菜单、侧栏、设置及命令面板固定简体中文；移除语言选择，历史英文偏好不再使界面回退英文。macOS 文件选择器仍遵循系统语言。 |
| 更改外观 | 在设置中选择浅色、深色或跟随系统；有效已有偏好保留，无偏好或无效值默认跟随系统。 |
| 退出再打开 | 外观偏好在本机保存，重启后继续应用；不保存或改写 Markdown 正文。 |
| 文档打开时切换外观 | 只改变外观，不重新读取文档；内容、身份、版本与滚动位置保持。 |
| 跟随系统 | 启动前解析外观，运行中跟随系统变化；系统读取或通知失败时保留最近有效外观。 |

开发阶段已完成真实窗口中文界面、浅深色截图、文档身份保持，以及退出重启后深色保留的检查；检查结束已恢复原来的跟随系统设置。该阶段未测量首帧闪烁和滚动保持的证据边界不变；随后用户对包含这些项目的人工验收清单明确确认通过，不追加虚构的自动测量结果。

本轮人工验收清单：核对中文界面与无语言选择 → 切换浅色、深色、跟随系统 → 打开较长文档并滚动后切换外观 → 退出重启核对偏好 → 切换 macOS 外观验证跟随系统，并观察启动是否闪烁。用户已回复“验收通过”。

强调色、更新等附带功能仍为继承草稿；第三方颜色选择器的英文辅助功能标签保留，不宣称完整 VoiceOver 验收。未来编辑/源码高亮及独立阅读主题尚未接入，父 F-007 未完成。完整方案和验证证据见 [F-007a 迭代记录](iterations/F-007a-chinese-shell-theme.md)。

### F-005a：现有文档读取任务的取消与有界调度

已于 2026-09-21 通过人工验收。沿用选择文件、重新读取和清空入口，仍非正式阅读或编辑模式；当前批次顶部标识已改为“L1 · 基础模块集中验收 · 只读原文，限 1 MiB”。

| 操作或场景 | 当前实现与使用方式 |
| --- | --- |
| 正常选择或重新读取 | 原文、权限与身份规则不变；同一未修改文件的身份和版本保持。 |
| 清空当前内容 | 界面立即清空，并通知后台取消未完成请求、释放原授权；晚到结果不能恢复已清空的内容。 |
| 连续过期读取请求 | 后台最多一个运行中的读取和一个最新待执行任务，旧任务在可取消边界停止；普通 UI 的忙碌防重复规则仍保留。 |
| 系统选择器中取消选择 | 保持原文档显示；之后可以继续选择或重新读取。后台取消不强行关闭系统选择器，选择器尚未关闭时仍拒绝第二个选择器。 |
| 取消后继续操作 | 可以重新发起读取；若系统调用尚未返回，新任务可能需要等其安全收尾。取消应答不等于底层系统调用已被中断。 |

测试覆盖了 100 个连续请求的有界调度和取消竞态，不要求人工用快速点击复现。尚无缓存系统、编辑、扫描或索引任务接入；完整 F-005 未完成。原有 1 MiB、UTF-8、单文件只读限制不变，不将此前选择器通信异常的历史观察宣称为已定位修复。

本轮人工验收清单：打开样本 → 重新读取核对身份 → 清空 → 重新打开 → 发起新选择并取消，确认原显示仍可使用；回归命令面板与侧栏。用户已回复“验收通过”，不追加未提供的操作细节或测量结果。详见 [F-005a 迭代记录](iterations/F-005a-document-task-cancellation.md)。

### F-008a：当前外壳安全、匿名日志与设置版本基线

已于 2026-09-21 随六个模块集中验收通过，包含已有外壳、读取、命令与外观的批次回归。仅记录用户确认，不追加具体操作或测量细节。

- 用 `⌘O` 打开 [安全样本](iterations/fixtures/L1-security-sample.md)：HTML、脚本、表单与链接保持原文字面显示，不能点击执行。仍不提供正式 Markdown 渲染或编辑。
- 正常退出重启保留有效设置；已有磁盘设置增加版本与迁移备份。损坏或未来版本读取默认且拒绝覆盖原件与备份，不提供自动修复入口；不要破坏个人设置来验收。
- 自有 Bun 日志保存于 App 数据目录的 `logs/app.log` 与 `app.previous.log`，各最多 256 KiB，只记录固定事件和允许的匿名数字，不记录正文、完整路径或原始异常、不上传。退出末尾日志不保证落盘；renderer 固定事件只到 console，框架内部输出不在该承诺内。
- 当前保护依赖不可信内容仅作为纯文本展示。Electrobun 原生下载策略仍有已知缺口，F-020 引入富内容前必须解决；不宣称完整原生下载沙箱已经实现。

详细证据见 [F-008a 迭代记录](iterations/F-008a-shell-security-baseline.md)，操作清单见 [L1 模块验收](iterations/L1-module-acceptance.md)。

### F-009a：欢迎页与独立文件列表

已于 2026-09-22 通过用户人工验收。此前 Agent 因 Mac 锁定未完成新窗口实测的历史记录保留；不追加用户具体操作或测量证据。证据与操作清单见 [F-009a 迭代记录](iterations/F-009a-welcome-standalone-files.md)。本轮新增行为如下，不能视为完整 F-009 或正式编辑能力已验收：

| 操作 | 本轮行为 |
| --- | --- |
| 打开空窗口 | 显示轻量中文欢迎页，可选择本地 `.md` 或 `.markdown` 文件。 |
| 打开文件 | 点击打开按钮、文件菜单或按 `⌘O`；成功后仅该文件作为侧栏顶层叶子加入，不加入或扫描父目录。 |
| 再打开另一文件 | 保留已有文件叶子，显示新文件的只读原文；点击旧叶子可重新读取并切换。 |
| 重复打开同一文件 | 根据后端规范化路径的会话位置标识去重，不增加重复叶子；该标识不是文档身份或读取授权。 |
| 区分同名文件 | 悬停文件名显示已授权路径，仅用于辨认，不授权父目录或任意路径读取。 |
| 取消或失败 | 不加入失败候选，不清空已有列表或正文；文件已被替换时需重新选择获得授权。 |
| 文档诊断信息 | 展开查看文档身份、版本和只读权限信息。 |
| 清空窗口 | 清空本轮文件集合与正文，返回欢迎页；这是验证期操作，不是正式关闭标签。 |

仍限单文件 1 MiB、有效 UTF-8、只读原文；只保留活动正文，不保存各文件正文缓存或重启恢复集合。不提供编辑、保存、持久标签、正式单击预览规则。文件夹入口和最近项仍由 F-025 / F-029 承接，F-009 整体不能随此切片自动完成。

历史 L1 截图/验收中“文档服务验证”和顶部 L1 标识保留为历史记录；本轮新界面替代该验证标题，不追改既有证据。

### F-010：编码与换行读取保真

已于 2026-09-22 通过用户人工验收，验收包为 `0.1.0-alpha.2`；证据及验收方法见 [F-010 迭代记录](iterations/F-010-text-fidelity.md)。

打开文件后，展开“文档诊断信息”，可查看 UTF-8 编码、开头 BOM、换行风格与计数、主换行风格和末尾换行。LF 与 CRLF 同时出现会显示混合，数量相同时显示并列；孤立 CR 单独计数。空文件与仅 BOM 文件没有换行，不会被推定为 LF。

元信息跟随当前成功读取的正文切换和刷新，不转换原文，不写回磁盘。无效 UTF-8 会拒绝读取并提示用外部工具转换，保留此前正文和文件集合。当前仍限单文件 1 MiB、只读原文；此功能不代表编辑和保存保真已实现，后续分别由 OBL-062 / OBL-063 承接。

开发验收样本可用 `bun scripts/create-f010-fixtures.ts` 生成；命令输出新建临时目录与每份样本的预期诊断，不修改用户文档。BOM 和 CRLF 等不可见字节主要由自动测试核对，人工验收查看诊断、切换和失败提示即可。

### F-011：常驻文档标签

已于 2026-09-22 通过用户人工验收，验收包为 `0.1.0-alpha.3`；仅记录用户结论，不扩写具体操作。构建及 Agent 实际交互证据与限制见 [F-011 迭代记录](iterations/F-011-persistent-document-tabs.md)。

| 操作 | 本轮行为 |
| --- | --- |
| 打开多个文件 | 主区顶部显示文件名与关闭按钮；常驻标签不会被随后打开的文件替换。 |
| 重复打开 | 已打开的同一文档直接激活，保留现有快照，不新增标签。 |
| 切换标签 | 直接展示该标签快照，不自动重读磁盘；当前运行期保留原文滚动位置。 |
| 重新读取 | 仅刷新当前标签；失败保留旧快照并提示，不影响其他标签。 |
| 关闭标签 | 点击标签关闭按钮、使用文件菜单/命令面板的“关闭当前标签”或按 `⌘W`；侧栏文件保留，磁盘文件不删除。 |
| 关闭活动标签 | 优先激活右邻，没有右邻则左邻；全部关闭后保留窗口及侧栏，可重新打开。 |
| 键盘访问 | `Option+Tab` 聚焦标签或关闭按钮（完整键盘导航启用时也可 Tab），Enter/空格执行；溢出标签栏可横向滚动。 |

与此前只读入口的区别：切换已打开文档不再重新读取磁盘；希望查看外部修改时使用“重新读取”。关闭标签与“清空窗口”不同，后者同时移除当前窗口文件集合。

仍仅支持单文件 1 MiB 以内的只读原文，不含编辑、保存、临时预览、标签排序/固定、分栏或重启恢复。“常驻”不代表跨重启持久化；后续模式、编辑状态及稳定锚点分别在对应功能实现。

## 已验收：A / B / C / D 批次（2026-09-27 结束）

[统一验收清单](iterations/2026-09-26-batch-acceptance.md)包含运行入口、样本与步骤。当前修订包位于 `/private/tmp/agentic-markdown-batch26.idkIh5/Agentic Markdown-canary.app`，真实窗口验证后普通启动停于欢迎页，无实验入口。C/D 已验收；A 浅色语言标签已观察并获用户验收通过；B 受托 Agent 核心路径实操结果已于 2026-09-27 获用户接受并验收通过。此前锁屏已解除，不再阻塞本轮代验。

- A [代码围栏基础呈现](iterations/F-012e-basic-code-fence-presentation.md)：编辑模式为围栏代码和缩进代码增加背景/边界；光标/选区位于代码块外时隐藏开头和结尾围栏符号及完整语言/元数据原串，首个语言 token 在右上角显示为小字、次级主题色标签，无语言不显示。进入块内恢复全部源码；空行保留，不改写文件。`⌘⇧M` 源码保留完整原文，不隐藏符号或叠加背景；不含语言高亮、折叠、复制按钮、行号或专用滚动，继续原视觉折行。
- B [源码安全降级](iterations/F-013b-safe-source-fallback.md)：自有解析/视图插件出错时仅隔离当前文档为安全源码，保留最后有效原文、选区、历史和保存状态。候选期间暂缓重配置；本次打开不再启用故障模块，关闭重开才重试。可编辑保存不等于捕获未提交候选，也不覆盖进程崩溃/OOM/死循环。仅显式 `AGENTIC_MARKDOWN_EDITOR_FAULT_LAB=1` 启动显示一次性注入按钮，正常启动不显示；真实呈现与解析故障注入均已观察进入安全源码；呈现故障保留 dirty，继续输入并保存已核对磁盘。
- C [CJK 与模式回归](iterations/F-014b-cjk-mode-regression.md)：为编辑、源码、安全源码准备合成日/韩组合事务回归与一次性样本，不新增输入机制。2026-09-26 用户已总体验收通过；不据此补造输入法品牌或逐项操作，不自动安装或切换输入法。
- D [全文下行与传输测量](iterations/F-018b-downlink-transfer-probe.md)：沿既有显式实验开关运行合成 1/10/50 MB 两种形态；新增全文下行及应用 JSON 编码探针，客户端校验正文/长度/摘要。实际包报告已生成，46 行中 45 成功、1 二进制探针不支持，六条下行均成功。RTT 不等于单向，JSON 探针不是线传字节，实际复制数/WebView heap/单向耗时不可测时为 null；正式文档仍限 1 MiB。

当前 C 已验收；A 其余项通过，仅围栏未聚焦时符号隐藏已获认可，语言标签已随 alpha.26 交付并于 2026-09-27 用户验收通过；D 已由用户总体验收通过；B 受托 Agent 核心路径实操结果已于 2026-09-27 获用户接受并验收通过。所有相关父功能和开放 OBL 保持，已验收列表等历史切片不重写。

实际验证补充：普通 alpha.23 已启动欢迎页，正常启动没有实验按钮。A 浅色背景/边界已观察；B 两类注入均进入安全源码，呈现故障后继续输入 `F013B_SAFE_EDIT` 并 `⌘S` 保存已核对磁盘。本机与包内 Bun 最终全量各 448 项通过；包内首次并行全量出现 1 项权限测试失败，随后定向及完整重跑通过，原因尚未确定，详见迭代记录，不隐去该波动。

人工请使用新鲜 A 样本 `/var/folders/jy/rh9p8thj3t32m4pwhk38jydc0000gn/T/agentic-markdown-f012e-xwrZCV` 和 C 样本 `/var/folders/jy/rh9p8thj3t32m4pwhk38jydc0000gn/T/agentic-markdown-f014b-wku0cN`；旧 A 临时样本用于 Agent 编辑验证，不作未修改基线。真实 IME、深色及完整选区/历史回归仍留人工。

[真实实验报告](iterations/evidence/F-018b-alpha23-perf.json)的下行 RTT（多短行 / 单长行）为 1 MB 60 / 54 ms、10 MB 416 / 372 ms、50 MB 2064 / 1861 ms；仅单次包含小请求/后台生成探针/全文响应的 RTT，非严格单向、统计基准或验收门槛。实验包自动退出 exit 0，未改变生产 1 MiB。

## 已验收：F-012d 列表基础排版

[本轮迭代与人工验收](iterations/F-012d-basic-list-presentation.md)已交付 `0.1.0-alpha.22`（hash `hq9fjhk765f2`），2026-09-26 用户确认本片验收通过。全量 420 项测试、2732 次断言、64 文件通过，Lint/类型及独立两轴复核通过；此前打开样本的自动化超时后已恢复读取；实际 alpha.22 窗口确认三层圆点、有序 `3.` / `9.` 保留、点击 `+` 行恢复原标记及编辑/源码往返。源码完整保留 `-` / `+` / `*`；任务 `[ ]` 仍是原文，围栏/缩进代码/HTML 不误装饰。Agent 的软换行仅有局部观察；用户总体确认不补造中文 IME、深色、完整复制保存或软换行专项的逐项操作，不扩大已有证据；工具超时不作应用性能结论。

- 编辑模式无序列表非激活显示圆点，光标/选区进入该行时恢复原始 `-` / `+` / `*`；有序列表保留原编号和分隔符，不自动重排。
- 嵌套层级保留原缩进；本行软换行挂起对齐，物理续行保持原缩进，lazy continuation（省略缩进的续行）不自动补缩进。不改写空格、Tab、换行或编号。
- 源码模式不替换标记或排版列表；原文、选区、历史和保存继续共享。回车续写、Tab 结构化缩进、任务复选框、GFM、围栏样式和折叠不在本片。
- OBL-068 仅承接列表外观并保持开放，其他未来扩展仍需验证；OBL-012 / OBL-020 / OBL-041 延期，父 F-012 / F-042 未完成。

本轮临时样本目录：`/var/folders/jy/rh9p8thj3t32m4pwhk38jydc0000gn/T/agentic-markdown-f012d-aGnT5h`。请按迭代步骤人工检查列表标记显隐、嵌套和续行、源码原文、选择复制及保存，不把测试脚本的装饰规则验证视为真实窗口交互通过。

## 已验收：F-013a 源码模式基础

[迭代记录与人工验收](iterations/F-013a-source-mode-foundation.md)。2026-09-26 用户明确确认 `0.1.0-alpha.21`（hash `2g8sxm1ncmwm0`）验收通过。源码统一等宽字体、字号和常规字重，仅颜色高亮，无粗体、斜体、链接下划线或行内代码背景；alpha.21 本机全量 413 项测试通过。只记录用户总体结论，不补造逐项操作，也不把 alpha.20 历史窗口证据当作 alpha.21 的 Agent 实测。父 F-013 尚未完成。

- 仅使用 `⌘⇧M` 切换活动文档的编辑/源码模式；每篇文档在本次打开期间保持自身模式，不增加按钮、菜单或命令面板源码入口。
- 共享原文、选区与撤销历史，源码显示全部标记及当前 CommonMark 基础高亮；纯模式切换不变更正文、保存状态或 revision，保存/只读/关闭保护沿用现有通道。
- 不实现阅读模式、自动异常降级、完整源码高亮、跨重启模式恢复、稳定块锚点、源码行号或多光标；普通 1 MiB 边界保留。OBL-028 / OBL-042 本片基础范围关闭，未来扩展外观及后续命令由 OBL-069 / OBL-070 保留，父 F-013 未完成。

alpha.20 历史证据：本机与包内 Bun 各 412 项测试通过，实际 WKWebView 窗口完成编辑/源码往返、暗色呈现、中文/emoji 选区保留、跨模式撤销/重做及保存还原临时样本。用户对 alpha.21 的总体验收不补造真实 IME、双标签、长文滚动或浅色外观的逐项操作，不扩大 Agent 已验证范围。

## 已验收：F-012c 基础即时排版与语法标记显隐（含标题修复）

[迭代记录与人工步骤](iterations/F-012c-basic-live-formatting.md)。开发包 `0.1.0-alpha.18`，hash `jg6k9tkf0jrh`。两套 Bun 各 401 项测试通过；2026-09-25 用户确认本片验收通过，同时保留正文 Markdown 标题缩进不齐问题；2026-09-26 用户确认修复 `0.1.0-alpha.19`（hash `1k4fgrxx9s6d3`）验收通过。代码围栏及有序、无序列表样式不在本轮范围，不追加实现，也不取消后续规划。

- 打开普通 Markdown 文档后，H1～H6 标题、粗体、斜体与行内代码显示对应样式；非编辑位置隐藏相应语法标记。
- 光标进入标题行或行内语法范围，以及选区触及范围时，显露对应标记；鼠标和键盘均可操作。复制仍取得所选原文，显示装饰不会改写文档或新增撤销步骤。
- 使用现有 `⌘S` 保存、`⌘Z` 撤销；浅深/系统外观沿用应用设置。中文候选期间保持显示稳定。
- 围栏内部保留原文，不套用本片标题/行内样式。不提供围栏语言高亮、折叠、列表排版、图片、链接点击、HTML、表格、公式、阅读模式、模式切换或格式命令。普通 1 MiB 读写边界不变。
- 可运行 `bun scripts/create-f012c-fixtures.ts` 生成一次性样本；保存会真实写盘，请勿使用重要文档测试。

Agent 已在 alpha.18 实际 WKWebView 窗口检查浅深呈现、全选显露标记、复制粘贴并保存后逐字节保真及撤销再保存。用户总体验收结论不补造真实中文输入、双标签交互或长样本滚动的逐项操作，也不扩大 Agent 证据。alpha.19 已由用户确认验收通过；不将这一结论补写为 Agent 曾启动或完成像素复验。OBL-027 关闭本片基础装饰及标题修复范围，未来扩展外观随对应切片继续验证，父 F-012 / F-042 未完成，性能不设预先门槛。

## 已验收：F-012b 保存消费者增量通道

[迭代记录与人工步骤](iterations/F-012b-incremental-save-channel.md)。验收包 `0.1.0-alpha.17`，hash `2in0kjzzbth2h`；类型、Lint 与独立双审通过，两套 Bun 各 390 pass / 0 fail、2111 assertions、60 files。

2026-09-25 用户明确确认本轮验收通过。仅记录总体结论，不追加用户具体操作，也不将此前自动化延迟、超时或未测项改写为 Agent 已验证。

- 沿用 `⌘S`、保存按钮、菜单和命令面板，局部编辑后保存通常上传相对已确认基线的 patch；诊断显示最后传输方式及载荷大小。整篇替换可能产生大 patch，不保证每次更小或更快。
- 镜像失配时最多一次用本次保存捕获正文重同步，不以旧磁盘内容覆盖编辑器；外部冲突、权限失败或保存不确定不当作可无限重试的失配。故障路径由可控自动测试覆盖，无需手工损坏文件。
- `bun scripts/create-f012b-fixtures.ts` 生成两篇一次性样本，含 BOM、混合换行、中文及 emoji；保存会真实写盘。用两篇分别局部修改、保存、切换与撤销/重做后再保存，核对内容、选区和历史。
- Agent 已在实际 WebView 对 `01-mixed.markdown` 连续增量保存；首增量诊断 583 bytes，中文/emoji 粘贴后的磁盘为 135 bytes、BOM、CRLF 2 / LF 1、无末尾换行。载荷诊断不是网络实际字节，不应将这个小样本解释为节省比例承诺。
- 第二文档原生选择器自动化多次延迟/超时后取消，Agent 未取得双标签 UI 通过证据；中文 IME、主题切换与选区保持此前留给人工验证。随后用户总体确认通过，不补造这些操作的自动化证据；粘贴不等于真实输入法验证。

普通生产 1 MiB 边界不变，未实现每键后台同步、自动保存、正式模式或大文档放开。OBL-001 保存消费者范围已验收关闭，未来解析消费者版本生命周期继续由 F-012 后续切片承接；OBL-012 / OBL-020 / OBL-027 / OBL-041 延期，OBL-062 既有验收与 F-018 剩余实验责任不变，父 F-012 未完成。

## 已验收：F-018a 合成大文档实验

[完整启动命令、测量记录与人工步骤](iterations/F-018a-large-document-probe.md)。alpha.16（hash `1wd6ua7rw1qww`）仅用于隔离的合成数据测量，不读取真实工作文件或保存正文。

2026-09-25 用户明确确认本实验切片验收通过；此前 Agent 未专项实测的历史边界仍保留，不因用户结论补造自动化证据。

- 退出 App 后以 `AGENTIC_MARKDOWN_PERF_LAB=1` 显式启动实验台；手动操作时同时设 `AGENTIC_MARKDOWN_PERF_AUTO=0`、`AGENTIC_MARKDOWN_PERF_AUTO_EXIT=0`。移除三个变量恢复普通工作区，不修改系统环境设置；有未保存内容时不要强制退出。
- 可运行 1/10/50 MB 或全部样本，取消后等待当前同步段结束，再重跑；实际已验证取消 50 MB 后重跑 1 MB。可查看和复制结果，二进制 RPC“不支持”是框架实测结果，不是实验失败。
- 完整报告 40 行中 39 成功、1 二进制不支持；重跑报告 16 行中 15 成功、1 不支持。原始报告链接保存在迭代文档，不把单次结果当性能门槛或多轮统计。
- 中间编辑视口仅在测量时挂载，结束后会清空；这不是工作文档或白屏故障。Agent 已观察浅色布局可读，但未专项实测浅深切换、Tab/Enter 和复制结果；随后用户确认本片人工验收通过，不补造这些操作的自动化证据。
- RTT 是全文上行加小型摘要回执，不是双向全文或首次打开成本；patch 基线另计。10/50 MB 仅状态层测量，真实视口仅 1 MB；帧机会不是实际绘制完成。CPU/RSS 的进程与采样边界见报告，不能称整 App 峰值；全文下行、严格单向、编码尺寸及实际复制等余项保留。

普通启动已核对原欢迎页、不自动运行实验，生产读写 1 MiB 边界不变。OBL-003 保持实现中；实验切片验收不能关闭全部测量责任或父 F-018 的正式模式、超长行保护。

## 已验收：F-017a 当前工作区关闭与退出确认

[迭代记录与人工步骤](iterations/F-017a-close-unsaved-confirmation.md)。alpha.15 于 2026-09-25 通过用户人工验收；此前 Agent 单样本窗口证据及未作多文档、浅深外观、全 clean 退出专项自动 UI 验证的历史边界保留。当前实现收口已有关闭保护，不新增自动保存或恢复功能。

| 操作 | 当前行为 |
| --- | --- |
| 关闭未修改标签 | 直接关闭；其他文档即使未保存也不应触发该标签确认。 |
| 关闭未保存标签 | 确认框显示目标文件名；取消保留，明确放弃仅关闭该篇，不自动写盘。背景标签关闭也针对该目标。 |
| 红灯、`⌘Q` 或退出菜单 | 主窗口关闭视为退出；一次确认全部未保存变更，全部已保存则不弹框。只有放弃与取消，无保存选项。 |
| 已有保存正在收尾 | 先等待收尾，再按最新内存与磁盘基线决定；无法确认时拒绝退出并显示中文失败提示，不泄露原始异常或路径。 |
| 重复请求与键盘 | 不叠加或复用过期确认；默认不放弃，Escape 取消。取消后恢复交互并保留内容。 |
| 一次性样本 | `bun scripts/create-f017-fixtures.ts` 生成两篇可写文件；仅在这些样本上测试放弃与退出。 |

保存挂起和迟到回执的精确时序通过可控自动测试覆盖，无需用户抢时间。OBL-046 当前工作区范围已验收关闭；完整正式模式、副区域及恢复记录消费者的统一命令接入和上下文复验仍由 F-017 后续切片承接，父功能部分完成。

## 已验收：F-016a 当前单文件只读保护

[迭代记录与人工步骤](iterations/F-016a-single-file-readonly.md)。只读保护是当前原文底座的写入限制，不是正式阅读模式。

| 操作或场景 | 当前实现与限制 |
| --- | --- |
| 打开只读文件 | 文件列表、标签和正文显示只读原因；仍可滚动、选择和复制，不能输入、剪切、粘贴、删除、撤销/重做正文或保存。 |
| 文件可写而父目录不可写 | 安全原子保存需要父目录能力，仍按只读处理；不以文件自身写位代替完整检测。 |
| 权限变化 | 授权对象的元数据监听、焦点/标签切换核对和有界刷新更新能力；不自动重读正文。变化检测并非零延迟。 |
| 已编辑后变只读 | 保留未保存内容、选区及历史；恢复权限后可继续，不自动保存、关闭或放弃。关闭脏文档仍需放弃确认。 |
| 无法确认写入能力 | 保守禁写并显示区别于已确认只读的提示；前端可写状态不保证保存一定成功，后端保存前仍复核。 |
| 一次性测试样本 | 运行 `bun scripts/create-f016-fixtures.ts`，生成可写文件、只读文件及父目录只读文件，并输出仅针对这些样本的权限切换命令。 |

仅覆盖 macOS 当前单文件、单硬链接与 1 MiB 原文底座，沿用 mode 写位全零时的保守拒绝；不提供修改权限入口。2026-09-25 用户明确确认 alpha.14 验收通过，含深色选区修复复验；不补造具体人工动作或额外自动验证证据。OBL-045 当前底座范围关闭，完整目录工作区、正式模式与未来写交互的能力接入及上下文复验继续由 F-016 后续切片承接，父功能部分完成。

## 已验收编辑与保存基础

### F-015a：当前文档安全手动保存（已验收）

[迭代记录与人工步骤](iterations/F-015a-manual-save.md)。本条更新 F-012a 原先“不能保存”的限制，不将其余正式模式或父功能一并提升为可用。

验收包为 `0.1.0-alpha.10`，2026-09-22 用户明确确认验收通过。自动测试与 Agent 界面证据见迭代记录，不补造用户具体操作；alpha.9 因资源定位修正被后续包取代，不作为交付包。

| 操作 | 当前行为 |
| --- | --- |
| 保存当前文档 | 编辑后按 `⌘S`，或使用保存按钮、菜单、命令面板；无活动文档、无变化或放弃确认期间不可保存。 |
| 保存期间继续编辑 | 保存发起时的内容快照；之后输入保留为未保存，不因旧回执清空新修改。 |
| 观察状态 | 区分未保存、保存中、已保存、失败/冲突、结果未确认；保存成功不重置撤销、选区或滚动。 |
| 外部修改或失去权限 | 拒绝覆盖已检测到的外部变化，保留内存修改并提示；不自动解决冲突。 |
| 保存结果未确认 | 不盲目重试；先核对磁盘，再按提示重新读取或重新选择文件。重新读取会经过放弃确认，注意保留仍需使用的内存内容。 |
| 关闭、清空、重读、刷新、退出 | 等待已开始写入的后台操作收尾，再按剩余未保存状态处理；这些操作不主动保存。 |
| 生成验收样本 | 运行 `bun scripts/create-f015-fixtures.ts` 创建保存、混合换行、外部冲突、只读和空文件五个一次性样本。 |

本轮限 macOS 普通、单硬链接本地文件和单文件 1 MiB；不支持另存为、自动保存、完整冲突解决、异常退出恢复或正式 Markdown 模式。保存保留 BOM、未触及的混合换行及末尾属性，不执行内容中的代码。原子替换和强同步调用不等于断电恢复已经实测，也不代表对所有卷或非协作外部写入竞态的保证。完整边界以迭代记录为准。

### F-012a：内存编辑底座（已验收）

[迭代记录与人工步骤](iterations/F-012a-memory-editing-foundation.md)。Electrobun 2.0.1 前置迁移与以下内存编辑基础行为均已验收。

选区修复复验包为 `0.1.0-alpha.8`：选中文字后切到另一标签再回来，即使正文尚未聚焦，也应看到选区高亮，不为显示选区抢走当前焦点。2026-09-22 用户明确确认 F-012a 验收通过，含该复验，OBL-062 关闭。alpha.5 / alpha.7 的历史界面证据保留，不改写为 alpha.8 全部重测。

中文确认限制焦点、支持 Escape 取消并恢复原焦点；更新重启只做受控测试和接线，未实际安装远程更新。正常刷新已实际验证，但导航调用不等于导航完成；静默失败无法证明销毁时会保持冻结，不盲目恢复输入。强制终止、异常退出会丢失内存编辑，完整 IME 专项尚未验收。

| 操作 | 新增或变化 |
| --- | --- |
| 输入原文 | 正文改为 CM6 原文编辑验证入口，可输入、选择、复制粘贴；不是正式编辑模式或源码模式。原先“当前编辑尚不支持保存”的限制由上方已验收 F-015a 更新。 |
| 切换或重复打开 | 保留各文档内存正文、选区、滚动与基础撤销记录；标签以“未保存”表示正文不同于读取基线。 |
| 撤销与重做 | 编辑区内使用 `⌘Z` / `⌘⇧Z`；撤销回读取基线时清除未保存标识。本轮仅基础验证，不代表完整 F-014。 |
| 文档诊断 | 分别显示磁盘快照和当前内存的 BOM、LF/CRLF、孤立 CR 与末尾属性，以及内存版本；仅观察，不转码。 |
| 关闭标签、重读、清空 | 有未保存变更时先询问，取消保留；明确放弃后执行。重读失败仍保留旧内存内容。 |
| 同路径被替换后重选 | 旧文档存在修改时先询问，不自动丢弃旧内存；取消不接纳新文件身份。 |
| 红灯、退出与刷新 | 汇总所有标签的修改，一次确认全部；取消后可继续编辑。确认及操作期间暂停编辑，通信失败不视为批准。 |
| 样本检查 | 运行 `bun scripts/create-f012-fixtures.ts` 创建一次性样本及 SHA256SUMS；仅测试内存编辑且不保存时校验磁盘未变。保存测试请使用 F-015a 样本，不能再以磁盘未变判断保存成功。 |

仍限 1 MiB 验证范围，超限编辑拒绝而非截断。F-012a 自身未提供写盘，已验收 F-015a 提供手动保存；仍没有自动保存、正式 Markdown 渲染、完整输入法专项或重启恢复。批准放弃或异常退出会丢失未保存修改。更新重启保护只验证受控接线，本轮不声称真实远程安装通过。OBL-062 已关闭，父 F-012 和其余延期责任仍未完成。

### F-014a：文档级撤销与中文输入基础

[迭代记录与验收步骤](iterations/F-014a-undo-ime-foundation.md)，验收包 `0.1.0-alpha.12`，2026-09-22 已通过人工验收。本轮在已验收 F-012a / F-015a 底座上统一历史命令和输入保护，不改变它们既有验收结论。

| 操作 | 当前行为与限制 |
| --- | --- |
| 撤销、重做 | 使用 `⌘Z` / `⌘⇧Z`、编辑菜单或命令面板；每篇文档历史独立，空历史禁用。历史由编辑器分组，不承诺每个字符单独一步。 |
| 保存后撤销 | 保存不清空历史；撤销离开保存内容时显示未保存，重做到保存基线恢复已保存。失败/未确认仍保留保守状态。 |
| 切换文档与输入框 | 标签切换保留历史；普通输入框撤销只作用于该输入框。面板中的显式“撤销/重做”命令作用于目标文档。 |
| 中文输入候选 | 候选期间阻止保存和切换标签，用户明确确认符合预期；本轮整体人工验收通过。系统因焦点自然提交/取消按实际行为判断，不保证候选窗口始终保持。不推断未报告的输入法品牌或逐项操作过程。 |
| 重读或关闭 | 明确批准重新读取或关闭重开后不恢复旧历史；放弃确认期间不允许修改正文。 |
| 生成样本 | `bun scripts/create-f014-fixtures.ts` 创建历史、独立文档、混合换行三个一次性样本。保存会真实修改磁盘文件。 |

仍为 1 MiB 内原文编辑验证底座，无正式编辑/源码模式、历史持久化或完整 CJK 保证。OBL-043 当前底座范围已验收关闭；日文、韩文、正式模式的同一命令接入与上下文复验、装饰/补全消费者仍留 F-014 后续切片，父功能部分完成。

## 维护规则

- 每轮涉及功能新增或变更时，同步更新本手册的操作方式、可观察行为和限制，并链接对应迭代记录。
- 已实现但尚未人工验收的行为放在“待验收功能”中；变更已有功能时，明确指出受影响的已验收行为与待验收差异，不提前覆盖为已交付结论。
- 用户确认通过后，将本轮行为更新到“已验收功能”，补充验收日期，并清理对应待验收条目。继承草稿不得因入口可见而自动转为已验收。
- 行为调整或功能移除时，更新当前说明，并在下方保留简短变更记录；实现方案、命令输出和测试细节仍留在原迭代文档中。

## 变更记录

- 2026-10-15：F-048c alpha160编辑/源码围栏代码折叠有限代验通过，新增语言/行数摘要、标题嵌套共存及安全展开；完整父项、阅读子窗、专项和最终离线仍开放。

- 2026-10-15：F-040a alpha159编辑/源码标题折叠非离线有限片经受托Agent代验与独立最终复核获主线批准，非用户亲验；新增箭头/命令入口、标签与模式保持及安全展开。阅读子窗口、大纲、代码折叠和最终离线不计为本片完成。

2026-10-05：F-026c 最小方案经主线及独立 Spec 核对后开始实施；尚无统一树交付或验收，不改当前预览/排序产品规则，父功能与离线最终人工保持开放。

2026-10-05：F-028b alpha.84 非离线内部接受/query 服务本片经最终独立复核后获主线受托代验通过，非用户亲验；自动刷新 UI 未交付，C 撤销历史仍待用户决定，离线及完整父项开放，Git 待实际执行。

2026-10-05：F-028b 最小方案经独立核对后开始实施内部候选接受与结果确认；尚无新增可用用户功能，不将内存基线接受描述为磁盘保存，离线及后续消费者保持开放。

2026-10-05：F-028a alpha.83 非离线内部服务本片经最终独立核对后获主线受托代验通过，非用户亲验；没有新增用户可操作的自动刷新功能，离线最终人工与完整父范围仍开放，Git 待实际执行。

2026-10-05：F-026b/F-027a 已提交推送并核验远端一致；开始 F-028a 内部候选基础方案，尚无新增可用功能，自动刷新留后续。离线最终人工与完整父功能不关闭。

2026-10-05：F-026b 分隔线由用户确认验证通过，合并既有 Agent 非指针代验后非离线本片通过；增加当前侧栏显隐、宽度记忆和重启布局恢复使用说明。F-027a 仍为 Agent 代验，组合 Git 阻碍解除但不预写提交结果；两片离线最终人工与完整父功能保持开放。

2026-10-02：启用用户授权的连续 MVP 迭代与 Agent 代验记录方式；F-019b 开始但尚未交付，不增加可用能力声明，不改变既有版本使用方式。

2026-09-27 本批用户总体验收通过：F-012f / F-018c / F-012g / F-012h 切片已验收，保留 CommonMark 引用无需空格，不采用针对此问题的额外修改。未补造逐项操作或 Agent 启动证据，父功能与全部余项仍开放；本次仅文档收尾。

2026-09-27 用户确认 A/B 修正方案并授权实施，新行为尚未交付；引用与长行容器呈现规则以顶部当前决定为准，保留旧 alpha.27 行为与验证记录。

2026-09-27 最新验收反馈：F-012f 引用/分隔线/围栏组合与 F-018c 长行容器样式待修改；F-012g/h 暂未发现问题，待总体确认。只记录反馈与待讨论方向，未修改生产代码或构建新包，alpha.27 历史验证不改写。

2026-09-27 L2 集中交付：F-012f 引用/分隔线、F-018c 长行局部保护、F-012g 生命周期与命令回归、F-012h 非活动解析回收随 alpha.27 进入集中人工验收；未改变 1 MiB 限制或宣布父功能完成，使用方式及未完成范围见本批清单。

2026-09-27 本批收尾：用户确认 A / F-012e alpha.26 验收通过，并接受 B / F-013b 受托 Agent 代验结果；C/D 历史验收保留。不补造逐项亲验或未复验项，未来消费者责任开放，父功能未完成；恢复逐轮用户选择，未提交或推送。

2026-09-26 批次反馈：C / F-014b alpha.23 用户总体验收通过；A 其余项通过、围栏显隐调整待打包复验；B/D 尚未人工验证。OBL-064 当前消费者已验收但后续仍开放，父功能未完成；不补造逐项用户操作。

| 日期 | 功能 | 记录 |
| --- | --- | --- |
| 2026-09-26 | [F-012d](iterations/F-012d-basic-list-presentation.md) | 用户确认 alpha.22 验收通过；OBL-068 仅列表外观范围已验收、其他未来扩展开放，父功能未完成，三项延期保持。不补造用户逐项操作或修改原验证记录。 |
| 2026-09-26 | [F-012d](iterations/F-012d-basic-list-presentation.md) | 超时后样本恢复读取，实际窗口基础列表、激活标记、源码往返及代码/HTML隔离已验证；中文 IME、深色、完整复制保存及软换行专项仍留人工。工具超时不作性能结论，OBL-068 整项和父功能不关闭。 |
| 2026-09-26 | [F-012d](iterations/F-012d-basic-list-presentation.md) | alpha.22 已交付、待人工验收；全量 420 项测试及独立两轴复核通过。新版已启动，但样本打开自动化超时，实际列表交互留人工；OBL-068 及父功能保持开放。 |
| 2026-09-26 | [F-012d](iterations/F-012d-basic-list-presentation.md) | 用户授权基础列表排版实现，尚未交付；仅列表呈现、不改原编号或缩进，不含续写/复选框/围栏样式，OBL-068 列表外观承接且整项开放。 |
| 2026-09-26 | [F-013a](iterations/F-013a-source-mode-foundation.md) | 用户确认 alpha.21 验收通过；OBL-028 / OBL-042 本片基础外观及切换命令范围关闭，未来责任由 OBL-069 / OBL-070 保留，父未完成。不补造逐项用户操作或改写历史验证。 |
| 2026-09-26 | [F-013a](iterations/F-013a-source-mode-foundation.md) | 纯代码源码样式 alpha.21 已交付、待人工复验；本机全量 413 项测试及独立复核通过，未启动新包或完成真实窗口复验，旧版未强退。 |
| 2026-09-26 | [F-013a](iterations/F-013a-source-mode-foundation.md) | 用户确认源码为统一等宽字体/字号/常规字重、仅颜色高亮的纯代码样式；计划 alpha.21，尚未构建交付，alpha.20 历史与其余范围保留。 |
| 2026-09-26 | [F-013a](iterations/F-013a-source-mode-foundation.md) | alpha.20 已交付，待人工验收；本机与包内 Bun 各 412 项测试、独立复核及真实窗口模式/选区/历史/保存回归通过。真实 IME、双标签、长文与浅色留人工，OBL-028 / OBL-042 不关闭、父功能未完成。 |
| 2026-09-26 | [F-013a](iterations/F-013a-source-mode-foundation.md) | 用户选择 A 并授权源码模式基础实现，当前开发中、尚未交付或验收；只记录计划，不将自动异常降级或完整模式能力写成可用。 |
| 2026-09-26 | [F-012c](iterations/F-012c-basic-live-formatting.md) | 用户确认 alpha.19 标题缩进修复验收通过；OBL-027 本片基础装饰及标题修复范围关闭，后续扩展外观继续验证，父功能与其他延期边界不变。不补造逐项用户操作。 |
| 2026-09-26 | [F-012c](iterations/F-012c-basic-live-formatting.md) | 标题缩进修复 alpha.19 已构建交付，hash `1k4fgrxx9s6d3`；全量 404 项测试、定向 14 项及独立复核通过，待人工复验。尚未启动新包或完成真实窗口像素复验，alpha.18 验收历史保留，OBL-027 不关闭。 |
| 2026-09-26 | [F-012c](iterations/F-012c-basic-live-formatting.md) | 用户授权标题缩进修复，计划 alpha.19，当前实现中、尚未交付；alpha.18 基础验收保留，OBL-027 不关闭，修复须另行复验。 |
| 2026-09-25 | [F-012c](iterations/F-012c-basic-live-formatting.md) | 用户确认 alpha.18 验收通过，保留正文 Markdown 标题缩进不齐问题待修复复验；OBL-027 暂不关闭，围栏及列表样式属本片范围外，不取消后续需求，父 F-012 / F-042 未完成。不补造逐项用户操作。 |
| 2026-09-25 | [F-012c](iterations/F-012c-basic-live-formatting.md) | alpha.18 基础即时排版与标记显隐进入待人工验收；两套 Bun 各 401 项测试及实际窗口浅深/全选/复制保存/撤销回归通过，真实中文输入、双标签与长样本滚动留人工。OBL-027 未关闭，F-012 / F-042 父功能未完成，其余范围保留。 |
| 2026-09-25 | [F-012b](iterations/F-012b-incremental-save-channel.md) | 用户总体确认 alpha.17 验收通过，OBL-001 保存消费者范围关闭；未来解析消费者版本生命周期、四项延期、普通 1 MiB 与 F-018 余项保留，父 F-012 未完成。不补造逐项操作，不改写自动化未测历史。 |
| 2026-09-25 | [F-012b](iterations/F-012b-incremental-save-channel.md) | alpha.17 保存消费者增量通道进入待人工验收；两套 Bun 各 390 项测试及单样本连续增量保存、字节核对通过，双标签/IME/主题/选区留人工验证。OBL-001 未关闭，四项延期、普通 1 MiB 与 F-018 余项保留。 |
| 2026-09-25 | [F-018a](iterations/F-018a-large-document-probe.md) | 用户确认 alpha.16 实验切片验收通过；原始报告和 Agent 验证边界保留，不补造逐项用户动作。OBL-003 整项仍实现中，剩余测量责任不关闭；普通 1 MiB 边界不变，父 F-018 部分完成。 |
| 2026-09-25 | [F-018a](iterations/F-018a-large-document-probe.md) | alpha.16 合成实验进入待人工验收，两套 Bun 各 382 项测试及两路独立审查通过；40 行完整报告、50 MB 取消与 1 MB 重跑证据保留。普通 1 MiB 边界不变，OBL-003 余项仍实现中，父 F-018 未完成。 |
| 2026-09-25 | [F-017a](iterations/F-017a-close-unsaved-confirmation.md) | 用户确认 alpha.15 人工验收通过，OBL-046 当前工作区范围关闭；正式模式、副区域及恢复记录消费者接入和上下文复验保留，父 F-017 部分完成。不补造逐项用户动作，不授权自动 Git 或选择下轮实现。 |
| 2026-09-25 | [F-017a](iterations/F-017a-close-unsaved-confirmation.md) | alpha.15 构建完成，两套 Bun 各 368 项测试通过；单样本具名确认、默认继续编辑、Escape 取消及 `⌘Q` 放弃实际退出已验证，两份样本 SHA256 未变。多文档、浅深及全 clean 退出留人工验收，OBL-046 与父 F-017 未关闭。 |
| 2026-09-25 | [F-017a](iterations/F-017a-close-unsaved-confirmation.md) | 具名关闭确认、有效请求收尾失败提示与联动回归完成，368 项测试及独立复核通过，待人工验收；alpha.15 构建及窗口证据待补，OBL-046 与父 F-017 未关闭。 |
| 2026-09-25 | [F-016a](iterations/F-016a-single-file-readonly.md) | 用户确认 alpha.14 人工验收通过，含深色选区修复复验；OBL-045 当前单文件原文底座范围关闭。完整目录工作区、正式模式与未来写交互的能力接入及上下文复验保留，父 F-016 部分完成；不追加未报告的逐项动作。 |
| 2026-09-25 | [F-016a](iterations/F-016a-single-file-readonly.md) | alpha.14 选区视觉修复已构建启动，362 项测试与深色只读/可写选区截图验证通过；仅该项待用户复验，浅色需顺手检查无回归。其他人工项保持通过，OBL-045 与父 F-016 不提前关闭。 |
| 2026-09-25 | [F-016a](iterations/F-016a-single-file-readonly.md) | 用户确认其他人工项通过，仅深色选区浅底与白字低对比待修复及复验；alpha.13 已截图复现，alpha.14 尚待构建。仅调整选区视觉，OBL-045 与父 F-016 不提前关闭。 |
| 2026-09-25 | [F-016a](iterations/F-016a-single-file-readonly.md) | 用户退出旧版后，补充 alpha.13 真实窗口只读阻写、权限恢复、保留未保存内容、关闭取消与两次保存验证；复制/粘贴、中文候选、深色及全部入口仍留人工验证。无代码变更或重包，OBL-045 与父 F-016 未关闭。 |
| 2026-09-22 | [F-016a](iterations/F-016a-single-file-readonly.md) | 当前单文件只读标识、权限刷新与写入口保护实现完成，361 项测试通过，待人工验收；未擅自处理旧窗口未保存内容，真实窗口证据仍待补充。OBL-045 与父 F-016 未关闭。 |
| 2026-09-22 | [F-014a](iterations/F-014a-undo-ime-foundation.md) | 用户确认本轮验收通过，特别确认中文候选期间无法保存和切换标签符合预期；转入已验收功能并关闭 OBL-043 当前底座范围。父 F-014 仍部分完成，正式模式命令接入与完整 CJK 等后续责任保留，不追加未报告的人工证据。 |
| 2026-09-22 | [F-014a](iterations/F-014a-undo-ime-foundation.md) | alpha.12 统一历史命令及组合输入保护进入待人工验收；两套 Bun 各 352 项测试和窗口双文档历史回归通过，真实中文候选仍待人工验证。OBL-043 与父 F-014 未关闭。 |
| 2026-09-22 | [F-012a](iterations/F-012a-memory-editing-foundation.md) / [F-015a](iterations/F-015a-manual-save.md) | 用户明确确认两片验收通过，含选区修复复验；关闭 OBL-002 / OBL-009 / OBL-044 / OBL-062 / OBL-063。父功能仍部分完成，不补造具体人工操作，不授权 Git 操作。 |
| 2026-09-22 | [F-015a](iterations/F-015a-manual-save.md) | 用户确认 Node-API 原生路线；当前文档手动保存、快照状态和写入收尾保护进入待人工验收，四项承接未关闭，父 F-015 未完成；F-012a 选区复验不随本轮关闭。 |
| 2026-09-22 | [F-012a](iterations/F-012a-memory-editing-foundation.md) | 用户确认除选区显示外其他项目通过；alpha.8 接入 CM6 drawSelection 修复失焦高亮，324 项测试及重复切换界面验证通过，仅该项待用户复验，整体与 OBL-062 未关闭。 |
| 2026-09-22 | [F-012a](iterations/F-012a-memory-editing-foundation.md) | alpha.7 最终构建、两套 Bun 全量 323 项测试及窗口回归通过，样本磁盘 SHA256 全部保持；待用户验收，OBL-062 与五项延期、父功能边界不变。保留 alpha.6 滚动回归失败及修复记录。 |
| 2026-09-22 | [F-012a](iterations/F-012a-memory-editing-foundation.md) | 内存编辑、逐文档状态、局部保真及放弃确认已接入，待人工验收；alpha.5 构建与阶段实测已记录，alpha.6 最终包及滚动修正回归待补。OBL-062 未关闭，父功能与五项延期不提前验收。 |
| 2026-09-22 | [F-012a 前置迁移](iterations/F-012a-memory-editing-foundation.md) | 用户确认“验证通过。进入下一轮迭代”，Electrobun 2.0.1 / alpha.4 迁移人工回归通过；不扩写操作证据，不代表编辑底座、未保存保护或 OBL-062 完成。 |
| 2026-09-22 | [F-012a 前置迁移](iterations/F-012a-memory-editing-foundation.md) | 升级 Electrobun 2.0.1，alpha.4 完成自动检查和基础运行回归，待人工回归验收；仍无编辑和保存，官方关闭保护仅在隔离验证程序测试。 |
| 2026-09-22 | [F-011](iterations/F-011-persistent-document-tabs.md) | 用户回复“验收通过”，常驻文档标签转入已验收，验收包 0.1.0-alpha.3；保留历史自动与实测边界，不追加用户具体操作。后续编辑、模式/锚点、恢复及缓存责任保留。 |
| 2026-09-22 | [F-011](iterations/F-011-persistent-document-tabs.md) | 常驻标签、同文档去重、快照切换及关闭重开已实现并自动验证，待人工验收；后续模式/编辑/恢复范围保留。 |
| 2026-09-22 | [F-010](iterations/F-010-text-fidelity.md) | 用户确认“验证通过”，读取保真范围转入已验收；保留既有自动验证记录，不扩写用户具体操作。OBL-062 / OBL-063 继续待承接，不自动开启下一轮或授权 Git 操作。 |
| 2026-09-22 | [F-010](iterations/F-010-text-fidelity.md) | 读取保真元信息与中文诊断完成实现和自动验证，验收包为 0.1.0-alpha.2，待人工验收；编辑与保存保真仍由后续功能承接。 |
| 2026-09-22 | [F-009a](iterations/F-009a-welcome-standalone-files.md) | 用户确认验收通过，切片转入已验收；保留 Agent 当时因 Mac 锁定未实测的记录，不扩写用户具体操作。F-009 父功能部分完成，OBL-039 / OBL-040 继续待承接。 |
| 2026-09-21 | [F-009a](iterations/F-009a-welcome-standalone-files.md) | 欢迎页、独立文件叶子、去重和只读切换完成实现与自动验证，待人工验收；真实新窗口检查受 Mac 锁定阻塞。欢迎页后续入口留在承接台账，不关闭完整父功能。 |
| 2026-09-21 | [L1 集中验收](iterations/L1-module-acceptance.md) | 用户确认“模块 1～6验证通过”，F-008a 转入已验收，方案 A 的 L1 基础范围完成；F-002 持续约束及后层责任保留，恢复逐轮选择，不授权提交或推送。 |
| 2026-09-21 | [F-008a](iterations/F-008a-shell-security-baseline.md) | 按方案 A 补齐 L1 当前外壳安全、匿名日志和设置版本基线；实现与自动验证完成，待集中按模块人工验收，后续消费者保留。 |
| 2026-09-21 | [F-005a](iterations/F-005a-document-task-cancellation.md) | 为当前只读入口加入后台取消、有界最新任务调度和提交检查，完成自动验证，待人工验收；父功能和缓存能力未完成。 |
| 2026-09-19 | [F-001](iterations/F-001-app-shell.md) | 建立手册，补录已验收的应用外壳、窗口操作、侧栏切换及离线启动；其余 starter 能力保持继承草稿。 |
| 2026-09-20 | [F-003a](iterations/F-003a-document-read-service.md) | 新增只读文档服务验证入口，替换正文占位内容；自动验证后进入待人工验收，不改变 F-001 已验收结论或提升完整 F-003 状态。 |
| 2026-09-20 | [F-003a](iterations/F-003a-document-read-service.md) | 用户确认六步基础交互与离线验收通过；剩余内容修改/版本变化人工检查待完成，切片仍待人工验收。 |
| 2026-09-20 | [F-003a](iterations/F-003a-document-read-service.md) | 用户确认修改后的内容已显示，截图验证新身份及旧快照提示清除；只读切片验收通过，完整 F-003 仍为部分完成。 |
| 2026-09-20 | [F-004a](iterations/F-004a-single-file-authorization.md) | 新增单文件路径识别与只读授权强化，完成自动验证并进入待人工验收；F-004 父功能未完成，F-003 仍为部分完成。 |
| 2026-09-20 | [F-004a](iterations/F-004a-single-file-authorization.md) | 用户明确确认验收通过，切片转入已验收功能；F-004 仍为部分完成，保留自动操作中通信失败的历史观察与未确认原因。 |
| 2026-09-20 | [F-006a](iterations/F-006a-command-entrypoints.md) | 统一现有五项命令的按钮、菜单、快捷键和命令面板入口及可用状态，完成自动验证并进入待人工验收；完整 F-006 与 F-007 未完成。 |
| 2026-09-20 | [F-006a](iterations/F-006a-command-entrypoints.md) | 用户确认“验证通过。进入下一轮”，切片转入已验收功能；F-006 仍为部分完成，不扩大输入法或离线验证证据。 |
| 2026-09-21 | [F-007a](iterations/F-007a-chinese-shell-theme.md) | 当前自有界面固定中文，移除语言选择，完善浅色/深色/跟随系统外观及偏好保存；实现与自动验证完成，待人工验收，不提升其他 starter 草稿或完整 F-007 状态。 |
| 2026-09-21 | [F-007a](iterations/F-007a-chinese-shell-theme.md) | 用户确认“验收通过”，本轮清单验收完成，切片转入已验收功能；F-007 仍为部分完成，开发阶段自动验证证据边界保持不变。 |
| 2026-09-21 | [F-005a](iterations/F-005a-document-task-cancellation.md) | 用户确认“验收通过”，切片转入已验收功能；F-005 仍为部分完成，取消竞态与有界调度继续以既有自动测试为证，不扩写人工操作或测量结果。 |
# F-051a 阅读有限片通过（2026-10-14）

F-048a 阅读代码正文/复制 **alpha141非离线有限片已获主线批准受托Agent代验通过，非用户亲验**：阅读显示canonical代码正文与纯文本语言，hover/键盘焦点显示复制按钮，只复制正文、反馈结果，不包含围栏/info string，不改原文/history。只读可复制；实际WK鼠标及Option+Tab后Return/Space复制、正常粘贴核验和主题复用已有有限证据，无新原生桥。普通Tab未到控件、失败并发/EOL等未逐项真实验收边界见[F-048a唯一记录](iterations/F-048a-reading-code-content-copy.md)。高亮、折叠、行号、编辑右键入口、完整父及offline-final仍开放；Git待主线执行。

F-051b编辑消费者 **alpha140 非离线有限片已获主线批准受托 Agent 代验通过，非用户亲验**：五型提示块未触及时显示固定图标标题，选区触及整块恢复marker；源码仍原文，只读不获写能力。后台完整Lezer仅提取定义标识符，停稳后逐步呈现；失败保原文并提示重试，不新增折叠/类型/标题。两独立最终复核与真实WK有限证据已完成；自然物理IME、完整像素/复杂嵌套矩阵、新Worker错误重试真实注入及RSS仍未实操。完整父/三模式汇合和最终离线保持开放，Git待主线执行，详见[F-051b唯一记录](iterations/F-051b-editing-callouts.md)。下方F-051a段落为alpha139阅读片交付时的边界记录，其“编辑后续”已由本条更新，不表示完整父完成。

GitHub Alert 的 canonical/阅读有限片alpha139已获主线批准非离线受托Agent代验通过，非用户亲验。阅读对根层引用首行精确大写 `[!NOTE]`、`[!TIP]`、`[!IMPORTANT]`、`[!WARNING]`、`[!CAUTION]` 显示“备注/提示/重要/警告/注意”及固定图标、主题颜色；标记必须独立一行、无尾随空白且有正文。未知、小写、同线标题、折叠符号、空 Alert 以及列表/引用内部的标记仍是普通引用。不是完整 GitHub 服务端语法等价。

编辑/源码保持原文，不新增写入、折叠、链接入口或自动保存。LF/CRLF/CR/BOM 与实体自动链接正文适配已有正式测试；实际纸页/墨夜外观、受控审计、只读、安全回退及正常退出已有有限WK代验证据。未实操矩阵不扩大；完整 F-051/S-20、编辑 Callout 呈现与三模式一致性、最终离线人工继续开放。方案与失败证据见 [唯一迭代](iterations/F-051a-github-alert-reading.md)，Git待主线执行。
