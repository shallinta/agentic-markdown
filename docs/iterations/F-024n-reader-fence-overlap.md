# F-024n 独立阅读窗复用仍可见的代码高亮

> 状态：2027-01-01，alpha.443 已由 Agent 按授权代验通过，非用户亲验。F-024、F-048 保持开放。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

接续 [F-024m](F-024m-overlapping-fence-highlights.md)。独立阅读窗口滚动和折叠时，继续显示的代码块沿用已经完成的高亮。滚入、重新展开或未完成的块按需解析。查找命中仍盖在代码颜色上。

## 最小方案

只复用当前快照、当前批次内通过归属和正文核对的代码块。按文档顺序合并颜色范围，隐藏、超限和失效的块立即移出。OBL-014 验证失效、迟到与失败隔离。OBL-022 核对整批预算、请求和已有范围复用，不新增跨文档缓存。跨批次在途调度和总体配额仍开放。

## 最小验收

- 受控可见范围核对滚动、折叠、重新展开、查找优先级、失效与晚到结果，观察组内与跨模块的解析请求和范围创建。
- 普通 WK 从主窗口打开独立阅读窗，核对滚动后代码配色、折叠和查找展开，再关闭退出。实窗与请求计数分开记录。

## 继承约束检查

- F-002 仅使用本地合成文件，保持联网，离线留最终集中验收。
- 中文与外观核对中文、阅读主题和代码颜色。
- 命令与键盘沿用阅读查找、翻页和关闭，无新命令。
- 安全与日志沿用固定本地语法模块和快照检查，不执行代码或记录正文。

## 实现和自动验证

- [阅读窗口](../../apps/desktop/src/client/reader-fences.ts)按规范块及已登记文本节点核对归属，在当前批次内复用已有的 DOM Range（文字范围），按文档顺序重组 CSS 高亮。保留查找的较高优先级。窗口关闭、结果不再有效或范围移出时清除对应引用。没有增加跨窗口缓存。
- [按模块调度](../../apps/desktop/src/client/fence-batches.ts)沿用完整批次的四块、单块 2,048 和总计 4,096 个 UTF-16 单位的上限。合格的空结果和按密度跳过的行仍计入预算。若有未着色的块，下一次可见性或折叠通知可触发重试，仍在加载和解析的同批工作不会因此被中断。
- [受控测试](../../apps/desktop/src/client/reader-fences.test.ts)模拟可见范围、DOM 和 Worker 回执，使用真实语法解析器。11、22 滚到 22、33、44 时只发 44 和 33 两个新块，保留 22 的原范围。分组返回后累计创建四个范围，折叠 33 未新增请求，展开只解析 33，累计创建五个范围。另验同模块方言、失效快照、节点撤销、正文变化、迟到响应和查找范围保留。
- 初测两处误将带方法的范围对象与纯值对象比较，改为比较对应文本，并单独核对保留范围的对象身份。独立评审另用合成异常发现创建范围失败时同一批次不会重试，已加入缺失检查和定向回归。异常没有在普通窗口中复现。
- 三个客户端文件的 Prettier、`bun run typecheck` 和 `bun run lint` 通过。独立复验 60 项、1,030 次断言，另验 4,096 组可见集合变化、3,072 组异步交错及 6 组混合语法异常。正常块保留，仍在处理的请求没有因同批重试而中断。

## 构建与包内验证

- macOS arm64、Rust 1.90，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。桌面包版本、更新记录、解包版本均为 0.1.0-alpha.443，构建标识 `1df3n9vcjyoj6`。zstd 包 SHA-256 为 `9b6aef3c5188c98b4d737311e7f4abedb1c72b4134f53a8d7172ea0278afb97b`。两份 Worker 分块与 alpha.442 逐字节一致。保留 Browserslist、CSS 资源、较大分块、Rust 未使用字段、重复链接与 hdiutil 弃用等构建警告。
- 源码和新包 Bun 分别执行 `bun test apps/desktop/src/client/{reader-fences,fence-batches,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，均为 28 文件 168 项通过、5,161 次断言。包内 Bun 使用独立 HOME、应用数据及临时目录，umask 022，全量 `bun test` 共 352 文件，2,686 项通过、55 项跳过、0 失败，51,784 次断言，104.37 秒。

## 普通 WK 代验

- 隔离配置下经系统选择器打开 1,581 字节的合成文档 `fixture24n/read.md`，从主窗口选择「在阅读窗口打开已保存版本」。纸页主题第一组 JSON 键名蓝色、中文字符串绿色、数字 11 橙红色。TypeScript 的 const 紫色，page 和 number 蓝色。Page Down 后第二组两处 22 的颜色正确。
- 切换墨夜，折叠第二组 JSON，旁边 TypeScript 仍着色。⌘F 查找 `"编号":22`，折叠期间显示 1 / 1，点击「下一个匹配」后自动展开。命中显示浅字棕底，周边中文、相邻 TypeScript 和下一组 JSON 均有语法色。关闭查找后编号键和 22 分别恢复蓝色、橙色。
- ⌘W 返回已保存的主窗，⌘Q 正常退出，启动命令返回 0。文件 SHA-256 与打开前一致。日志保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 与 IMKCFRunLoopWakeUpReliable 提示。实窗核对显示，未在 WK 统计解析次数、内存或帧耗时。离线仍留最终集中验收。

## 后续

本片范围内独立最终复核通过，已核对版本、构建摘要、两份 Worker、测试、夹具及主线实窗记录。下一片 F-024o 按[能力登记第 288 条](../product-capability-register.md)核对两窗的语法解析故障隔离。本轮验证单次失败后的恢复，未覆盖同一任务持续失败时的自动重试限制。OBL-014、OBL-022 仍开放。
