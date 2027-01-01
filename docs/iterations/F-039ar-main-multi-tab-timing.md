# F-039ar 多篇文档往返的切换耗时

> 状态：2027-01-01，Agent 真实窗口代验通过。独立复核已核对夹具、成本、定向测试记录，并复算六组和合并中位数，通过。F-039 和 OBL-024 保持开放。

<!-- obligations: OBL-024 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-039aq](F-039aq-bounded-multi-parser-grace.md) 的四篇实测中，保留多篇能减少两次重建。本轮比较反复轮换时的复用、缓存占用与切换时间，避免只用命中率推断速度。

## 最小方案

复用 alpha.420，不改代码或打包。用四篇相同结构、均需分段解析的合成文档，顺序打开后从 D 开始重复点击 A、B、C、D。对照切走暂停、单篇暂留和多篇暂留。各组用相同的窗口入口和操作序列，反序再做一次。采集控制器返回、编辑器挂载、两次帧回调的耗时，以及树和索引命中数。保留原始样本，不把帧回调当作实际绘制时间。

## 最小验收

- 自动复跑计时和缓存相关测试，独立核对夹具成本、数据行数和统计结果。
- 真实 WK 逐次核对活动标题和保存状态，每组记录完成或中断、复用计数与估算量。正常退出，核对原文件摘要。

## 继承约束检查

- F-002 使用本地合成文档，保持联网，最终离线集中人工。
- 中文与外观沿用中文面板和系统外观，检查标题、段落与状态。
- 命令与键盘使用原文件树、标签及退出命令，无新增交互。
- 安全与日志仅保留合成标识和汇总计量，不采集用户文档或路径。

## 自动检查

沿用 macOS arm64 的 0.1.0-alpha.420，构建标识 `51291qgf3z5l`。核对 [F-039aq](F-039aq-bounded-multi-parser-grace.md) 产物版本和压缩包摘要，本轮只增加文档和数值记录。用包内 Bun 在仓库根目录执行以下定向测试，13 个文件共 247 项通过，3,061 次断言，0 失败。

```sh
bun test apps/desktop/src/client/{editing-image-pool,editing-images,shared-editing-image-budget,editor-cache-snapshot,markdown-tree-inventory,markdown-cache-cost,heading-folding,documents,inactive-parser-cache,parser-retention-lab,parser-reuse-sample,tab-switch-timing,real-document-region-lab}.test.ts
```

在空目录用 Python 3 生成 a.md 至 d.md。每篇 UTF-8 编码 7,343 字节，5,183 个 UTF-16 单元。另用包内 Bun 从源码创建编辑状态，补齐语法树、发布标题结构并调用 `measureMarkdownTrees`，每篇树估算 150,544 字节，索引 13,072 字节。三篇共 490,848 字节，低于无图时多篇暂留的临时额度 524,288 字节。

```python
from pathlib import Path

for key in "abcd":
    sections = [f"# {key.upper()*5} {i}\n\n本地示例 **段落** {i}\n" for i in range(1, 181)]
    Path(key + ".md").write_bytes("\n".join(sections).encode("utf-8"))
```

## 真实 WK 窗口代验

Agent 在同一台 Mac 上按下表顺序独立启动六次，每次隔离 HOME、TMPDIR 和应用数据目录，关闭性能实验台，用 `AGENTIC_MARKDOWN_MAIN_PARSER_LAB` 指定组别。经原生选择器加入测试目录，双击依次打开 A、B、C、D。首次采样各组重挂均为 0。由 D 开始依次点击 A、B、C、D，循环三遍，每次核对当前标题和已保存状态，结束后再点「采样缓存」。第二轮仅反转组别顺序。每组完成 12 次，中断 0 次。各组均用 ⌘Q 退出，启动等待命令返回 0，四篇 SHA-256 均未变。六次启动日志均出现安装集成 `FileNotFound` 和 `sandbox_extension_issue_file_to_process` 警告，未测安装流程。

[原始读数](../../research/f039ar/alpha420.json)按启动顺序保存。每行依次是从调用激活开始到控制器返回、视图挂载、第一次和第二次动画帧回调的毫秒数，四项共用起点。下表按各列分别取中位数，末列并列两次回调。时间来自[窗口内计时器](../../apps/desktop/src/client/tab-switch-timing.ts)，不含点击前的等待。0 表示当前精度下读数为零。

| 次序和组别 | 树和索引各命中 | 后台独占估算（字节） | 激活（ms） | 挂载（ms） | 两次回调（ms） |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 baseline | 0/12 | 0 | 2 | 14 | 18.5 / 42.5 |
| 2 grace | 0/12 | 163,616 | 2 | 14 | 19 / 38.5 |
| 3 grace-multi | 12/12 | 490,848 | 0 | 14 | 20 / 41 |
| 4 grace-multi | 12/12 | 490,848 | 1 | 14 | 19 / 45 |
| 5 grace | 0/12 | 163,616 | 1.5 | 13.5 | 18.5 / 36.5 |
| 6 baseline | 0/12 | 0 | 1 | 14 | 16 / 40 |

每次首尾采样的活动文档估算均为 163,616 字节，后台数值如表。合并同一策略的 24 次原始测量，切走暂停、单篇暂留、多篇暂留的激活中位数分别为 1、2、0 ms，挂载均为 14 ms，第二次帧回调分别为 40、37、42 ms。两轮多篇暂留均命中全部目标，但未观察到挂载中位数下降。帧回调不能代表屏幕实际绘制完成，缓存估算也不能代表进程或 WebKit 堆占用。

## 结论与后续

本次四篇轮换不足以支持在普通窗口默认保留多篇后台解析。保持现有切走暂停策略，实验开关不变。下一片 F-039as 核对普通窗口中解析、结构索引与图片的实际配额边界，优先处理未受总量约束的可重建缓存。F-039 和 OBL-024 的正式统一配额、淘汰和实际回收仍开放，无新增集中验收项。
