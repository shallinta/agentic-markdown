# F-048m 代码块行号全局偏好

> 状态：2027-01-02，alpha.461 已由 Agent 按授权代验通过，非用户亲验。基线 alpha.460（6e4a474）。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [编辑实验](F-048k-editing-fence-line-numbers.md) 和 [独立阅读实验](F-048l-reader-fence-line-numbers.md)。按 S-18a 在通用设置中提供默认关闭的代码块行号。保存后更新编辑模式和已打开的独立阅读窗，后续文档和重启继承。源码模式的文档行号保持独立。仅支持现有顶层围栏。

## 最小方案

复用布尔偏好保存、读取与确认机制，单独存储。编辑器按现有视口测量、组合输入和活动会话保护，仅更新展示配置。阅读窗通过受控快照窗口单向接收布尔值，按需挂载或释放编号层。移除旧实验开关，不重新解析或改写正文。

## 最小验收

普通启动打开代码样本，核对默认关闭。在设置中开启，核对编辑与独立阅读窗、源码模式、已有撤销历史。重启检查持久化，关闭偏好时复验已开的阅读窗。测试异常记录和迟到通知。

## 继承约束检查

- F-002 使用本地合成文件，保持联网，离线留集中验收。
- 中文与外观检查中文设置名称、浅深阅读主题。
- 命令与键盘沿用通用设置和原生复选框，可用空格切换。
- 安全与日志仅保存布尔偏好，阅读窗无双向接口，沿用原有导航限制和内容审计。

## 实现与自动验证

- [偏好存储](../../apps/desktop/src/bun/fence-number-settings.ts)使用应用数据区 `settings/fence-line-numbers.json`。首次读取不写文件，缺省关闭，写入使用现有设置队列、备份和原子替换。拒绝额外字段、错误类型、重复键、未来版本和超长记录。保存失败保留上次确认值，设置页提供重新读取。
- [编辑器接入](../../apps/desktop/src/client/documents.ts)在创建或恢复文档时应用显示配置。活动标签复用视口测量，后台标签留到重新挂载。组合期间推迟，切回编辑时采纳最新值。用 CodeMirror Compartment（可独立更新的配置区）切换，不进入历史。测试核对语法树、正文、选区和版本未改变。
- [阅读窗投递](../../apps/desktop/src/bun/app/reader-lab.ts)仅针对当前受控快照窗口。独立复核发现分两次投递时可能在窗口关闭或跳转后继续发正文。改成一次提交，启用时在快照脚本末尾附加布尔事件，窗口显示前检查状态。后续改动只发开关，不重传正文。阅读窗在解析前即可接收，安全检查通过后才挂载。跳转或关闭即停止投递。
- 初次类型检查发现测试导入未使用，补测后又发现测试期望值可能为空。Lint（静态检查）提示可选链及异步断言类型。修正后 `bun run typecheck`、`bun run lint`、`bunx --no-install prettier --check apps/desktop/src/{bun/fence-number-settings{,.test},client/source-wrapping-store,hooks/use-source-wrapping}.ts apps/desktop/src/components/settings/general-page.tsx` 均通过。本机 Bun 1.3.14 定向 432 项、9,350 次断言通过。

```zsh
# 在仓库根目录执行，下方全量测试使用同一包内的 Bun。
tests=(apps/desktop/src/client/{history-documents,source-wrapping-store,documents,editor-code-folding,fence-line-numbers,live-formatting*,long-line-protection*,editor-mode*,fence-language-lab,raw-buffer,code-fence-presentation,heading-structure,reader-fence*,reading-*}.test.ts apps/desktop/src/security/{reading-*,commonmark-content}.test.tsx apps/desktop/src/components/reading-code-fold.test.tsx apps/desktop/src/bun/{app/reader-lab,source-wrapping,fence-number-settings,rpc/index}.test.ts)
bun test "${tests[@]}"
```

## 构建与窗口验收

- 在仓库根目录用 macOS arm64、Rust 1.90.0 执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。alpha.461 的更新记录和包内标识均为 `2ed7c86p0hnlu`，归档 SHA-256 为 `10ada880a29394d745079e3be94738488658ee181b647c6841e77eff2ce77291`。保留 Browserslist、静态资源、分块、Rust 未使用字段、重复链接及 hdiutil 提示。包内 Bun 1.4.0 定向 432 通过，独立临时目录全量 `bun test` 2,761 通过、55 跳过、零失败。复核修正后独立定向 46 项、585 次断言通过。
- 两轮普通 WK（系统 WebKit）使用同一隔离应用数据目录，重选 [F-048l 样本](F-048l-reader-fence-line-numbers.md) `rows.md`。首次按 ⌘, 打开通用设置，代码块行号关闭、源码自动换行开启。独立阅读窗纸页无编号。切墨夜后回主窗口，在 apple 行尾粘贴 ` // 461`，鼠标勾选行号。主窗显示 1、4 和第二块的 1，草稿仍在。原阅读窗保留墨夜及修改前快照，空行编号 2，长注释的三行只标 3，下一块从 1 重起，引用内不编号。
- 关闭阅读窗，编辑区 ⌘Z 一次移除临时文字，恢复已保存，行号仍在。⌘⇧M 切源码后正文仅显示源码，切回恢复编号。退出后核对设置文件为 true。重启主区和新开纸页阅读窗均有行号。切源码后再开设置，当前系统 Tab 跳过两个复选框，使用 ⌥⇧Tab 反向聚焦代码块行号，空格关闭，源码自动换行仍为开启。已开的纸页阅读窗行号消失，回编辑模式同样无编号。
- 两次正常退出。核对偏好为 false、备份为 true，三份样本摘要均未改变。保留安装记录 FileNotFound、sandbox_extension_issue 和输入法端口提示。未切断网络。后台标签、组合输入保护和无效存储由自动测试覆盖，读屏、自然候选及最终离线留集中验收。

## 结论与后续

独立最终复核通过。仅覆盖顶层代码围栏的全局行号。下一片 F-048n 核对阅读窗移除缩进后遇到混合换行时的行号映射。嵌套围栏、其他语言、换行专项与父项仍开放。
