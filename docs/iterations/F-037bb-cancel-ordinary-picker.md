# F-037bb 取消普通文件选择后保留会话恢复入口

> 状态：2027-01-01，alpha.384 由 Agent 代验通过，独立复核通过。F-037 保持开放。

<!-- obligations: none -->
<!-- deferred-obligations: OBL-034, OBL-054 -->

## 功能说明

接续 F-037ba。重启后误点普通「打开文件」，在系统选择器中取消，仍可继续恢复。保留已选目录及已暂停的独立文件选择进度。实际打开其他文档后，旧会话不再参与本次启动的恢复。

## 最小方案

区分文档请求序号和允许启动恢复的序号。普通选择器等待时暂停恢复入口，收到当前请求的有效取消回执后才恢复资格。过期响应不能倒退序号，进行中的读取仍被普通打开打断。OBL-034 完整会话和 OBL-054 统一命令继续分片承接。

## 最小验收

自动覆盖重复取消、成功打开、错误、过期、清空和恢复竞争。普通 WK 在已选目录及部分独立文件后取消普通选择，确认进度保持且可继续恢复，另验普通打开成功时旧会话退出。

## 继承约束检查

- F-002 使用本地隔离夹具，保持网络连接，离线留最终集中确认。
- 中文与外观复用会话提示和主题，无新增控件。
- 命令与键盘沿用普通打开命令、原生选择器和 Esc。
- 安全与日志仅按当前请求的正式空结果判断取消，不接受历史路径授权，不输出用户数据。

## 实现和自动验证

- 原先只允许请求序号为零时恢复，普通选择器一旦打开，序号便递增，忙碌状态还会让会话控制器清除之前的选择。现在普通选择期间保留暂停的授权，收到同一请求的成功空结果后，更新允许恢复的序号。请求序号本身保持递增。已在读取的旧请求不能恢复交付。
- 成功打开、清空窗口、过期或无效响应、其他来源的选择不获得这项例外。重扫后原目录凭据仍失效。
- `bun test apps/desktop/src/{client/documents,bun/rpc/main-tab-independent-recovery}.test.ts` 136 项通过。`bun test apps/desktop/src/bun/session/main-tab-*.test.ts apps/desktop/src/bun/workspace/root-roster*.test.ts apps/desktop/src/client/{documents,workspace-root-roster}.test.ts apps/desktop/src/bun/rpc/main-tab-*.test.ts apps/desktop/src/client/main-tab-*.test.ts apps/desktop/src/components/pending-workspace-roots.test.tsx` 38 文件、396 项、4270 次断言通过。`bun run typecheck`、`bun run lint`、独立文件恢复测试的 Prettier 检查及 `git diff --check` 通过。
- `bun run build:canary` 构建 macOS arm64 未签名 WebKit 包，解包核对 0.1.0-alpha.384，构建标识 `39uk37i5hhdwd`，归档 SHA-256 为 `a9152f858c9ac1b736e599aadac720557f89ec7f4bf093d8728d11ab40d31a68`。隔离运行包内 Bun 全量测试，339 个文件，2518 项通过，55 项跳过，0 失败，48913 次断言。

## 真实窗口代验

两次用同一包和不同的隔离数据目录启动普通窗口。夹具为目录 workspace 下的 folder.md 和两个独立文件 second.md、standalone.md。

1. 重选 workspace 后，点普通「打开文件」再按 Esc，仍提示已选 0/2。通过恢复入口选 second.md 后按 ⌘O、Esc，进度仍为 1/2，主区仍为空。继续选 standalone.md，按原序恢复固定的 standalone.md、活动的编辑模式 folder.md 和 second.md，正文可见目录文档第 100 节。正常退出后混合记录与初始记录逐字节相同。
2. 纯独立文件组先用恢复入口选 second.md，在 1/2 时从普通「打开文件」打开 standalone.md。仅出现 standalone.md，处于编辑模式、未固定、已保存，未套用旧组状态。关闭后恢复入口没有重现，退出后记录为零标签，活动索引为空。
3. 两次退出码均为 0，三篇夹具的 SHA-256 均与初始值一致。

## 独立复核与后续

独立只读复核通过。另跑 37 个文件、397 项定向测试、4267 次断言，以及 16 个临时探针、196 次断言。覆盖连续五次取消、整组及首末篇交付期间抢占、销毁和清空后的迟到响应。旧交付不会恢复，取消后临时授权释放，原记录保留。

下一片回归主窗混合会话恢复后的全屏往返。副区布局、草稿、统一命令和最终离线仍待承接。
