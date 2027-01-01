# F-024e 可见 JavaScript 围栏着色实验

> 状态：2027-01-01，alpha.430 已由 Agent 代验，独立代码及最终交付复核通过。F-024、F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024d](F-024d-fence-span-transport.md)。仅在单独实验中，用同一个编辑器给合格 JavaScript 围栏添加颜色。普通窗口和只看传输统计的实验不启用着色。阅读窗、其他语言及围栏换行策略不变。

## 最小方案

将已校验的块内 UTF-16 区间映射回文档，复用本地样式表生成 CodeMirror 行内装饰，仅设置颜色。按原上限保留当前视图最多 4,096 个标记，观察构造和同步更新用时。过期结果不应用，切走、折叠或修改时清理。OBL-014 承接本视图装饰失效，OBL-022 承接标记数量与成本观察，跨资源调度和配额仍开放。

## 最小验收

- 自动核对正文位置、单块失败、密集上限、切模式、折叠、输入和晚到隔离。
- 真实 WK 检查普通与密集片段的颜色、编辑、撤销、源码与切回，记录耗时，回归普通窗口。

## 继承约束检查

- F-002 仅用合成文档和本地语言模块，保持联网，最终离线集中人工确认。
- 中文与外观沿用实验采样入口，代码颜色跟随现有浅深外观。
- 命令与键盘沿用模式快捷键和采样按钮，无新命令。
- 安全与日志只用已校验编号对应的固定样式，不执行代码，不记录正文。观察同步开销，不新设性能门槛。

## 实现与边界

- 打包应用的 [开关](../../apps/desktop/src/bun/app/window.ts)增加 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB=fence-color`，沿用 [fence-worker](F-024d-fence-span-transport.md) 的本地按需模块及授权边界。仅此选项启用装饰。同步路径和原后台实验保留。
- [视图插件](../../apps/desktop/src/client/fence-language-lab.ts)在当前代次通过验证后把块内起止与正文起点相加。[颜色模块](../../apps/desktop/src/client/fence-colors.ts)复用固定表生成行内标记，颜色由现有浅深外观决定。标点及普通引用名称保持前景色。装饰不写回状态或历史，调用 `view.update([])` 刷新该视图。修改、模式、可见范围、折叠或语法树变化时撤销旧结果。组合期间返回的标记暂不应用，结束后重新检查。未覆盖实体输入法。
- [采样](../../apps/desktop/src/components/editor-cache-probe.tsx)记录当前标记数和从构造装饰到同步刷新返回的耗时，不含后台解析、排队、先前标记清除、后续布局和绘制。CodeMirror 可见范围含缓冲区，块一旦符合条件就整块处理，标记数不等于 DOM 节点数量。
- 首轮模拟模式切换没有提供重配置交易，旧标记仍有一个。增加模式直接比对，修正测试访问类型、空方法及导入顺序后，相关文件 Prettier、`bun run typecheck`、`bun run lint` 通过。测试覆盖 BOM、CRLF、中文、表情、失败邻块、过期请求、组合期间延迟、切源码和隐藏。模拟未复现真实窗口故障。
- 独立代码复核以 alpha.429 包内 Bun 加载本轮源码，9 个文件 76 项、1,478 次断言通过。独立探针核对跨行注释、分段可见范围、折叠、组合输入期间晚到及结束后重算。15 轮各 4,096 个标记的位置与类别均一致，单纯构造耗时 0.097～2.576 毫秒，未涉及真实界面。

## 构建与自动验证

- 源码与 alpha.430 包内 Bun 分别执行 `bun test apps/desktop/src/client/{fence-spans,fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 301 项、3,970 次断言通过。包内全量 349 个文件，2,644 通过、55 跳过、0 失败，50,643 次断言。
- macOS arm64 以 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 构建一次。版本 0.1.0-alpha.430，构建标识 `3rt66iq06vrlk`，压缩包 SHA-256 为 `0312b114bda3a7230fabd3a1e54fc5c12a8b7ad59dc0f5395f6b3f8d53fdc64b`。主入口 `index-BRoiQJDP.js` 的静态依赖未包含新增 JavaScript 语法模块，包内 `fence-parser.worker-D8Ll733k.js` 与构建输出一致，131,521 字节。保留构建中的分块体积、未读字段、重复库及 hdiutil 弃用警告。

## 真实 WK 窗口代验

2027-01-01，主线 Agent 在隔离数据目录用系统选择器加入五份合成文档。a～d 沿用 [F-024c](F-024c-fence-worker.md) 输入，e.md 含 js、other 和普通段落。浅色窗口中，js 关键字为紫色，定义与属性为蓝色，含中文和表情的字符串为绿色，数字为橙色，注释为灰色。other 内同一条声明未着色。将 42 改为 472 后状态变为未保存，普通段落仍为 42。一次撤销恢复已保存。切源码看到完整围栏和普通段落，无实验着色，切回编辑恢复标记。深色外观未做实窗核对。

每次使用「采样缓存」读取当前结果。下表耗时均为毫秒。标记数包含保持前景色的引用名称与标点。

| 操作 | 块 | 码元 | 标记 | 后台解析 | 同步更新 |
| --- | --- | --- | --- | --- | --- |
| e.md 打开 | 1 | 82 | 22 | 3 | 2 |
| 改数字 | 1 | 83 | 22 | 1 | 4 |
| 撤销 | 1 | 82 | 22 | 0 | 4 |
| 切源码 | 0 | 0 | 0 | 0 | 0 |
| 切回编辑 | 1 | 82 | 22 | 3 | 1 |
| b.md 两种围栏 | 2 | 18 | 5 | 1 | 1 |
| a.md 首屏、文末、回首屏 | 0→1→0 | 0→17→0 | 0→4→0 | 0→2→0 | 0→1→0 |
| c.md 连续小于号，首屏与翻页 | 1→2 | 2048→4096 | 0→0 | 19→41 | 0→0 |
| d.md 密集运算符，首屏与翻页 | 1→2 | 2048→4096 | 2048→4096 | 4→5 | 4→81 |
| 首块行首输入 7，长度变为 2049 | 1 | 2048 | 2048 | 2 | 4 |
| 撤销 | 2 | 4096 | 4096 | 3 | 8 |
| 切源码再切编辑 | 0→2 | 0→4096 | 0→4096 | 0→14 | 0→7 |
| 关闭重开 d.md，首屏与翻页 | 1→2 | 2048→4096 | 2048→4096 | 4→6 | 4→84 |
| 新进程独立打开 d.md 后翻页 | 2 | 4096 | 4096 | 6 | 87 |

d.md 每块一行，内容为 `1+` 重复 1,024 次。新进程实窗可见长行换行后数字与加号仍交替着色。每次两块合计回传 24,576 字节。反复上下翻动但采样仍是同一结果时不重复计数。翻页时同步更新三次为 81、84、87 毫秒，明显高于撤销与切回编辑时的 8、7 毫秒。当前数据不足以归因，也不能代表完整输入延迟。暂不在普通窗口启用。

同包关闭实验开关，独立打开 e.md。两种围栏沿用原样，正文未着色，无采样按钮。切源码可见完整标记，关闭回欢迎页。三个窗口分别用 ⌘Q 退出，等待命令均返回 0，五份文件 SHA-256 均未改变。保留安装集成 FileNotFound、sandbox_extension_issue_file_to_process 与部分启动日志中的 IMKCFRunLoopWakeUpReliable 提示。未验安装。

## 接续

下一片 F-024f 优先对照密集标记翻页、首次编辑清除与再次着色的耗时，验证如何减少同步工作。正式入口、其他语言、阅读窗和全局调度配额仍开放。本轮无新增集中人工验收，最终离线仍留用户确认。
