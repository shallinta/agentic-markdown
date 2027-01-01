# F-024m 滚动时只解析新出现和未完成的代码块

> 状态：2027-01-01，alpha.442 已由 Agent 按授权代验通过，非用户亲验。F-024、F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024l](F-024l-fence-worker-reuse.md)。在编辑模式滚动，从甲、乙两块滚到乙、丙时，已完成的乙保留颜色，只解析丙。滚动后只剩乙时不再发解析请求。失败、未完成的块仍可解析。

## 最小方案

仅在同一编辑视图纯滚动时，按范围和语言沿用上一批已完成的着色。先照常核对完整批次的数量与长度，再选择需要发给 Worker 的代码。只保留当前合格范围的完成标记和现有装饰，不存正文或额外区间数组。编辑、折叠、重配、切换模式或销毁时清空。OBL-014 核对过期结果与局部失败，OBL-022 核对请求次数与退出释放。批次变化时仍取消在途工作，跨模块调度与总体配额留后续。

## 最小验收

- 受控滚动核对同语言、混合语言、预算变化、组合输入、失败重试与同长度编辑。用真实 Worker 核对请求次数及退出。
- 普通 WK 从文首向下滚动再返回，核对可见代码的颜色和原文。实窗只验呈现，解析次数以受控测试为准。

## 继承约束检查

- F-002 使用本地合成文件，保持联网，离线留最终集中验收。
- 中文与外观核对中文字符串和现有高亮样式。
- 命令与键盘沿用现有文档导航和模式切换，无新命令。
- 安全与日志继续使用本地语法包，无持久缓存，不记录用户正文。

## 实现与自动验证

- [编辑视图](../../apps/desktop/src/client/fence-language-lab.ts)只在实际应用着色后标记已完成。合法空结果及按密度跳过的行也算完成。单块返回 `null` 或组合输入期间尚未应用的结果不算完成。[调度器](../../apps/desktop/src/client/fence-batches.ts)先核对整批，再按模块发送缺失项。返回结果放回原序号，[已有装饰](../../apps/desktop/src/client/fence-colors.ts)只在当前批次内沿用。阅读窗仍按原方式提交整批。
- [定向测试](../../apps/desktop/src/client/fence-language-lab.test.ts)覆盖 11、22 滚至 22、33、44 的变化。受控请求先发 11 和 22，随后只发 33 和 44，反序返回时 22 保持。退回只见 22 不发请求，重见 11 只请求 11。将 22 等长改成 55 后再次请求两块。两个 2,048 单位的空白及密集块占满原有预算，第三块仍被排除。视口移走首块后才请求第三块。
- 真实 Bun Worker 配合受控视口，混合批次完成后移出脚本块，只剩 JSON 时，累计请求由 alpha.441 的 3 次降到 2 次，未新增计时任务。离开后两组均终止，再挂载和关闭后累计创建、发出请求和终止各 4 次。以上统计调用次数，未测 WK 线程、堆内存或帧耗时。
- 首次定向测试仅得到空白块，夹具未等待长文语法树就绪。补齐测试前置后通过。首次类型检查发现测试使用当前目标库缺少的 Array.at，改用下标。四个客户端文件 Prettier、`bun run typecheck`、`bun run lint` 均通过。
- 独立代码复核用 alpha.441 包内 Bun 验当前源码，6 文件 59 项、1,269 次断言通过。另验 4,608 组重叠范围和失败重试、3,072 组延迟返回与组合输入、25 组失效，以及双视图真实 Worker 的 16 批 64 块。

## 构建与包内验证

- macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源码、更新记录和解包版本同为 0.1.0-alpha.442，构建标识 `3uf5zy61n03ii`。zstd 包 SHA-256 为 `f7f7f7fb86a49ac9065cca77de322c91e71560b62ca270d22cca34c2d5cf1ffd`。两种 Worker 分块与上一包逐字节相同。构建保留 Browserslist、CSS 资源、较大分块、Rust 未使用字段、重复链接与 hdiutil 弃用警告。
- 源码及新包 Bun 分别执行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，均为 28 文件 164 项通过、5,114 次断言。新包 Bun 在独立 HOME、应用数据和临时目录下用 umask 022 执行全量 `bun test`，352 文件 2,682 项通过、55 项跳过、0 失败，51,737 次断言，用时 103.72 秒。

## 普通 WK 代验

- 从独立配置的普通窗口经系统选择器打开 1,581 字节的合成文档 `fixture24m/overlap.md`，含九组 JSON 和 TypeScript。第 1 组的键名蓝色、「第1组」绿色、11 橙红色，const 紫色、number 蓝色。
- 两次 Page Down 后辅助功能读到第 2 组，再三次后读到第 3 至 5 组。Page Up 回看第 4 组，截图核对两处 44 及各语言颜色。⌘↓ 到末尾，⇧⌘M 进源码，读到第 8、9 组的完整波浪线围栏、语言和 88、99。切回编辑后 ⌘↑，首组配色与初始一致。
- 检查点备份为源码模式，当前为编辑模式。文件保持已保存，⌘Q 正常退出，启动命令返回 0，文件 SHA-256 与打开前一致。启动日志保留安装记录 FileNotFound 与 sandbox_extension_issue_file_to_process 警告。未实测鼠标滚轮及自然输入法。离线仍留最终集中验收。

## 后续

本片范围内独立最终复核通过，已核对版本、构建摘要、两种 Worker、测试、夹具、双模式检查点和主线实窗记录。下一片 F-024n 核对独立阅读窗的重叠代码块复用，包括查找、折叠和文档失效。OBL-014、OBL-022 保持开放。
