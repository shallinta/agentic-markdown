# F-048o Python 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.462（580625c），alpha.463 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

承接 [F-048n](F-048n-mixed-fence-breaks.md) 和 [F-024k](F-024k-independent-json-fences.md)，按 S-16、S-16a 在编辑和独立阅读窗为可见的短 Python 代码块着色。识别 python、py，忽略英文大小写。其他标记不猜测语言。源码模式保持原样。

## 最小方案

使用固定版本的本地 Lezer Python 语法，独立按需加载 Worker（后台线程）。复用既有分组调度、窗口额度、失效保护、颜色白名单和文本降级路径。仅扩展已有顶层代码围栏的语言范围，保留原有单块和整批上限。

## 最小验收

核对真实解析结果、动态分包、三种语法混排和加载失败隔离。普通窗口使用本地合成样本，在编辑、源码和独立阅读间切换，验证外观、查找与复制，正常退出后核对文件摘要。

## 继承约束检查

- F-002 仅加载本地资源，保持联网，离线留集中验收。
- 中文与外观检查中文、表情与两种阅读主题。
- 命令与键盘沿用模式切换、查找和关闭入口。
- 安全与日志固定本地模块，代码仅解析不执行，不增加正文日志。

## 实现和自动验证

- [固定语言表](../../apps/desktop/src/client/fence-language.ts)按完整标记识别，允许后接空格或制表符与说明。未把 pyx、python3 或路径当作别名。[独立入口](../../apps/desktop/src/client/python-fence.worker.ts)使用 @lezer/python 1.1.22。锁文件只增加该依赖并同步桌面包版本，`bun install --ignore-scripts --frozen-lockfile` 和 `bun run check:lockfile` 通过。
- 沿用每批最多 4 块、单块 2,048、整批 4,096 个 UTF-16 码元的限制。按语言模块分组，编辑和阅读按原顺序着色。分栏实验分别统计 Python、脚本和 JSON 的发送与释放。旧双模块对照脚本只收窄其合成输入类型。
- 独立复核发现 Python 算术运算符被子节点覆盖。[迭代遍历](../../apps/desktop/src/client/fence-measurement.ts)遇到 Lezer 的 opaque（整段着色）规则后跳过子节点并恢复原样式，避免把乘法和幂运算标成关键字。加入乘法、幂、矩阵乘法和参数解包回归。独立复核的 Python、JS、JSON、TSX 各 1,200 组与原生高亮对照通过。五个模拟视图使用三种真实 Worker，完成 15 次请求，峰值 4,060 码元，最终释放。仅为实验观察。
- [阅读测试](../../apps/desktop/src/client/reader-fences.test.ts)模拟 Python 加载失败，另两种语言先显示，重新可见后仅重试 Python。[编辑测试](../../apps/desktop/src/client/fence-language-lab.test.ts)核对别名共用首次加载、整批上限、乱序返回和源码切换。独立定向 136 项通过。首次静态检查提示新增测试有空方法，改后 `bun run lint`、`bun run typecheck` 与修改过的客户端文件格式检查通过。本机 Bun 1.3.14 运行 [F-048m 定向命令](F-048m-fence-number-preference.md)，将 fence-language-lab 扩为 `fence-*`，共 48 文件、486 项、10,548 次断言通过。

## 构建与分包

macOS arm64、Rust 1.90.0 执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。配置、更新清单和解包版本均为 alpha.463，标识 `hiuyumdiwi2x`，归档 SHA-256 为 `1e3705b1d3b8de35369aad9612b559833065f3b03f5c7d975a92acfbede464b3`。保留 Browserslist、静态资源、分块、Rust 未用字段、重复链接与 hdiutil 提示。包内 Bun 1.4.0 运行仓库定向测试 486 项通过、10,548 次断言。独立临时目录执行全量 `bun test`，357 文件、2,767 通过、55 跳过、零失败、53,335 次断言。

按 HTML 入口和静态导入去重，alpha.462 至 alpha.463 主窗脚本从 2,658,276 增至 2,658,674 字节，独立阅读窗从 537,608 增至 537,826 字节。两个窗口均动态引用 Python 91,406 字节、JS 系列 132,232 字节、JSON 54,919 字节。三个模块与 dist 逐字节一致。这里比较未压缩文件大小，未测启动时间和实际堆内存。

## 实窗代验

合成 `color.md` 用 UTF-8、LF、末尾一个换行，共 227 字节，SHA-256 为 `a54b8df8a73f7fd9c2a8459bc91b96e57fbdd29c7dc93f5d80643dfec61056bf`。

```markdown
# 语言混排

~~~Py 示例
def greet(name):
    return f"你好，{name}🙂"  # 问候
~~~

~~~json
{"标题": 42}
~~~

~~~js
const label = "蓝";
~~~

~~~PYTHON
if True:
    print(17)
~~~

~~~pyx
def plain(): return 99
~~~
```

1. 普通 WK（系统 WebKit）使用隔离数据目录，经原生选择器打开样本。编辑区可见紫色 def、蓝色 greet、绿色字符串片段、灰色中文注释，JSON 与 JS 同时着色。⌘⇧M 切源码确认原始标记，再切回编辑，均显示已保存。
2. 独立阅读窗纸页主题中 Py 和 PYTHON 都着色。复制首块，粘贴到阅读查找框，函数、换行、四空格缩进、中文注释和表情保留，匹配 1/1。切墨夜并折叠首块，JSON、JS、PYTHON 仍着色，pyx 仅显示原文。
3. 退出后使用同包隔离副本，仅移出 Python 语法分块，重新授权同一文件。两个窗口中 Python 代码保留原文且不着色，JSON 与 JS 颜色仍在。日志两次记录该本地资源响应为空。原包保持完整。
4. 两次均关闭阅读窗、确认主窗已保存、关标签并正常退出。启动器返回 0，样本摘要未变。保留安装记录 FileNotFound、sandbox_extension_issue 和输入法端口提示。未切断网络。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证 CSS 语法按需加载。嵌套围栏、长代码、换行专项、自然候选、读屏和离线仍开放。
