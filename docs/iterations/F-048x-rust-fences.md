# F-048x Rust 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.474（e203ca1），alpha.475 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-16、S-16a 承接 [F-048w](F-048w-java-fences.md)。在编辑模式和独立阅读窗为标记 rust 或 rs 的顶层闭合短代码块提供按需高亮。标记忽略英文大小写，可附带说明。源码模式保留原始围栏。

## 最小方案

使用本地 @lezer/rust 1.0.2 单独分包。复用视口调度、原文区间校验和单语言失败回退。用语法库的样式配置适配固定颜色表，避免改动其他语言。F-048 无直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

对照宏、生命周期、属性、原始字符串、混合换行、残缺语句与单块上限。检查动态分包和许可。普通 WK 核对源码往返、阅读双主题、复制和折叠。用缺少 Rust 模块的副本验证相邻代码仍高亮，退出后比对样本摘要。

## 继承约束检查

- F-002 使用本地语法和自建样本，保持联网，离线留集中验收。
- 中文与外观检查中文注释、表情和两种阅读主题。
- 命令与键盘沿用模式切换、复制、查找和关闭。
- 安全与日志仅解析文本，不执行文档代码，不新增正文日志。

## 语法实验

本地缓存的语法与项目锁定的 Lezer 依赖做隔离对照。分别使用 LF、CR 及 CRLF 连接以下五行。

```rust
fn main() {
    // 中文🙂
    let n = 42;
    println!("茶");
}
```

单 CR 会让行注释覆盖余下代码，CRLF 会多包含一个 CR。接入时用 needsLF 归一解析副本。默认高亮还会给宏名、生命周期及属性子节点生成现有颜色表不接受的样式，如 tok-macroName、tok-variableName2 和 tok-meta tok-punctuation。

用 styleTags 将宏名映射到 meta、生命周期映射到 labelName，整条属性使用不继续着色子节点的 Attribute!。隔离样本中的 println!、借用生命周期、derive、原始字符串和 impl 均得到现有颜色表可识别的区间。后续需检查逻辑取反与宏调用的叹号、嵌套属性和实际后台线程结果。尚未验证应用或窗口。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)把 rust 和 rs 交给同一个 [Rust 后台线程](../../apps/desktop/src/client/rust-fence.worker.ts)。依赖固定为 @lezer/rust 1.0.2，随包保留 [MIT 声明](../../apps/desktop/src/mainview/public/assets/licenses/lezer-rust.txt)。
- 首次实验给叹号同时指定通用规则和宏路径规则，仍得到颜色表以外的 tok-macroName。[最终配置](../../apps/desktop/src/client/rust-grammar.ts)将宏叹号映射为 meta，逻辑运算符和空类型的父节点分别使用运算符和类型样式。内外属性各自整体着色。只归一送给解析器的换行，区间映回原文。
- [后台线程测试](../../apps/desktop/src/client/fence-batches.test.ts)对照配置后的 Lezer 高亮，覆盖嵌套属性、限定路径的宏名、生命周期、缺失括号与密集表达式。逐段核对三种换行和混合换行下的中文注释、跨行原始字符串和三种叹号。[模拟编辑视图](../../apps/desktop/src/client/fence-language-lab.test.ts)验证乱序交付与切换源码。[模拟阅读视口](../../apps/desktop/src/client/reader-fences.test.ts)验证两种标记共用重试，相邻 JS 正常着色。
- `bun install --ignore-scripts --frozen-lockfile`、`bun run check:lockfile`、Prettier、`bun run typecheck` 和 `bun run lint` 通过。开发机 Bun 1.3.14 执行 `bun test` 定向覆盖 52 个文件，546 项通过、11,319 次断言。
- 包内 Bun 1.4.0 定向 546 项全部通过。全量 `bun test` 覆盖 357 个文件，2,800 项通过、55 项跳过、0 项失败，53,748 次断言，用时 105.74 秒。
- 独立代码复核通过。3,000 组 Rust 语法和换行对照、2,160 组语言标记对照均无偏差。单块 2,048 个 UTF-16 码元可用，超限拒绝。模拟 Rust 模块缺失时共尝试三次（含首次加载）后停止，相邻 JS 正常交付。宏实参沿用 Lezer 的词元树处理，无法保证每一个内部叹号都有精确的语法分类。

## 构建与分包

macOS arm64 使用 Rust 1.90.0 和隔离 Cargo 目录执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包与更新记录均为 alpha.475，构建标识 `kkcim5swa6v3`。tar.zst 的 SHA-256 为 `c148b1567d96a0d9d9f3d2367f00d16211637c3a79eae9ce9d9a0479e9284c41`。保留 Browserslist、静态资源 `evil` 在构建时未解析、分块、Rust 未用字段、重复链接和 hdiutil 提示。

按两个 HTML 入口分别递归统计去重后的未压缩静态脚本。对比 alpha.474，主窗从 2,663,043 增至 2,663,249 字节，阅读窗从 541,273 增至 541,467 字节。十个高亮后台脚本均为动态分包，Rust 占 124,912 字节。核对的脚本与构建输出逐字节一致，包内许可与依赖原文一致。未测启动耗时或堆占用。

## 真实窗口代验

自建 rust.md 使用 UTF-8，每行以 CRLF 结束，只有 `// 中文🙂` 之后用单个 CR。保留末行换行，319 字节，SHA-256 为 `0bbf00f39a500e036d3af2970b582aaf2f25e8db3c16fbbf37eae3ba44de5df9`。

````markdown
# Rust 对照

  ~~~RuSt 示例
  fn main() {
      // 中文🙂
      let n = 42;
      println!("茶");
  }
  ~~~

~~~js
const ok = 17;
~~~

~~~RS
#[derive(Debug)]
struct A<'a> { s: &'a str }
fn f() {
    let x = r#"第一行
第二行"#;
    let b = !false;
}
~~~

~~~rsx
fn main() {}
~~~
````

1. 普通 WK 通过系统选择器打开样本。首块的 fn、let 和 println! 为紫色，中文注释灰色，42 为橙色。相邻 JS 正常。下滚后 RS 块中的 derive 属性整体为紫色，生命周期蓝色，原始字符串跨两行均为绿色，false 为橙色。rsx 保持单色。⌘⇧M 切源码可见原始围栏与说明，切回编辑仍显示已保存。
2. 独立阅读窗的纸页主题显示 RuSt 五行和 RS 七行。复制首块后出现“已复制”。切换墨夜，⌘F 后粘贴，五行代码去掉围栏和外层缩进，保留内部四空格，命中 1 / 1。退出查找并折叠首块，JS、RS 仍有颜色，rsx 保留单色。
3. 在独立数据目录启动仅移走 `rust-fence.worker-DFt1uFv9.js` 的同包副本。编辑区首块和独立阅读窗两处 Rust 可见代码均为单色，两窗中相邻 JS 仍高亮。副本日志有两次该资源的空响应。
4. 两次均关闭阅读窗和已保存标签，确认空主区后正常退出。启动器均返回 0，样本摘要均未改变。隔离启动保留安装记录初始化、沙盒扩展和输入法通信提示，未单独验收系统安装或输入法。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 C++ 语法和独立分包。长代码、嵌套围栏、语言控件、换行专项、自然候选、读屏和离线继续跟踪。
