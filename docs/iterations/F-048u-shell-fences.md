# F-048u Shell 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.470（3db5526），alpha.472 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-048t](F-048t-yaml-fences.md) 及 S-16、S-16a。编辑模式与独立阅读窗为顶层闭合短围栏提供 Shell 基础高亮。标记为 shell、sh 或 bash，大小写不敏感，可附说明。只读语法结构，不运行命令，也不承诺校验 Shell 方言。

## 最小方案

隔离试用 @fig/lezer-bash 1.2.5 的 MIT 许可语法，可复用锁文件中的 Lezer 依赖。独立分包，在视口附近按需加载。默认命令名缺少可见颜色，按语法节点补上名称配色。试解析单独 CR 换行时第二行的命令丢失着色，解析副本将单独 CR 等长映射为 LF。沿用现有区间检查、额度、失败回退及源码模式。F-048 没有直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

对照解析区间、别名、三种换行、中文、表情及残缺输入。核对模块与许可文件。普通 WK 验证编辑与源码往返、独立阅读、复制和折叠，缺包副本验证仅该语言回退。退出后复核夹具字节。

## 继承约束检查

- F-002 使用本地语法和自建文档，保持联网，离线留集中验收。
- 中文与外观核对注释、中文字符串、表情、纸页与墨夜主题。
- 命令与键盘沿用双模式切换、复制、查找与关闭。
- 安全与日志不执行代码，不下载远程语法，不增加正文日志。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)精确识别标签，三个名称只加载一个[本地 Worker](../../apps/desktop/src/client/shell-fence.worker.ts)。锁定 @fig/lezer-bash 1.2.5 和已有的 @lezer/lr 1.4.10。依赖包未在 exports 中提供声明入口，故按其声明补充[类型](../../apps/desktop/src/client/lezer-bash.d.ts)。[MIT 许可](../../apps/desktop/src/mainview/public/assets/licenses/fig-lezer-bash.txt)随包保留。
- [语法配置](../../apps/desktop/src/client/shell-grammar.ts)给命令位置的字面量、变量和函数名使用现有名称色。普通参数不按命令高亮。仅按语法树标记，不做变量展开、求值或命令执行。
- alpha.471（`20731b2if7rlv`）首包构建完成，定向 533 项通过。独立复核用 7 组控制流对照三种换行，发现 5 组 CRLF 与 LF 的关键字不同。主线复现 `then` 与 `else` 被当作命令名，首包未进入窗口验收。
- alpha.472 的[区间编码](../../apps/desktop/src/client/fence-spans.ts)只对 Shell 将解析副本归一为 LF。按有序区间线性扫描，将跨行字符串等位置还原到原文，避免替换为空格改变续行和注释边界。其他语言仍按原文解析。单块上限 2,048 个 UTF-16 码元，同批最多 4 块、合计 4,096 个码元。
- [真实 Worker 测试](../../apps/desktop/src/client/fence-batches.test.ts)覆盖四种换行组合、关键词与原文切片核对、残缺字符串及深层嵌套。[模拟编辑视图](../../apps/desktop/src/client/fence-language-lab.test.ts)核对乱序回复与源码模式清除，[模拟阅读视口](../../apps/desktop/src/client/reader-fences.test.ts)核对别名合批重试和旁边 JS 保留。独立复核再验 7 组控制流差异归零，3,000 组原文位置对照无偏差，另验真实 Worker 的续行、注释与上限。
- 冻结安装、`bun run check:lockfile`、Prettier、`bun run lint`、`bun run typecheck` 通过。开发机 Bun 1.3.14 定向运行 52 个文件，534 项通过、11,137 次断言。
- macOS arm64 使用 Rust 1.90.0 和隔离 Cargo 目录执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。alpha.472 包和更新记录均为 `2ocq14p9hw7k1`，tar.zst 的 SHA-256 为 `b19b52bde14569ab42f03f10065db144afc3640bc975dbd5fe19682f42b9974a`。保留 Browserslist、静态资源、分块、Rust 未用字段、重复链接和 hdiutil 提示。包内 Bun 1.4.0 定向运行相同 52 个文件，534 项通过、11,137 次断言。包内 `bun test` 全量 357 个文件，2,788 项通过、55 项跳过、0 失败，53,566 次断言，106.61 秒。
- 两个入口分别递归去重静态脚本，比较 alpha.470 与 alpha.472 的未压缩字节。主窗 2,662,425 增至 2,662,645，阅读窗 540,689 增至 540,895。两者都按需加载独立的 67,611 字节 Shell 模块。核对的脚本与构建输出一致，包内 MIT 声明与依赖原文件字节一致。未测启动耗时或堆占用。

## 真实窗口代验

以下夹具以 UTF-8、CRLF 保存为 `shell.md`，末尾有一次换行。共 279 字节，SHA-256 为 `8d32c58f32fec5098470a3961b7aeae1b762787cc18084922d852ef194837ca9`。

````markdown
# Shell 对照

  ~~~Sh 示例
  # 注释
  name="茶🙂"
  echo $name
  ~~~

~~~js
const ok = 42;
~~~

~~~BaSH
if true; then
  echo "你好"
else
  echo no
fi
~~~

~~~shell
git status --short | grep 'md'
~~~

~~~shell-session
echo "保持原文"
~~~
````

1. 普通 WK 系统选择器打开文档。首块的注释为灰色，命令和变量为蓝色，字符串为绿色。相邻 JS 正常。向下滚动，if、then、else、fi 和管道符为紫色，git 和 grep 为蓝色，普通参数保持正文颜色。shell-session 保留单色原文。用 ⌘⇧M 切到源码可见原始围栏与说明，切回编辑后仍显示已保存。
2. 独立阅读窗在纸页主题下显示首块三行、BaSH 五行，then 和 else 都与 if 同色。复制首块后显示“已复制”。切到墨夜，⌘F 后粘贴，三行正文无围栏、已去掉围栏缩进，命中 1 / 1。关闭查找并折叠首块后滚动，下方 JS、BaSH 和 shell 仍正常着色，shell-session 保持单色。
3. 使用独立数据目录启动同包副本，仅移走 `shell-fence.worker-CF1HyKkv.js`。编辑区可见的 Sh 和 BaSH 回到单色，独立阅读窗三种 Shell 标记均显示原文，两窗相邻 JS 仍有颜色。副本日志出现两次对应资源的空响应。
4. 两次都关闭阅读窗、关闭已保存标签，确认空主区后正常退出。启动器返回 0，样本摘要未变。隔离启动保留安装记录初始化、沙盒扩展与输入法通信提示，系统安装与输入法未单独验收。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 Go 代码围栏的本地语法和独立分包。长代码、嵌套围栏、语言控件、换行专项、自然候选、读屏及离线继续跟踪。
