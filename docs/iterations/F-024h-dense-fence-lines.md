# F-024h 只跳过密集代码行的着色

> 状态：2027-01-01，alpha.433 已按连续迭代授权由 Agent 代验，独立代码及最终交付复核通过。F-024、F-048 仍开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-024g](F-024g-dense-fence-colors.md) 发现密集行的整块回退可以避开同步着色开销，但同一围栏中正常的代码也会失去颜色。本轮优先验证逐行回退。普通窗口保持关闭。

## 最小方案

以 `fence-bounded` 为对照。新增实验 `fence-lines`，保持完整解析，沿用每行 256 个标记的实验值。只在构造装饰前剔除过密的物理行，跨行标记保留在相邻普通行的部分。继续按原始区间计量传输，区分实际装饰和跳过行数。OBL-014 核对编辑、视口复用和过期结果，OBL-022 核对局部回退、数量和耗时。多模块调度、配额和正式产品选择仍开放。

## 最小验收

- 自动验证边界、多行、跨行注释、失效和计数，保持对照组行为。
- 同包真实 WK 对比含普通行和密集行的围栏，检查编辑撤销、源码往返、普通窗口和退出，核对夹具摘要。

## 继承约束检查

- F-002 只解析本地合成文档，联网状态不变，最终离线检查集中进行。
- 中文与外观沿用现有浅深主题和中文面板，实窗核对中文注释与颜色。
- 命令与键盘沿用现有采样、切模式和撤销，核对快捷键，不新增命令。
- 安全与日志仅处理已校验的区间，不执行代码，不记录正文或路径，采样只增加计数。

## 实现及自动验证

- [逐行判断](../../apps/desktop/src/client/fence-colors.ts)在已校验、按位置排序的区间中查找每个 LF 行的第 257 个标记。首次遇到过密行才创建保留区间，按原始 UTF-16 坐标复制普通行，裁去过密行与相邻换行符。未触发回退的围栏直接复用原区间。代码的自动拆行不影响计数。
- [编辑器实验](../../apps/desktop/src/client/fence-language-lab.ts)继续按原上限筛选，单块 2,048 码元，每批最多四块、合计 4,096 码元。原始解析量及传输字节不扣减。回退计数在新请求时清空，纯视口变化复用仍合格的区间，编辑、折叠、切模式或树变更后失效。[面板](../../apps/desktop/src/components/editor-cache-probe.tsx)明确区分回退行数和块数。
- 相关文件 Prettier、`bun run typecheck` 和 `bun run lint` 通过。源码与 alpha.433 包内 Bun 分别运行 `bun test apps/desktop/src/client/{fence-spans,fence-worker-client,fence-language-lab,source-highlighting,commonmark-source-highlighting,editor-mode,table-grammar,editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,editor-code-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts apps/desktop/src/bun/documents/image-reader.test.ts`，各 310 项通过、4,599 次断言。独立代码复核用 alpha.432 包内 Bun 加载当前源码，85 项通过、2,107 次断言。另对照 5,000 组区间和 127 组视口变化，复核折叠、模式切换、模拟组合输入及迟到回执。
- 本地 Rust 1.90.0，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 通过。未签名 macOS arm64 压缩包 SHA-256 为 `c4b106eba9a663a0f18730b043fef2e52b12ab091a588aa5bb9c79d7f2c0a86d`，更新清单和包内版本标识 `35bonb10tbj0w`，版本均与源码相同。Worker 资源 131,521 字节，包内与构建目录逐字节一致。保留大分块、Rust、重复链接库及镜像命令弃用警告。
- 夹具预检首次从仓库根执行无法解析 `@lezer/javascript`，在依赖所属的 `apps/desktop` 重跑成功。
- 包内 Bun 在隔离 HOME、应用数据和临时目录、`umask 022` 下执行 `bun test`。349 个文件、2,653 项通过、55 跳过、0 失败，51,273 次断言。全量结束后才开始两组着色实测。

## 真实 WK 代验

同包分别用独立应用数据启动普通、`fence-bounded` 和 `fence-lines` 三个窗口。普通窗口从系统选择器打开 h.md，已保存，中文、表情和代码可见，⇧⌘M 显示原始围栏，未见采样按钮，⌘W 回欢迎页。

两个实验窗口使用同样的顶层 `~~~js` 夹具。三行正文依次为 `const top = 12; /* 前文🙂`、`*/` 加若干对 `1+` 再加 `1/*`、`后文 */ const bottom = 34;`。h.md 重复 127 对，l.md 重复 953 对。下表双读数依次为整块 / 逐行，耗时为本机单次采样，单位毫秒。

| 样本和操作 | 原始区间 | 着色标记 | 回退块 / 行 | 后台解析 | 同步更新 |
| --- | --- | --- | --- | --- | --- |
| h.md 打开 | 267 | 0 / 12 | 1 / 1 | 8 / 6 | 0 / 2 |
| h.md 删除第一个加号 | 265 | 265 / 265 | 0 / 0 | 2 / 1 | 7 / 6 |
| h.md 撤销 | 267 | 0 / 12 | 1 / 1 | 2 / 1 | 0 / 1 |
| h.md 切回编辑 | 267 | 0 / 12 | 1 / 1 | 6 / 6 | 0 / 1 |
| l.md 翻页后输入 7 | 1919 | 0 / 12 | 1 / 1 | 2 / 2 | 0 / 0 |
| l.md 撤销 | 1919 | 0 / 12 | 1 / 1 | 2 / 2 | 0 / 1 |
| l.md 切回编辑 | 1919 | 0 / 12 | 1 / 1 | 13 / 9 | 0 / 1 |

- h.md 中间行原有 257 个标记。从文首下移四次、右移四次后退格，行首从 `*/1+1` 变成 `*/11`，中间行剩 255 个标记。⌘Z 恢复已保存，⇧⌘M 往返后浅色实窗看到中间行自动拆成三行黑字，上下两行的中文注释均呈灰色，关键字、名称与数字分别呈紫、蓝、橙色。
- l.md 翻页后主光标行内偏移 930，输入后 931，撤销回到 930 和已保存状态。两种模式往返均在源码时清空区间和装饰。同步更新含筛选、构建装饰及需要时调用视图更新。0 是计时显示值，不代表完整按键、绘制或后台执行耗时为零。
- 逐行实验另开 [F-024g](F-024g-dense-fence-colors.md) 的 d.md。翻页后两块共 4,096 个区间，回退两行。输入 7 使一块超长，只解析剩余一块，回退一行。撤销及源码往返后均回退两行，着色标记为零。
- 三次 ⌘Q 正常退出，等待命令均返回 0，三份合成夹具 SHA-256 不变。三次均见安装集成 FileNotFound、sandbox_extension_issue_file_to_process 及 IMKCFRunLoopWakeUpReliable 日志。未验安装、深色外观和自然组合输入。

## 结论与接续

逐行实验在两个混合样本中保留了同一围栏里普通行的颜色，行中撤销和切回编辑时同步更新均为 1 毫秒。256 仍是实验值，普通窗口未启用。下一片 F-024i 按 S-16、S-16a 把 JavaScript 别名和按需加载统一到本地语言注册表，先核对未知语言、失败隔离和窗口内复用，再承接正式高亮与其他语言。代码换行专项保持待定，无新增集中人工项，最终离线留用户确认。
