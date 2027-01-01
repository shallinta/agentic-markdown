# F-048w Java 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.473（c280044），alpha.474 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-16、S-16a 承接 [F-048v](F-048v-go-fences.md)。在编辑模式和独立阅读窗为顶层闭合短代码块增加 Java 高亮。标记 java 忽略英文大小写，允许附带说明，不能误认 javascript。源码模式保留原始围栏。

## 最小方案

使用本地 @lezer/java 1.1.3，单独分包。沿用按视口加载、后台区间校验和单语言失败回退。F-048 无直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

核对三种换行下的语法区间、残缺输入和单块上限。确认两窗不静态引入语法，检查许可。用普通 WK 核对源码往返、双主题、复制和折叠。在缺失 Java 模块的副本中验证相邻 JavaScript 仍着色。退出后核对样本摘要。

## 继承约束检查

- F-002 使用自建样本，保持联网，离线留集中验收。
- 中文与外观检查中文类名、表情和阅读主题。
- 命令与键盘沿用模式切换、复制、查找和关闭。
- 安全与日志只解析文本，不执行文档代码，不新增正文日志。

## 语法实验

从本地缓存取语法，使用项目锁定的 @lezer/common 1.5.3、@lezer/lr 1.4.10、@lezer/highlight 1.2.3。用三种换行分别连接以下五行，观察 highlightTree 返回的注释和字段区间。

```java
class 茶 {
 // 中文🙂
 int n = 42;
 String s = "茶";
}
```

LF 下两个字段均正常。单 CR 下，解析器把字段和右花括号都归入行注释。CRLF 下，注释范围多含一个 CR。接入时采用 needsLF，仅归一解析副本，按原文坐标返回高亮。此处只验证语法库，未验证应用或窗口。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)按完整标记区分 Java 和 JavaScript。[Java 后台线程](../../apps/desktop/src/client/java-fence.worker.ts)通过[语法配置](../../apps/desktop/src/client/java-grammar.ts)复用换行映射。随包附带 [MIT 声明](../../apps/desktop/src/mainview/public/assets/licenses/lezer-java.txt)。
- [真实后台线程测试](../../apps/desktop/src/client/fence-batches.test.ts)对照 Lezer 高亮，覆盖泛型、注解、残缺声明和密集表达式。逐段核对不同换行下的行注释、跨行文本块及后续字段。[模拟编辑视图](../../apps/desktop/src/client/fence-language-lab.test.ts)验证乱序交付及源码切换。[模拟阅读视口](../../apps/desktop/src/client/reader-fences.test.ts)验证 Java 重试时 JavaScript 独立着色。
- 独立代码复核通过。2,565 组语言识别及 3,000 组区间对照均无差异。两窗逻辑均接受 2,048 个 UTF-16 码元，拒绝 2,049 个。模拟缺少 Java 模块时，JavaScript 没有重复提交。
- `bun install --ignore-scripts --frozen-lockfile`、`bun run check:lockfile`、Prettier、`bun run typecheck` 和 `bun run lint` 通过。开发机 Bun 1.3.14 执行 `bun test` 定向覆盖 52 个文件，542 项通过、11,255 次断言。
- 用包内 Bun 1.4.0 重跑上述 542 项全部通过。全量 `bun test` 覆盖 357 个文件，2,796 项通过、55 项跳过、0 项失败，53,685 次断言，用时 104.26 秒。

## 构建与分包

macOS arm64 使用 Rust 1.90.0 和隔离 Cargo 目录，执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包与更新记录均为 alpha.474，构建标识 `30l0w2l3neht3`。tar.zst 的 SHA-256 为 `553b689b7e41bbf18a124b13143a5c3cfab45bf1fa351caf6f6c6893aec67c35`。保留 Browserslist、静态资源 `evil` 在构建时未解析、分块、Rust 未用字段、重复链接及 hdiutil 提示。

按两个 HTML 入口分别递归统计去重后的未压缩静态脚本。对比 alpha.473，主窗从 2,662,841 增至 2,663,043 字节，阅读窗从 541,083 增至 541,273 字节。九个高亮后台脚本均为独立动态分包，Java 占 94,079 字节。核对的脚本与构建输出逐字节一致，包内许可与依赖原文一致。未测启动耗时或堆占用。

## 真实窗口代验

自建 java.md 使用 UTF-8，每行以 CRLF 结束，只有 `// 中文🙂` 之后用单个 CR。保留末行换行，300 字节，SHA-256 为 `a59bde632715eb67f3f0d5d01ea219149ea51aeba91a08399da20a7f157856ea`。

````markdown
# Java 对照

  ~~~JaVa 示例
  class 茶 {
    // 中文🙂
    int n = 42;
    String s = "茶";
  }
  ~~~

~~~JavaScript
const ok = 17;
~~~

~~~java
class A {
  String text = """
    第一行
    第二行
    """;
  boolean b = true;
}
~~~

~~~java17
class B {}
~~~
````

1. 通过普通 WK 系统选择器打开。首块 class 为紫色，中文类名为蓝色，注释为灰色。下一行 int 与 n 为蓝色，42 为橙色。相邻 JavaScript 的 const 和 17 正确着色。下滚后 Java 文本块跨行保持绿色，后面 true 为橙色，java17 中的 class B 保持单色。⌘⇧M 切源码后可见原始围栏和说明，切回编辑仍为已保存。
2. 独立阅读窗纸页主题显示首块五行、JavaScript 一行、下一块七行。复制首块后显示“已复制”。切到墨夜，⌘F 后粘贴，五行代码去掉了围栏及其外层缩进，保留内部两空格，命中 1 / 1。关闭查找并折叠首块，JavaScript 和 Java 跨行字符串仍着色，java17 保持单色。
3. 在独立数据目录启动仅移走 `java-fence.worker-ateLtKPi.js` 的副本。编辑区首块和阅读窗两处 Java 可见代码均为单色，两窗相邻 JavaScript 仍高亮。副本日志有两次该资源的空响应。
4. 两次都关闭阅读窗和已保存标签，确认空主区后正常退出。启动器均返回 0，样本摘要均未改变。隔离启动保留安装记录初始化、沙盒扩展和输入法通信提示，未单独验收系统安装或输入法。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 Rust 语法和独立分包。长代码、嵌套围栏、语言控件、换行专项、自然候选、读屏和离线继续跟踪。
