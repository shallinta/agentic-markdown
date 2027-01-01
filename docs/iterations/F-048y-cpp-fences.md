# F-048y C++ 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.475（50b1e26），alpha.476 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-16、S-16a 承接 [F-048x](F-048x-rust-fences.md)。编辑模式和独立阅读窗为标记 cpp 或 c++ 的顶层闭合短代码块提供按需高亮。标记忽略英文大小写，可附带说明。源码模式保留原始围栏。

## 最小方案

使用本地 @lezer/cpp 1.1.6 单独分包。复用视口调度、原文区间校验和单语言失败回退。F-048 无直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

核对两种标记、预处理指令、模板、原始字符串、混合换行、残缺输入和单块上限。检查动态分包和许可。普通 WK 核对源码往返、阅读双主题、复制和折叠。缺少 C++ 模块的副本验证相邻代码仍高亮。退出后比对样本摘要。

## 继承约束检查

- F-002 使用本地语法和合成样本，保持联网，离线留集中验收。
- 中文与外观核对中文注释、表情和两种阅读主题。
- 命令与键盘沿用模式切换、复制、查找和关闭。
- 安全与日志只解析文本，不编译执行，不新增正文日志。

## 语法实验

本地缓存的 @lezer/cpp 和项目锁定的 Lezer 依赖做隔离对照。分别使用 LF、CR 和 CRLF 连接以下六行。

```cpp
#include <iostream>
int main() {
    // 中文🙂
    int n = 42;
    std::cout << "茶";
}
```

LF 下指令、头文件、中文注释和下一行的数字均可定位。单 CR 时行注释覆盖余下代码，CRLF 时注释区间多含一个 CR。接入时使用 needsLF，只归一解析副本。另测宏、模板、命名空间、转义和原始字符串等，所测样式均在固定颜色表内。此处只验证语法库，尚未验证实际后台线程与窗口。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)把 cpp 和 c++ 交给同一个 [C++ 后台线程](../../apps/desktop/src/client/cpp-fence.worker.ts)。固定依赖 @lezer/cpp 1.1.6，随包保留 [MIT 声明](../../apps/desktop/src/mainview/public/assets/licenses/lezer-cpp.txt)。[语法配置](../../apps/desktop/src/client/cpp-grammar.ts)仅对传给解析器的副本启用换行归一，返回区间映回原始正文。
- [真实后台线程测试](../../apps/desktop/src/client/fence-batches.test.ts)对照 Lezer 的指令、模板、残缺语句和 2,048 个码元的密集表达式，检查三种换行及混用时的头文件、注释、跨行原始字符串与数字。[编辑视图模拟](../../apps/desktop/src/client/fence-language-lab.test.ts)核对乱序交付与源码切换。[阅读视口模拟](../../apps/desktop/src/client/reader-fences.test.ts)验证两种标记共用重试，相邻 JavaScript 正常着色。
- `bun install --ignore-scripts --frozen-lockfile`、`bun run check:lockfile`、Prettier、`bun run typecheck` 和 `bun run lint` 通过。开发机 Bun 1.3.14 定向覆盖 52 个文件，550 项通过、11,388 次断言。
- 独立代码复核通过。7,020 组编辑与阅读标记组合未发现转义、实体或相似名称误触发。3,000 组语法与混合换行对照未发现区间偏差和未知样式。模拟缺少 C++ 模块时共尝试三次，相邻 JavaScript 正常交付。
- 包内 Bun 1.4.0 的定向测试同样通过 550 项。全量 `bun test` 覆盖 357 个文件，2,804 项通过、55 项跳过、0 项失败，53,817 次断言，耗时 106.22 秒。

## 构建与分包

macOS arm64 使用 Rust 1.90.0 和隔离 Cargo 目录执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包与更新记录均为 alpha.476，构建标识 `x54ohne2eq0w`。tar.zst 的 SHA-256 为 `16579d5f776df88fe9809c6dcdd31dc3ad7624ca9cea2a7be99ea2bd78da3c88`。保留 Browserslist、静态资源 `evil` 在构建时未解析、分块、Rust 未用字段、重复链接和 hdiutil 提示。

按两个 HTML 入口分别递归统计去重后的未压缩静态脚本。对比 alpha.475，主窗从 2,663,249 增至 2,663,449 字节，阅读窗从 541,467 增至 541,657 字节。11 个高亮后台脚本均为动态分包，C++ 占 157,907 字节。核对的脚本与构建输出逐字节一致，包内许可与依赖原文一致。未测启动耗时或堆占用。

## 真实窗口代验

自建 cpp.md 为 UTF-8，无 BOM。中文注释后用单 CR，其他换行用 CRLF，末行带换行。328 字节，SHA-256 为 `167a950d4d773a58e2b9612af992a3b53b5c2a58087f437ae5dcf825c9767bd0`。

````markdown
# C++ 对照

  ~~~C++ 示例
  #include <iostream>
  int main() {
      // 中文🙂
      int n = 42;
      std::cout << "茶";
  }
  ~~~

~~~js
const ok = 17;
~~~

~~~CpP
template<class T> struct Box { T value; };
auto s = R"tag(第一行
第二行)tag";
Box<int> b{42};
~~~

~~~c++17
int n = 1;
~~~
````

1. 普通 WK 通过系统选择器打开。编辑模式中 #include 紫色，头文件绿色，中文注释灰色，下一行 42 橙色。下滚后 CpP 块的模板关键字紫色，原始字符串两行均为绿色。相邻 JS 正常高亮，c++17 单色。⌘⇧M 切换到源码可见两种原始标记和说明，切回编辑时仍为已保存。
2. 独立阅读窗的纸页主题显示 C++ 六行、CpP 四行。首块点击复制出现“已复制”。切换墨夜，⌘F 后粘贴的六行代码已去掉外层缩进和围栏，保留内部四空格，查找命中 1 / 1。退出查找并折叠首块，JS、CpP 保留高亮，c++17 仍是单色。
3. 用独立数据目录启动仅移走 `cpp-fence.worker-Vz8J_IQh.js` 的测试副本。编辑区首块、独立阅读窗两处 C++ 可见代码均为单色。两窗中的 JS 仍有高亮。副本日志有两次对应资源的空响应。
4. 两个测试实例均关闭阅读窗和已保存标签，确认空主区后正常退出。启动器返回 0，样本摘要未变。隔离启动仍有安装记录初始化、沙盒扩展和输入法通信提示，未单独验收系统安装或输入法。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 C 代码能否复用现有 C++ 模块。长代码、嵌套围栏、语言控件、换行专项、自然候选、读屏和离线继续跟踪。
