# F-048aa XML 代码围栏按需高亮

> 状态：2027-01-02，基线 alpha.477（701384d），alpha.478 已按授权由 Agent 代验通过，非用户亲验。

<!-- obligations: none -->
<!-- deferred-obligations: none -->

## 功能说明

按 S-16 和 S-16a 承接 [F-048z](F-048z-c-fences.md)。在编辑模式和独立阅读窗为标记 xml 的顶层闭合短代码块按需着色。标记忽略英文大小写，可以附带说明。源码模式保留原始围栏。XML 始终作为文本展示。

## 最小方案

使用本地 @lezer/xml 1.0.6 单独分包，继续使用固定颜色表、视口调度、原文区间校验及单语言加载失败回退。F-048 无直接主承接 ID，F-024 的 OBL-014、OBL-022 保持开放。

## 最小验收

- 真实后台线程核对 XML 声明、命名空间、标签、属性、注释、实体、CDATA、错配闭合标签和残缺输入。检查换行区间、单块上限、精确标记、独立分包和许可。
- 普通 WK 检查源码往返、独立阅读双主题、复制和折叠。缺少 XML 模块时验证相邻 JavaScript 仍高亮。关闭后对照样本摘要。

## 继承约束检查

- F-002 保持联网，使用合成样本，离线留集中验收。
- 中文与外观核对中文、表情、阅读双主题。
- 命令与键盘沿用模式切换、复制、查找和关闭。
- 安全与日志只解析文本，不将标签插入页面，不加载外部实体，不新增正文日志。

## 隔离语法对照

用本地缓存的 @lezer/xml 1.0.6 和项目锁定的 Lezer 依赖检查以下首例及另五份样本。每份分别以 LF、CR、CRLF 和循环换行连接已有行。

```xml
<?xml version="1.0"?>
<note lang="zh">
  <!-- 中文🙂 -->
  <text>茶 &amp; &#65;</text>
</note>
```

其他样本覆盖 CDATA、命名空间和自闭合标签、闭合名错配、文档类型声明与未完成属性、2,047 个码元的深层标签。24 次结果中，同份样本的着色文本与样式一致，未出现颜色表外的样式。CDATA 整段标为 tok-string2，错配名称标为 tok-typeName tok-invalid。尚未验证窗口、实际后台线程或跨行注释的原文区间。

## 实现与自动验证

- [语言表](../../apps/desktop/src/client/fence-language.ts)只认 xml 及其大小写变体，标记与说明之间用空格或制表符分隔。[XML 后台线程](../../apps/desktop/src/client/xml-fence.worker.ts)直接按原文解析。固定 @lezer/xml 1.0.6 并随包提供 [MIT 声明](../../apps/desktop/src/mainview/public/assets/licenses/lezer-xml.txt)。
- [真实后台线程测试](../../apps/desktop/src/client/fence-batches.test.ts)逐段对照 Lezer，覆盖混合换行、跨行注释、CDATA、实体、命名空间、错配标签、残缺输入和 2,048 个码元的嵌套标签。[模拟编辑视图](../../apps/desktop/src/client/fence-language-lab.test.ts)核对乱序返回与源码切换。[模拟阅读视口](../../apps/desktop/src/client/reader-fences.test.ts)检查 XML 重试时相邻 HTML 正常、原文和高亮区间不变。
- `bun install --ignore-scripts --frozen-lockfile`、`bun run check:lockfile`、Prettier、`bun run typecheck` 和 `bun run lint` 通过。开发机 Bun 1.3.14 定向覆盖 52 个文件，556 项通过、11,487 次断言。
- 独立代码复核通过。3,000 组语法、2,970 组标记对照未发现区间偏差或未知样式。真实 Worker 保留实体、CDATA 和混合换行注释。模拟 XML 模块缺失时共尝试三次，相邻 JavaScript 正常交付。错配标签沿用名称配色，无单独的错误提示。
- 包内 Bun 1.4.0 定向测试 556 项通过。全量 `bun test` 覆盖 357 个文件，2,810 项通过、55 项跳过、0 项失败，53,917 次断言，用时 103.07 秒。

## 构建和分包

macOS arm64 使用 Rust 1.90.0 执行 `AGENTIC_MARKDOWN_SKIP_SIGNING=1 bun run build:canary`。包和更新记录均为 alpha.478，构建标识 `2vkiorltjs2rf`。tar.zst 的 SHA-256 为 `38065c985d1a01645470fd9515f5f5ec3b5f2eb6efc2fdcbe5f617fe91aa9ab4`。构建保留 Browserslist、资源 `evil` 未解析、分块、Rust 未用字段、重复链接和 hdiutil 提示。

从两个 HTML 入口递归去重统计未压缩静态脚本。相较 alpha.477，主窗从 2,663,489 增至 2,663,684 字节，阅读窗从 541,697 增至 541,882 字节。高亮后台脚本共 12 个动态分包，新增 `xml-fence.worker-CU1aVEie.js` 为 62,934 字节。核对脚本与构建输出、包内许可与依赖原文逐字节一致。未测启动耗时或堆占用。

## 实际窗口代验

合成 xml.md 为无 BOM 的 UTF-8，中文🙂 后用单 CR，其余换行用 CRLF，末行带换行。314 字节，SHA-256 为 `8d1fa22ec4f07e6baf6c1ba9579ad45e0e9fab00e3c08caddfa355aacc0d25da`。

````markdown
# XML 对照

  ~~~XmL 示例
  <?xml version="1.0"?>
  <note lang="zh">
    <!-- 中文🙂
    第二行 -->
    <text>茶 &amp; &#65;</text>
  </note>
  ~~~

~~~js
const ok = 17;
~~~

~~~XML
<x:box xmlns:x="urn:demo">
  <![CDATA[<em>原文</em>]]>
</wrong>
~~~

~~~xmlx
<tag id="1"/>
~~~
````

1. 普通 WK 从系统选择器打开。编辑模式首块的声明为紫色、标签名和属性名为蓝色，跨行注释为灰色，实体保持原文。向下滚动可见命名空间和错配闭合名为蓝色，CDATA 为绿色，xmlx 单色。⌘⇧M 切换源码可见原始标记与说明，切回编辑仍为已保存。
2. 独立阅读窗纸页主题下首块显示六行，点击复制后提示“已复制”。切换墨夜，⌘F 后粘贴得到六行代码，去掉围栏和外层缩进，保留内部两空格、表情、`&amp;` 和 `&#65;`，命中 1 / 1。退出查找并折叠首块，JavaScript 和含 CDATA 的 XML 保持高亮，xmlx 保持单色。
3. 另用独立数据目录运行仅移走 XML 后台脚本的副本。编辑窗首块及阅读窗两块 XML 均为单色原文，邻近 JavaScript 在两窗均有高亮。副本日志有两次对应 XML 脚本的空响应。
4. 两个实例分别关闭阅读窗和已保存标签，空主窗正常退出，启动器均返回 0。两次退出后样本摘要均未变。隔离启动有安装记录初始化、沙盒扩展和输入法通信提示，未单独验收安装或输入法。

## 结论与后续

独立最终复核通过。下一片按 S-16 验证长代码块的高亮成本和相邻短块的调度。嵌套围栏、语言控件、换行专项、自然候选、读屏和离线继续跟踪。
