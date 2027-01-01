# F-048z C 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.476（d20cd43），alpha.477 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-16 和 S-16a 承接 [F-048y](F-048y-cpp-fences.md)。编辑模式和独立阅读窗为标记 c 或 C 的顶层闭合短代码块提供常用 C 语法高亮。保留围栏上的原始标记。源码模式不变。

## 最小方案

在语言表和消息协议中区分 C 与 C++，复用按需加载的 cpp 后台模块。在 C 请求中使用独立样式配置，C++ 请求继续使用原配置。保留原文区间、批量上限和加载失败时的普通代码样式。F-048 无直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

- 同批请求混用 C 和 C++，核对同一个 class 在两种语言中的配色。检查注释、字符串、预处理、结构体、混合换行和残缺输入。排除 c#、c11、css 等相似标记串用 C 语法。
- 核对构建产物仍只需一个 C 系列动态模块。普通 WK 核对编辑与源码往返、独立阅读双主题、复制和折叠。缺包副本验证两种语言都能回退且相邻 JavaScript 高亮可用，退出后比对样本摘要。

## 继承约束检查

- F-002 保持联网，只使用本地语法和合成文档，离线留集中验收。
- 中文与外观核对中文注释、表情和两种阅读主题。
- 命令与键盘沿用模式切换、复制、查找和关闭。
- 安全与日志只解析文本，不执行代码，不新增正文日志。

## 隔离语法对照

在开发机使用已锁定的 @lezer/cpp 1.1.6、项目的 encodeFenceSpans 和 readFenceSpans。分别用 LF、CR、CRLF 和循环换行对照六份样本。头文件与 printf、结构体指定初始化、带 restrict 的循环、宏和数组指定初始化四份样本的高亮文本和样式在各换行下相同，未观察到解析错误节点。

```c
int class = 1;
int template = 2;
int new = 3;
```

直接复用 C++ 语法时，上述三个变量名都被着成关键字。另一个样本 `_Bool valid = 1;` 和 `int t = _Generic(1, int: 42, default: 0);` 中，_Generic 被标为变量名。

通过 parser.configure 和 styleTags 将 C++ 专用关键字节点映射为变量样式，重新运行六份样本和三个变量、注释与字符串对照。class、template 和 new 恢复变量样式，注释和字符串内的同名词保持各自整段样式。九份样本在四种换行下的高亮文本和样式分别一致。

该配置只修正配色。三个变量名的样本仍出现七个解析错误节点，_Generic 样本仍有六个。接入前需评估这些限制对常见 C 代码配色的影响，尤其是 C 专用关键字和后续表达式。上述实验没有改动正式语言表，也没有验证真实窗口。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)只认 c 或 C 和其后以空格或制表符分开的说明。[消息协议](../../apps/desktop/src/client/fence-protocol.ts)保留独立的 c 标识，同一批的 c 和 cpp 按模块合并，再由[后台线程](../../apps/desktop/src/client/cpp-fence.worker.ts)逐块选择配置。未增加运行依赖。
- [C 语法配置](../../apps/desktop/src/client/cpp-grammar.ts)首次请求时单独配置 Lezer，避免修改 C++ 样式。只对语法树给出的变量名、定义或类型区间补充识别 _Generic、_Alignof、_Alignas、_Bool 等，不替换字符串和注释。[编码器](../../apps/desktop/src/client/fence-spans.ts)按原有颜色表校验，仍用原文坐标交付。
- 追加十份样本的四种换行对照，逐份的着色文本、样式一致。_Generic 为关键字，后续数字、注释与 return 均可识别。Lezer 仍可产生错误节点，只提供常用语法着色，未承诺完整 C 语法分析或宏展开。
- [真实后台线程测试](../../apps/desktop/src/client/fence-batches.test.ts)同批覆盖 C 与 C++ 关键字、预处理、混合换行、结构体及残缺输入。[模拟编辑视图](../../apps/desktop/src/client/fence-language-lab.test.ts)核对乱序返回及源码切换。[模拟阅读视口](../../apps/desktop/src/client/reader-fences.test.ts)核对 C 与 C++ 共用重试且 JavaScript 独立着色。
- `bun install --ignore-scripts --frozen-lockfile`、`bun run check:lockfile`、Prettier、`bun run typecheck` 和 `bun run lint` 通过。开发机 Bun 1.3.14 定向覆盖 52 个文件，553 项通过、11,438 次断言。
- 包内 Bun 1.4.0 运行同组定向测试，553 项通过。全量 `bun test` 覆盖 357 个文件，2,807 项通过、55 项跳过、0 项失败，53,868 次断言，用时 104.18 秒。
- 独立代码复核通过。真实 Worker 连续五批混排未串用配色，4,860 组语言标记和 3,000 组语法与换行对照未发现差异。模拟模块加载失败时 C 与 C++ 合计尝试三次，JavaScript 正常交付。
- 已知限制：`_Atomic(int) count = 0;` 的 int 被分为变量、count 被分为类型。`_Atomic int count = 0;` 分类正常。复杂声明配色仍需跟踪，原文未变。

## 构建与分包

macOS arm64 使用 Rust 1.90.0 和隔离 Cargo 目录执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包与更新记录均为 alpha.477，构建标识 `1f4ddcio68lru`。tar.zst 的 SHA-256 为 `0e3ed157a330d5550c43c2d0f8f3efaaeb294b04e5aae802ab46952a39c18a19`。保留 Browserslist、静态资源 `evil` 在构建时未解析、分块、Rust 未用字段、重复链接和 hdiutil 提示。

从两个 HTML 入口分别递归统计去重后的未压缩静态脚本。对比 alpha.476，主窗从 2,663,449 增至 2,663,489 字节，阅读窗从 541,657 增至 541,697 字节。高亮后台脚本仍为 11 个动态分包。C 与 C++ 共用的脚本从 157,907 增至 158,743 字节。核对的脚本与构建输出逐字节一致，包内许可与依赖原文一致。未测启动耗时或堆占用。

## 真实窗口代验

自建 c.md 为 UTF-8，无 BOM。中文注释后用单 CR，其他换行用 CRLF，末行带换行。378 字节，SHA-256 为 `cdad88638a626ce600bd1440d82c981c0cd9eda7a9091e8eae6001722145acc7`。

````markdown
# C 对照

  ~~~C 示例
  #include <stdio.h>
  int main(void) {
      // 中文🙂
      int class = 42;
      printf("%d", class);
      return 0;
  }
  ~~~

~~~js
const ok = 17;
~~~

~~~cpp
template<class T> class Box { public: T n; };
~~~

~~~c
typedef struct { int n; } Box;
int x = _Generic(1, int: 42, default: 0);
~~~

~~~c11
int n = 1;
~~~
````

1. 普通 WK 通过系统选择器打开。首块 #include 紫色，头文件绿色，中文注释灰色，两处 class 都是黑色，42 橙色。下滚后 cpp 块的 class 和 public 紫色，c 块的 _Generic 紫色，c11 单色。⌘⇧M 切换到源码可见原始标记与说明，切回编辑时仍为已保存。
2. 独立阅读窗的纸页主题中，C 变量与 C++ 关键字颜色不同。点击首块复制出现“已复制”。切换墨夜，⌘F 后粘贴的七行代码已去掉围栏和外层缩进，保留内部四空格，查找命中 1 / 1。退出查找并折叠首块，JS、cpp、c 保留各自高亮，c11 单色。
3. 用独立数据目录启动仅移走 `cpp-fence.worker-aaeLWh3N.js` 的副本。编辑和独立阅读窗中 C 与 C++ 都回退到单色，相邻 JavaScript 仍有高亮。副本日志有两次对应资源的空响应。桌面工具不支持按像素滚动，改用按页滚动完成核对。
4. 两个测试实例均关闭阅读窗和已保存标签，确认空主区后正常退出。启动器返回 0，样本摘要未变。隔离启动仍有安装记录初始化、沙盒扩展和输入法通信提示，未单独验收系统安装或输入法。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 XML 语法和独立分包。长代码、嵌套围栏、语言控件、换行专项、自然候选、读屏和离线继续跟踪。
