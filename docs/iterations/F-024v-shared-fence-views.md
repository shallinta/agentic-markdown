# F-024v 多编辑器实验窗口共享代码高亮

> 状态：2027-01-02，alpha.449 已由 Agent 按授权代验通过，非用户亲验。基线为 alpha.448（03a4302）。

<!-- obligations: OBL-014, OBL-022 -->
<!-- deferred-obligations: none -->

## 功能说明

[F-024u](F-024u-fence-focus-retry.md) 在受控队列验证切回编辑区时补发缺失语法。本轮在真实文件移区实验窗口验证主副区同时显示围栏代码时，两篇文档共享同一批语法解析线程，切换活动文档和模式时各自的颜色仍对应原文。

## 最小方案

为移区实验单独增加开关，沿用同一个文档控制器和高亮扩展。每个语法模块允许一个等待位，仅作实验取值。用现有「采样缓存」按钮读取各模块创建、终止和发送次数。普通窗口、既有移区实验默认设置及独立阅读窗口不变。

## 最小验收

- 源码和包内 Bun 验证计数、复用与最后一个使用者释放。普通窗口回归原有高亮。
- 实验 WK 打开两篇含 JSON 和脚本的文档，把其中一篇移到副区。切换主副区、切源码再返回，核对各自的高亮和采样，关闭后验证释放。不同步推断实窗发生过队列饱和。

## 继承约束检查

- F-002 只打开自建本地夹具，保持联网，离线留集中验收。
- 中文与外观沿用已有采样输出、主题与高亮色，核对中文显示。
- 命令与键盘沿用原有按钮、模式快捷键和退出操作，无新增命令。
- 安全与日志只统计线程和请求次数，不记录正文或文件身份，不执行围栏内代码。

## 实现

- [打包窗口](../../apps/desktop/src/bun/app/window.ts)在本地打包页且同时启用性能、移区和共享高亮实验时注入开关。[移区实验](../../apps/desktop/src/components/real-document-region-lab.tsx)按窗口建立一份高亮扩展，交给文档控制器。
- [采样模块](../../apps/desktop/src/client/region-fence-sample.ts)转发原有 Worker 的消息、错误及终止操作。[采样按钮](../../apps/desktop/src/components/editor-cache-probe.tsx)读取累计值，不订阅正文。发送计数取自成功返回的 postMessage，终止计数取自 terminate 调用，不能据此断言 WK 堆已回收。
- [定向测试](../../apps/desktop/src/client/fence-language-lab.test.ts)共享一份扩展，两个编辑视图各着色两块，关闭一篇时保留两个线程，关闭末篇后两者均调用终止，旧采样值不变。独立复核另测 16 组开关、87 项测试，并以真实 Bun Worker 和模拟编辑视图验证两组扩展隔离及四个线程关闭。

## 构建与验证

- `bun run typecheck`、`bun run lint` 通过。新增采样模块、插件测试与采样控件通过 Prettier。移区组件与窗口文件原有格式和 Prettier 不一致，保留周边原格式，核对改动差异。功能文档、义务登记、链接与表结构检查通过。
- macOS arm64，Rust 1.90.0，`AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary` 成功。源配置、更新记录和解包版本均为 0.1.0-alpha.449，标识 `3dy0d9tlwjgy9`，归档 SHA-256 为 `3e64d772746fc3a2889bdcb80be8e7eec3fe43a28f1c6778a20b181c3e7a16bd`。两份语法 Worker 与 alpha.448 逐字节相同。保留 Browserslist、分块、Rust 字段未使用、重复链接和 hdiutil 弃用提示。
- 源码及包内 Bun 运行 `bun test apps/desktop/src/client/{real-document-region-lab,reader-fences,fence-batches,fence-queue,fence-language-registry,fence-spans,fence-worker-client,fence-language-lab,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx`，各 30 个文件、224 项、5,695 次断言通过。
- 使用包内 Bun 1.4.0，隔离 HOME、临时目录和应用数据，umask 022。全量 `bun test` 共 353 个文件，2,724 项通过，55 项跳过，0 失败，52,188 次断言，耗时 103.20 秒。

## 实验窗口代验

隔离数据目录启动解包应用，`AGENTIC_MARKDOWN_PERF_LAB`、`AGENTIC_MARKDOWN_REGION_DOCUMENT_LAB`、`AGENTIC_MARKDOWN_REGION_FENCE_LAB` 和 `AGENTIC_MARKDOWN_PERF_PARSER_WORK` 均设为 1。最后一项沿用已有后台解析和树复用观察。打开 [F-024r](F-024r-fence-view-concurrency.md) 的 first.md 与 second.md。各步点「采样缓存」，脚本与 JSON 的三项计数相同，下列数字依次为创建、终止、发送。

1. 空窗 0/0/0，第一篇 1/0/1，打开第二篇后 2/1/2。将第二篇移入 320 px 副区，变为 3/2/4。主区 apple、11、甲和 22，副区乙、33、banana、number 和 44 均正确分色。移区时重建过线程，两篇同时显示后每个模块只剩一个未调用终止的线程。
2. 点 first.md 标签，焦点进入第一篇，3/2/6。点副区 second.md 标题，焦点回到第二篇，3/2/8。没有编辑或滚动，两个模块每次各多发两次。该现象需要继续优化。
3. ⌘⇧M 切换活动副区到源码，焦点为第二篇源码编辑区，保持 3/2/8。再切回编辑，3/2/9，两侧各自的两块代码仍正确分色。
4. 关闭副区第二篇，第一篇活动，3/2/10。关闭第一篇后活动文档为空，3/3/10。⌘Q 返回 0。

## 普通窗口回归

同包另起隔离目录，关闭性能实验。普通窗口未出现采样控件。⌘O 打开 first.md，脚本关键字、变量、数字及 JSON 中文键值均分色，状态已保存。关闭后为文件工作区且保存禁用，⌘Q 返回 0。两轮后两篇夹具的 SHA-256 未变。两次启动均保留 Bootstrap 安装记录 FileNotFound、sandbox_extension_issue_file_to_process 与 IMKCFRunLoopWakeUpReliable 提示。

## 复核与后续

独立最终复核通过，已核对开关、版本、归档、两份 Worker、测试和实窗证据范围。F-024、OBL-014、OBL-022 仍开放。F-024w 优先核对切换活动文档时编辑权限重配与高亮失效的关系，避免相同代码重复解析。未测实窗队列饱和或堆回收，未决定正式容量与跨模块配额。保持联网，离线留集中验收。
