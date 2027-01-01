# 迁出能力承接登记

## F-048k 编辑模式的代码围栏行号（2027-01-02）

[F-048k](iterations/F-048k-editing-fence-line-numbers.md)（alpha.457，已代验）。F-048 无直接主承接 ID。S-18 的编辑行号目前仅供实验。阅读行号、正式偏好及跨窗同步仍开放。正式接入时补验深色、复制、读屏和自然候选，复查滚动后首次点击折叠。离线仍留集中验收。

## F-048j 代码围栏的正文行数（2027-01-02）

[F-048j](iterations/F-048j-fence-body-lines.md)（alpha.456，已代验）。F-048 无直接主承接 ID。本轮只核对顶层围栏摘要的逻辑行，逐行编号与全局展示偏好仍由 S-18 承接。F-024 的调度和配额义务保持开放。

## F-024ae 连续编辑期间的分栏高亮（2027-01-02）

[F-024ae](iterations/F-024ae-fence-edit-bursts.md)（alpha.455，已代验）。受控交错下两篇旁文均完成着色，旧回包未覆盖新标记。OBL-014 和 OBL-022 继续跟踪正式多视图调度、长期公平性、配额和回收。

## F-024ad 同一轮的两种语法请求（2027-01-02）

[F-024ad](iterations/F-024ad-wk-fence-window-queue.md)（alpha.455，已代验）。分栏实验五轮均自动完成三篇着色。OBL-014 和 OBL-022 继续跟踪连续编辑时的等待、正式配额与回收。

## F-024ac 窗口内高亮排队（2027-01-02）

[F-024ac](iterations/F-024ac-fence-window-queue.md)（alpha.454，已代验）。分栏实验等待额度期间不计解析时限，发送前复查活动篇。F-024ad 承接实窗同时请求与补发，OBL-014 和 OBL-022 继续跟踪正式配额与回收。

## F-024ab 多篇高亮总量对照（2027-01-02）

[F-024ab](iterations/F-024ab-fence-window-limit.md)（alpha.452，已代验）。分模块与共享总量各七组。共享额度可降低在途峰值，也可能延后活动文档。窗口维持原调度。F-024ac 承接计时前的额度分配、焦点变化和取消，正式配额仍开放。

## F-024aa 跨语法高亮开销（2027-01-02）

[F-024aa](iterations/F-024aa-fence-module-costs.md)（alpha.452，已代验）。九组受控实验核对了在途码元、区间数组及取消归属。两篇分别请求不同语法时可同时占满两份单篇预算。真实窗口已核对混合内容显示和关闭。下一片 F-024ab 对比共享总量限制与分模块调度，配额和回收仍开放。

## F-024z 三篇同轮请求高亮（2027-01-02）

[F-024z](iterations/F-024z-wk-fence-saturation.md)（alpha.452，已代验）。在真实实验窗口确认脚本队列饱和时的让位及自动补发，累计请求与区间数符合预期。下一片 F-024aa 核对多模块成本及取消。正式容量、跨模块优先级及资源回收仍开放。

## F-024y 延后代码高亮的自动补发（2027-01-02）

[F-024y](iterations/F-024y-fence-capacity-retry.md)（alpha.451，已代验）。共享实验中队列出现空位后优先通知活动视图。三篇争用已在受控环境验证。真实窗口饱和验证由 F-024z 承接，正式接入、跨模块配额和资源回收仍开放。

## F-024x 三篇可见文档的高亮恢复（2027-01-02）

[F-024x](iterations/F-024x-three-visible-fence-views.md)（alpha.450，已代验）。实窗逐篇打开后，压缩不加请求，重新展开每次新增一次。受控并发下队列空闲后第三篇仍需聚焦才补画，F-024y 承接。正式调度、跨模块配额和资源回收继续跟踪。

## F-024w 主副区切换保留代码高亮（2027-01-02）

[F-024w](iterations/F-024w-fence-permission-reuse.md)（alpha.450，已代验）。共享高亮只在应用单独切换编辑权限时跳过该次配置失效。改字、模式、折叠、语法树、异常和其他配置仍保留各自的检查。资源配额、实窗饱和和正式接入继续跟踪。

## F-024v 真实文件移区实验共享代码高亮（2027-01-02）

[F-024v](iterations/F-024v-shared-fence-views.md)（alpha.449，已代验）。在实验窗口核对两篇可见文档的颜色和线程计数。切换活动文档一次，脚本和 JSON 各多发两次，F-024w 先查重复解析。正式接入、饱和时的实窗调度及跨模块配额继续跟踪。

## F-024u 编辑视图重新聚焦（2027-01-02）

[F-024u](iterations/F-024u-fence-focus-retry.md)（alpha.448，已代验）。可选路径用编辑焦点调整排队顺序，按当前视图和语法补发让位的请求。正式容量、多视图 WK 和跨模块配额继续跟踪。

## F-024t 高亮批次部分入队（2027-01-02）

[F-024t](iterations/F-024t-fence-batch-admission.md)（alpha.447，已代验）。共享队列已接入批次的可选路径。拒绝或移除只结束相应模块的等待，关闭视图释放对应请求，正常解析失败仍按原上限处理。编辑和阅读窗口保持原路径。OBL-014、OBL-022 继续开放。

## F-024s 共享代码解析队列实验（2027-01-02）

[F-024s](iterations/F-024s-fence-shared-queue.md)（alpha.446，已代验）受控 10 视图的 20 份请求复用两个 Worker。已核对按模块分别接受或拒绝、取消、迟到回复、故障与释放。正式调度还需处理排队项被移除后的等待状态和重试，OBL-014、OBL-022 继续开放。

## F-024r 多视图代码高亮并发（2027-01-02）

[F-024r](iterations/F-024r-fence-view-concurrency.md)（alpha.446，已代验）普通 WK 已验两个标签交替显示高亮及关闭。受控 10 个视图并发时最多有 20 个 Worker 尚未收到关闭事件，全部收到关闭事件后归零。下一片对照窗口内共享调度，OBL-014、OBL-022 仍开放。

## F-024q 保留仍在解析的代码（2027-01-02）

[F-024q](iterations/F-024q-inflight-fence-modules.md)（alpha.446，已代验）。核对同一模块仍需解析的整组任务、编辑器延时期间的回执及清理。跨模块优先级与整体配额仍由 OBL-014、OBL-022 跟踪。

## F-024p 阅读窗代码高亮绘制失败（2027-01-01）

[F-024p](iterations/F-024p-reader-fence-paint-failures.md)（alpha.445，已代验）核对同色邻块保留、查找优先级、按块或颜色重试及失效释放。在途请求的跨批次调度和整体配额未完成，OBL-014、OBL-022 仍开放。

## F-024o 高亮任务失败重试（2027-01-01）

[F-024o](iterations/F-024o-fence-retry-limit.md)（alpha.444，已代验）核对同模块的故障隔离、文档版本和失败记录。OBL-014、OBL-022 保持实现中，整体调度、配额与绘制失败仍开放。

## F-024n 独立阅读窗复用代码高亮（2027-01-01）

[F-024n](iterations/F-024n-reader-fence-overlap.md)（alpha.443，已代验）核对滚动和折叠时的范围复用、查找优先级、失败重试和失效。OBL-014、OBL-022 保持实现中，跨批次在途调度和缓存总量仍开放。

## F-024m 重叠视口中的代码高亮（2027-01-01）

[F-024m](iterations/F-024m-overlapping-fence-highlights.md)（alpha.442，已代验）核对同一视图中已完成的代码块、不同语言的返回顺序、失败重试与整批预算。OBL-014、OBL-022 保持实现中，批次变化时的在途任务调度、总成本和淘汰仍开放。

## F-024l 连续滚动时复用代码高亮（2027-01-01）

[F-024l](iterations/F-024l-fence-worker-reuse.md)（alpha.441，已代验）核对滚动时的在途任务复用、同批失败重试、组合输入结束后的刷新合并和离开视图时的释放。OBL-014、OBL-022 保持实现中，跨模块调度和缓存总量仍开放。

## F-024k 独立加载 JSON 语法（2027-01-01）

[F-024k](iterations/F-024k-independent-json-fences.md)（alpha.440，已代验）核对两种语法包的加载与失败隔离、按窗口复用和视图释放。OBL-014、OBL-022 保持实现中，跨模块优先级、总成本与淘汰仍待承接。

## F-048i JSX 和 TSX 代码高亮（2027-01-01）

[F-048i](iterations/F-048i-jsx-tsx-fences.md)（alpha.439，已代验）在同一 Worker 按需启用 JSX 和 TSX。OBL-014、OBL-022 保持实现中，其他语言包的独立加载、调度与缓存配额仍待承接。

## F-048h TypeScript 代码高亮（2027-01-01）

[F-048h](iterations/F-048h-typescript-fences.md)（alpha.438，已代验）复用现有语法包，每个 Worker 按需创建 TypeScript 解析器。OBL-014、OBL-022 保持实现中，多模块调度与缓存配额仍待承接。

## F-024j 阅读窗高亮依赖（2027-01-01）

[F-024j](iterations/F-024j-reader-fence-protocol.md)（alpha.437，已代验）核对阅读入口静态依赖与按需加载边界。未改变任务调度或缓存策略，OBL-014、OBL-022 保持实现中，仍需多模块调度、配额及回收验证。

## F-048g 独立阅读窗 JavaScript 围栏高亮（2027-01-01）

OBL-014、OBL-022 保持实现中。alpha.436 在独立阅读窗复用本地语法模块，按视口和折叠状态控制工作，已代验。其他语言、长代码、多模块调度和配额仍开放。见 [F-048g](iterations/F-048g-reader-javascript-fences.md)。

## F-048f 普通主窗 JavaScript 围栏高亮（2027-01-01）

OBL-014、OBL-022 仍由 F-024 等原承接项跟踪。alpha.435 普通主窗接入本地按需语法，保留逐行密度保护，已代验。阅读消费者、多模块调度及配额仍开放。见 [F-048f 迭代](iterations/F-048f-editing-javascript-fences.md)。

## F-024i 本地围栏语言注册表（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.434 实验窗口已验别名、按需加载、同窗复用与故障隔离。普通窗口和阅读消费者、多模块调度及配额仍开放。见 [F-024i 迭代](iterations/F-024i-fence-language-registry.md)。

## F-024h 只跳过密集代码行（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.433 实验已验逐行回退、编辑失效与跨行着色保留。普通窗口、多模块调度及配额仍开放。见 [F-024h 迭代](iterations/F-024h-dense-fence-lines.md)。

## F-024g 密集代码行着色（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.432 的实验窗口已验编辑失效和按标记密度整块回退，邻块保留颜色。阈值未定，普通窗口、跨模块调度与配额仍开放。见 [F-024g 迭代](iterations/F-024g-dense-fence-colors.md)。

## F-024f 翻页复用围栏颜色（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.431 验证视口交集的保留、编辑清除和迟到回执隔离。行中撤销和模式切回的重建成本仍高，跨模块调度及配额未完成。见 [F-024f 迭代](iterations/F-024f-fence-viewport-reuse.md)。

## F-024e 可见围栏着色（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.430 实验窗口已验源码及离开视口时释放标记、单块超限不影响另一块。密集夹具翻页时同步更新耗时 81～87 毫秒，下一片核对首次编辑和清除成本。正式启用、跨模块调度和配额仍开放。见 [F-024e 迭代](iterations/F-024e-visible-fence-colors.md)。

## F-024d 围栏区间传输（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.429 已在主窗实验窗口实测有界区间数组和模式切换后的释放。自动测试覆盖旧请求隔离、代理对和畸形数组。正文装饰、完整调度与配额尚未接入。见 [F-024d 迭代](iterations/F-024d-fence-span-transport.md)。

## F-024c 围栏后台解析（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.428 已在主窗实验验证按需启动、滚离与切源码后释放，取消和晚到隔离由自动测试覆盖。当前只返回数字摘要。F-024d 承接区间传输边界，完整调度、跨视图配额与淘汰仍开放。见 [F-024c 迭代](iterations/F-024c-fence-worker.md)。

## F-024b 可见围栏解析（2027-01-01）

OBL-014、OBL-022 仍在实现中。alpha.426 主窗实验限定每次最多四块、合计 4,096 个 UTF-16 码元，实测跨视口、模式、标签和正文更新。晚到回调由定向测试覆盖。F-024c 承接后台解析实验。完整调度、配额及淘汰仍开放。见 [F-024b 迭代](iterations/F-024b-visible-fence-parsing.md)。

## F-024a 围栏语言按需加载（2027-01-01）

OBL-014、OBL-022 均保持实现中。alpha.424 主窗实验实测视口内首次加载、跨文档复用和末篇关闭后需求归零。在途合并和视图销毁由受控测试覆盖。F-024b 接续代码块解析，整体限流、优先级、配额和淘汰仍待承接。见 [F-024a 迭代](iterations/F-024a-fence-language-loading.md)。

## F-039au 源码高亮的持有与释放（2027-01-01）

OBL-024 仍开放。主窗实验已区分 Markdown 源码高亮区间与可暂留的语法树。两篇实窗切换后只保留当前源码视图的高亮。下一片 F-024a 为 F-048 的围栏语言高亮核对按需加载前置，OBL-014 和 OBL-022 尚未由本轮承接。见 [F-039au 迭代](iterations/F-039au-source-highlight-lifetime.md)。

## F-039at 关闭末篇后的图片请求计量（2027-01-01）

OBL-024 保持开放。主窗实验即使没有可采样的编辑视图，也会单列共享池未结算的传输上限。F-039au 接续代码高亮资源的归属和释放。见 [F-039at 迭代](iterations/F-039at-main-image-inflight.md)。

## F-039as 普通窗口跨标签限制图片读取（2027-01-01）

OBL-024 保持开放。普通主窗的编辑图片共用一个未结算读取名额。旧视图退出撤销需求，当前文档重新核对授权来源。F-039at 核对无图片视图时的在途计量。见 [F-039as 迭代](iterations/F-039as-main-image-read-budget.md)。

## F-039ar 四篇轮换计时（2027-01-01）

OBL-024 保持开放。实窗多篇暂留组增加 490,848 字节后台估算量，未观察到挂载中位数下降。F-039as 核对普通窗口的解析、索引和图片配额。见 [F-039ar 迭代](iterations/F-039ar-main-multi-tab-timing.md)。

## F-039aq 主窗多篇暂留对照（2027-01-01）

OBL-024 保持开放。已验多个后台解析共享临时额度，实窗切回三篇全部命中。默认策略、正式统一配额和实际回收仍开放。下一片 F-039ar 对照多篇往返耗时。见 [F-039aq 迭代](iterations/F-039aq-bounded-multi-parser-grace.md)。

## F-039ap 普通主窗不同大小的缓存（2027-01-01）

OBL-024 保持开放。两轮实测确认按访问顺序跳过放不下的文档并保留较小候选，撤销和草稿可用。F-039aq 接续活动树未就绪时的暂留策略对照。见 [F-039ap 迭代](iterations/F-039ap-main-cache-mixed-costs.md)。

## F-039ao 普通主窗多标签淘汰顺序（2027-01-01）

OBL-024 保持开放。两轮实际重挂确认等成本短文按最近访问顺序保留。已分列 Bun 和 WebContent 读数，仍缺实际堆回收证据。下一片 F-039ap 验证不同成本下的取舍。见 [F-039ao 迭代](iterations/F-039ao-main-cache-rotation.md)。

## F-039an 普通主窗实验的图片与后台解析（2027-01-01）

OBL-024 保持开放。大图加载和重读后后台树与索引均已释放，草稿、位置及撤销保留。F-039ao 接续多标签往返时的淘汰顺序与回落观察。正式统一配额与实际堆回收继续跟踪。见 [F-039an 迭代](iterations/F-039an-main-image-parser-budget.md)。

## F-039am 普通窗口的图片缓存计量（2027-01-01）

OBL-024 保持开放。普通主窗实验已验当前图片池的归属，合计超过 24 MiB 时仍有 42,000 字节后台解析。F-039an 承接实验中的总量约束。正式策略与实际堆回收继续跟踪。见 [F-039am 迭代](iterations/F-039am-main-image-accounting.md)。

## F-039al 分栏实验的图片与解析总量（2027-01-01）

OBL-024 保持开放。alpha.417 实验已验迟到图片触发后台解析释放、可见副区保留和草稿撤销。普通窗口使用独立图片池，其计量归属由 F-039am 接续。正式配额与实际内存回收仍待验证。见 [F-039al 迭代](iterations/F-039al-shared-image-parser-budget.md)。

## F-018k 连续空格与硬换行（2027-01-01）

alpha.416 修复 FINAL-ISSUE-002，普通 WK 已验长文编辑与源码切换。OBL-003 的传输、内存及完整大文档保护继续跟踪。见 [F-018k 迭代](iterations/F-018k-linear-hard-break.md)。

## F-039ak 完整解析发布后复查（2027-01-01）

OBL-024 保持开放。有限暂留实验已验真实双文档树和索引复用、压力回收及撤销。正式统一配额和实际堆回收待续。F-018k 先跟进已复现的长空白耗时，再由 F-039al 承接图片与解析总量约束。见 [F-039ak 迭代](iterations/F-039ak-parser-publication-check.md)。

## F-039aj 普通窗口有限暂留对照（2027-01-01）

OBL-024 保持开放。普通窗口已验证两组各十次回切，200 ms 暂留未提高复用率。短文对照可复用，活动篇超额时后台归零。F-039ak 接续活动树发布时复核和等待上限，正式配额与实际堆回收待续。见 [F-039aj 迭代](iterations/F-039aj-main-parser-grace.md)。

## F-039ai 活动树未就绪时有限暂留（2027-01-01）

OBL-024 保持开放。隔离单视图控制器已验限一篇、初始半预算、到期复核、保护后补查及撤销。普通窗口仍按原策略运行。F-039aj 用普通窗口实验对照实际复用和切换耗时，正式配额与实际堆回收待续。见 [F-039ai 迭代](iterations/F-039ai-bounded-parser-grace.md)。

## F-039ah 普通主窗口后台解析保留判断（2027-01-01）

OBL-024 保持开放。已在普通窗口实测活动树尚未完整时的提前释放和短文核算。F-039ai 接续验证暂留上限、到期释放与就绪后核算。正式启用、统一配额和实际堆回收待续。见 [F-039ah 迭代](iterations/F-039ah-main-parser-admission.md)。

## F-039ag 普通主窗口标签切换耗时（2027-01-01）

OBL-024 保持开放。已对照四组真实窗口的控制器返回、编辑器挂载与后续帧回调。短文命中未显示稳定的切换收益，300 标题组零命中原因待 F-039ah 核对。正式启用、统一配额和实际堆回收待续。见 [F-039ag 迭代](iterations/F-039ag-main-tab-switch-timing.md)。

## F-039af 普通主窗口解析复用实验（2027-01-01）

OBL-024 保持开放。普通主窗口显式开启实验后已验语法树、结构索引复用及超额释放，默认启动无实验控件。下一片 F-039ag 观察切换耗时。正式启用、统一配额和实际堆回收待续。见 [F-039af 迭代](iterations/F-039af-main-parser-reuse.md)。

## F-039ae 普通输入规则下的后台解析归属（2027-01-01）

OBL-024 保持开放。隔离控制器已验后台修改只影响对应文档，旧视图交易、过期索引及已退出解析线程的回复不生效。下一片 F-039af 验证显式开启实验后的普通主窗口。正式启用、统一配额与实际堆回收待续。见 [F-039ae 迭代](iterations/F-039ae-main-parser-ownership.md)。

## F-039ad 重复切换时的解析核算（2027-01-01）

OBL-024 保持开放。已在分栏实验中复用未变化的树和索引的估算值，224 组保留决定一致。下一片 F-039ae 先在隔离控制器核对普通主窗口输入规则下的后台交易和异步回复归属。普通窗口接入、统一配额和实际堆回收仍开放。见 [F-039ad 迭代](iterations/F-039ad-parser-accounting-cost.md)。

## F-039ac 索引生成后的预算核算（2027-01-01）

OBL-024 保持开放。已在隔离实验中验证静置回收、可见文档保护与操作保护期间延后核算。下一片 F-039ad 核对高频切换时重复核算的成本。普通窗口接入、统一配额、实际堆回收仍开放。见 [F-039ac 迭代](iterations/F-039ac-deferred-parser-budget.md)。

## F-039ab 分栏窗口重挂（2027-01-01）

OBL-024 保持开放。小文档切换、移区与长文触发后台释放已经在分栏实验窗口验证。下一片 F-039ac 先处理活动文档索引延迟交付后的预算核算。普通窗口接入、正式淘汰、耗时和实际堆回收仍开放。见 [F-039ab 迭代](iterations/F-039ab-wk-parser-reuse.md)。

## F-039aa 小文档切换复用（2027-01-01）

OBL-024 保持开放。隔离控制器按最近使用顺序保留小文档解析结果，活动项补交索引后可能暂时超额。下一片 F-039ab 在隔离窗口验证视图重挂，持续预算、正式淘汰、耗时和堆回收仍开放。见 [F-039aa 迭代](iterations/F-039aa-controller-cache-reuse.md)。

## F-039z 缓存压力反复波动（2027-01-01）

OBL-024 保持开放。隔离实验已对比单界线、双界线和按需恢复。下一片 F-039aa 在隔离控制器验证小文档切换复用及按需恢复。正式配额与淘汰、实际切换耗时和堆回收仍开放。见 [F-039z 迭代](iterations/F-039z-cache-pressure-hysteresis.md)。

## F-039y 后台缓存的保留顺序（2027-01-01）

OBL-024 保持开放。隔离实验中两个后台引用共享一份缓存，只有暂停最后一个引用才减少估算量。普通窗口只做切换回归。F-039z 接续压力滞回实验，正式配额、实际淘汰及堆回收仍待验证。见 [F-039y 迭代](iterations/F-039y-cache-pressure-order.md)。

## F-039x 分栏实验窗口按需采样（2027-01-01）

OBL-024 保持开放。已实测活动、可见结构索引和后台独占量，合成测试另验后台独占非零与共享条目。F-039y 将以现有分类预算为对照，验证压力下按最近使用和重建成本选择后台候选的顺序。正式上限、滞回和淘汰继续跟踪。见 [F-039x 迭代](iterations/F-039x-editor-index-snapshot.md)。

## F-039w 多文档缓存分类（2027-01-01）

OBL-024 保持开放。双篇控制器实验按活动、其他可见和后台分类，合成对照验证共享的树与结构索引不计入后台独占量。编辑图片实际持有、预留及在途上限分列。下一片接入分栏实验窗口的按需采样。总量、分类配额和淘汰策略继续跟踪。见 [F-039w 迭代](iterations/F-039w-reclaimable-editor-caches.md)。

## F-039v 长文解析请求归属（2027-01-01）

OBL-024 保持开放。F-039o 遗留的延迟卸载时序已复现并修复，首次挂载及已挂载视图均验证拒绝修改不会替换当前解析。下一片核对多视图下不同缓存的可回收量，不改正式配额。见 [F-039v 迭代](iterations/F-039v-deferred-parser-unmount.md)。

## F-039u 长文与大图同屏（2027-01-01）

OBL-024 保持开放。实窗已验活动与可见树、压缩后的图片补位、切换活动项后的树释放和关闭归零。下一片先核对 F-039o 延迟卸载时的旧解析请求。完整配额及淘汰继续跟踪。见 [F-039u 迭代](iterations/F-039u-long-document-image-budget.md)。

## F-039t 实验窗口缓存采样（2027-01-01）

OBL-024 保持开放。分栏实验 WK 可按需读取语法树和共享图片池的成本，预留与在途上限不计入持有量。下一片用长文和大图共同验证既有分类预算下的总量压力及可回收空间。统一配额、淘汰与 F-039o 的合成时序边界继续跟踪。见 [F-039t 迭代](iterations/F-039t-shared-editor-cache-snapshot.md)。

## F-039s 多标签与语法树软预算（2027-01-01）

OBL-024 保持开放。在控制器的四档样本里，后台文档独占的语法树均计为零。两篇长文同时可见时已超出现有软预算，不能通过清理后台树消除该超额。下一片汇总语法树和共享编辑图片池的占用。统一配额、淘汰和 F-039o 合成时序边界仍待处理。见 [F-039s 迭代](iterations/F-039s-multitab-tree-budget.md)。

## F-039r 语法树持有量归属（2027-01-01）

OBL-024 仍开放。已验证同一份分配按活动文档、其他可见文档、后台文档的顺序只计一次。下一片对照不同数量的标签，核对可见文档必须保留的部分和仅后台持有的部分。统一配额、淘汰与 F-039o 的合成时序边界继续跟踪。见 [F-039r 迭代](iterations/F-039r-tree-ownership-by-visibility.md)。

## F-039q 多视图语法树去重计量（2027-01-01）

OBL-024 继续承接。控制器能按需估算语法树总量，跨根共享节点和底层缓冲区只计一次。可见与后台归属、统一配额、淘汰及 F-039o 的合成时序边界继续跟踪。见 [F-039q 迭代](iterations/F-039q-shared-tree-accounting.md)。

## F-039p 长文首屏标题索引（2027-01-01）

OBL-024 继续承接。已验证首屏使用完整后台树识别跨视口章节，移区后不重复解析的证据来自自动测试。跨视图总量及淘汰、未投递编辑后延迟卸载的合成边界仍开放。见 [F-039p 迭代](iterations/F-039p-first-viewport-folds.md)。

## F-039o 长文重挂后的语法刷新（2027-01-01）

OBL-024 继续承接。已验同步重挂时后台慢回复自动刷新。合成视图中未交付编辑并跨微任务卸载仍可能重新调度旧正文。普通窗口首次打开长文时首节折叠未生效，由 F-039p 核对标题索引。见 [F-039o 迭代](iterations/F-039o-remount-parser-wakeup.md)。

## F-039n 长文重挂时复用解析结果（2027-01-01）

OBL-024 继续承接。全文已就绪，或当前正文与树均匹配上次完整结果时，重新挂载不会再次启动后台解析。F-039o 核对合成视图中首次解析未完成便卸载、重挂后慢回复时占位未刷新的问题。见 [F-039n 迭代](iterations/F-039n-reuse-ready-long-document-tree.md)。

## F-039m 长文解析会话与语法树计量（2027-01-01）

OBL-024 继续承接。控制器已验两类长文首次解析后的共享，以及活动视图重挂后的重复树。F-039n 先验证重复请求的处理，跨视图配额和淘汰仍开放。见 [F-039m 迭代](iterations/F-039m-async-tree-ownership.md)。

## F-035q 真实文件移区实验的折叠命令（2027-01-01）

OBL-052 开始承接。alpha.393 已修复 F-039l 发现的实验窗口折叠命令缺失，正式副区的统一命令、键盘与拖放仍开放。见 [F-035q 迭代](iterations/F-035q-real-region-fold-commands.md)。

## F-039l 多篇可见文档的语法树与结构索引（2027-01-01）

三篇文档控制器核对了挂载、切换、压缩与恢复时的解析字段。OBL-024 继续跟踪统一配额和淘汰。实验 WK 草稿、模式与撤销通过，移区实验窗口尚未注册标题折叠命令，列入原有 OBL-052，未关闭或改派。见 [F-039l 迭代](iterations/F-039l-visible-cache-inventory.md)。

## F-039k 持续输入时的图片优先级（2027-01-01）

实验窗口连续编辑超过一秒后，仍可确认的直接图片引用保留优先级。删除图片定义后，等待的图片可以补位。OBL-024 继续跟踪多视图语法树与索引计量、统一配额和回收。见 [F-039k 迭代](iterations/F-039k-continuous-image-edits.md)。

## F-039j 编辑时的图片优先级（2027-01-01）

实验窗口短时编辑和撤销后，图片按原优先级恢复。换图和压缩后等待图能补位。OBL-024 继续跟踪持续输入、统一配额和回收。见 [F-039j 迭代](iterations/F-039j-retain-image-priority.md)。

## F-039i 副区压缩与图片释放（2027-01-01）

三篇实测已验双向压缩和重新展开，保留草稿及撤销。编辑正文时大图显示顺序可能改变，OBL-024 由 F-039j 继续核对。见 [F-039i 迭代](iterations/F-039i-collapsed-image-views.md)。

## F-039h 实验窗口共用图片预算（2027-01-01）

主副区实测释放后补位，已修复多图互占。OBL-024 继续跟踪三篇同时打开时的收缩释放、统一配额和回收。见 [F-039h 迭代](iterations/F-039h-shared-view-image-budget.md)。

## F-039g 可见文档的本地图片归属（2027-01-01）

隔离主副区实测不同目录的同名图片随文档显示，普通窗口重读及切换回归通过。OBL-024 仍需验证跨视图总量及释放后补位。见 [F-039g 迭代](iterations/F-039g-visible-image-ownership.md)。

## F-039f 编辑图片池合并重试（2027-01-01）

普通编辑窗口已验图片等待和释放后显示，隔离对照已验重读次数下降和同路径换小图。OBL-024 仍需验证可见副区保护和统一配额。见 [F-039f 迭代](iterations/F-039f-image-budget-retry.md)。

## F-039e 共享图片预算与释放后补位（2027-01-01）

隔离实验已验跨文档等待与补位。分次释放少量空间会引起额外读取，由 F-039f 继续验证。OBL-024 保持实现中。见 [F-039e 迭代](iterations/F-039e-shared-image-budget.md)。

## F-039d 编辑图片池占用和释放（2027-01-01）

单池重复引用、容量释放与迟到回执隔离已验。两个实验池合计占用可超过单池预算，OBL-024 继续跟踪共享总量和淘汰策略。见 [F-039d 迭代](iterations/F-039d-editing-image-pool.md)。

## F-039c 非活动标签缓存计量（2027-01-01）

OBL-024 开始承接派生资源观测。控制器四档已验证后台字段清理，实窗回验折叠、草稿与撤销。图片池、统一配额与淘汰仍开放。见 [F-039c 迭代](iterations/F-039c-inactive-cache-inventory.md)。

## F-038d 全屏重启后恢复混合会话（2027-01-01）

主区已验全屏重启、重新授权和恢复后全屏往返。OBL-034 完整会话与 OBL-055 统一命令仍开放。原生绿钮退出、动画开销和正式副区联动继续跟踪。见 [F-038d 迭代](iterations/F-038d-fullscreen-mixed-session.md)。

## F-037bb 普通文件选择与会话恢复（2027-01-01）

普通文件选择取消后保留暂停的恢复进度，成功打开则结束本次恢复。OBL-034 仍跟踪完整布局及恢复后全屏联动，OBL-054 统一命令、草稿和最终离线继续开放。见 [F-037bb 迭代](iterations/F-037bb-cancel-ordinary-picker.md)。

## F-037ba 普通窗口逐篇授权（2027-01-01）

混合组和纯独立文件组的选择进度、取消重试、整组恢复与关闭后重启通过。OBL-034 仍跟踪普通打开取消后的恢复入口和完整布局，OBL-054 统一命令、草稿及最终离线继续开放。见 [F-037ba 迭代](iterations/F-037ba-window-stepped-file-recovery.md)。

## F-037az 多篇独立文件逐次重新授权（2027-01-01）

后台已验逐次选择、取消重试、整组交付与释放。OBL-034 仍须接入普通窗口、验证重启恢复及完整布局。OBL-054 统一命令、草稿与最终离线继续开放。见 [F-037az 迭代](iterations/F-037az-stepped-file-reauthorization.md)。

## F-037ay 目录与一篇独立文件的整组恢复（2027-01-01）

本片已验整组重新授权、一次显示、逐项关闭与目录标签重启回归。OBL-034 继续承接多篇独立文件的整组恢复、完整布局和普通打开取消后的恢复入口。OBL-054 统一命令、草稿和最终离线继续开放。见[F-037ay 迭代](iterations/F-037ay-mixed-tab-recovery.md)。

## F-037ax 单篇独立文件恢复（2027-01-01）

已验初始空窗口单篇显式重选、模式与位置恢复以及记录归属。OBL-034 保留混合会话成组重选与恢复、多篇独立文件、完整布局及普通打开取消后恢复入口的可用性。OBL-054 的统一命令、草稿与最终离线仍开放。见[F-037ax 迭代](iterations/F-037ax-standalone-tab-recovery.md)。

## F-037aw 目录会话恢复顺序与归属（2027-01-01）

已验优先使用新版记录、重新授权后恢复纯目录会话与关闭末篇。OBL-034 继续承接独立文件重新授权、混合组交付与认领、视口及完整布局。OBL-054 的统一命令与键盘接入、草稿和最终离线仍开放。见[F-037aw 迭代](iterations/F-037aw-authoritative-session-recovery.md)。

## F-037av 混合会话授权提示（2027-01-01）

已验普通窗口的目录重选进度与独立文件数。OBL-034 继续承接两类记录共存时的恢复选择、独立文件重新授权、成组交付、认领、视口与布局。OBL-054 仍需统一命令和键盘接入。草稿和最终离线保留。见[F-037av 迭代](iterations/F-037av-mixed-session-authorization-hints.md)。

## F-037au 混合会话按内容块定位（2027-01-01）

后台已验原块、相邻块和坐标回退。OBL-034 保留混合会话的普通窗口重选、成组交付和认领、视口应用及完整布局，OBL-054、草稿和最终离线仍开放。见[F-037au 迭代](iterations/F-037au-mixed-session-block-positions.md)。

## F-037at 混合会话成组读取（2027-01-01）

后台读取整组标签，失败后只清理本次取得的授权。OBL-034 继续承接普通窗口的重选、成组交付与认领、位置应用和完整布局，OBL-054、草稿及最终离线仍开放。见[F-037at 迭代](iterations/F-037at-mixed-session-group-recovery.md)。

## F-037as 独立文件重新授权后的正文核对（2027-01-01）

后台已验证本次选择的文件和目录文件一起核对，写入期间取消后可清理并重试。OBL-034 仍需成组读取与交付、普通窗口重新选择、关闭归属及完整布局。OBL-054、草稿与最终离线仍开放。见[F-037as 迭代](iterations/F-037as-guard-standalone-recovery-snapshots.md)。

## F-037ar 重新授权后的混合会话候选（2027-01-01）

本轮仅核对已授权目录与独立文件能否匹配整份记录。OBL-034 仍需接入普通窗口的重新选择、成组交付、关闭归属、视口和完整布局。OBL-054、草稿及最终离线仍开放。见[F-037ar 迭代](iterations/F-037ar-reauthorized-mixed-session-candidates.md)。

## F-037aq 普通窗口保存和更新混合会话（2026-11-12）

普通 alpha.369 WK 已验空窗口的独立文件保存、混合顺序及活动项、关闭末篇后的空记录和备份、旧目录标签恢复。OBL-034 继续承接混合会话的重新授权、恢复交付和完整窗口状态，OBL-054、草稿和最终离线仍开放。集中验收继续留意首篇记录，复现和修复边界见[F-037aq 迭代](iterations/F-037aq-save-mixed-session-from-main-window.md)。

## F-037ap 关闭标签后更新混合记录（2026-11-12）

包内 Bun 已验释放句柄后按归属移除关闭项、活动项接替、旁篇位置和末篇空记录。普通 WK 已回归目录关闭。OBL-034 继续承接普通窗口混合保存、重新授权和混合恢复。OBL-054 和最终离线仍开放。见[F-037ap 迭代](iterations/F-037ap-update-mixed-session-after-tab-close.md)。

## F-037ao 混合会话位置清除归属（2026-11-12）

包内 Bun 已验位置清除的归属核对、旁篇位置保留、首次承接旧记录保护及晚到竞争拒绝。普通 WK 已回归目录恢复。OBL-034 继续承接关闭标签后的混合记录更新、普通窗口保存和重新授权后的混合恢复。OBL-054 和最终离线仍开放。见[F-037ao 迭代](iterations/F-037ao-own-mixed-session-viewport-reset.md)。

## F-037an 混合会话新块锚点（2026-11-12）

包内 Bun 已验两类授权的新块锚点、单次解析预算、来源终检及几何回退。普通 WK 已回归目录恢复。OBL-034 继续承接显式清除及归属保护、普通窗口保存和重新授权后的混合恢复。OBL-054 和最终离线仍开放。见[F-037an 迭代](iterations/F-037an-capture-mixed-session-block-anchors.md)。

## F-037am 混合会话位置保留（2026-11-12）

包内 Bun 已验旧目录位置承接、混合位置随标签保留、替换文件不继承及首次发布保护。普通 WK 已回归目录位置恢复。OBL-034 继续承接混合会话新块锚点、归属清理、普通窗口保存和重新授权后的恢复。OBL-054 和最终离线仍开放。见[F-037am 迭代](iterations/F-037am-preserve-mixed-session-positions.md)。

## F-037al 混合会话检查点受控写入（2026-11-12）

包内 Bun 已验真实目录与独立文件授权下写入、跨进程读回、旧槽保全及竞争拒绝。普通 WK 已回归目录恢复。OBL-034 继续承接位置保留、普通窗口保存触发与归属清理、重新授权和恢复交付。OBL-054 和最终离线仍开放。见[F-037al 迭代](iterations/F-037al-guarded-mixed-session-checkpoint.md)。

## F-037ak 旧版与混合检查点共存（2026-11-12）

普通 alpha.359 更新目录记录后，混合记录及备份逐字节一致。隔离 Bun 已验混合优先、缺失回退和错误保留。OBL-034 继续承接正式混合检查点存储与写入、恢复交付终检及独立文件恢复。OBL-054 和最终离线仍开放。见[F-037ak 迭代](iterations/F-037ak-mixed-checkpoint-coexistence.md)。

## F-037aj 目录会话写入前核对原字节（2026-11-12）

包内 Bun 已验目录写入和清空前的竞争拒绝，普通 WK 已验旧记录恢复及新检查点写入。OBL-034 继续承接此前分发版本的共存、正式混合写入及独立文件恢复。OBL-054 和最终离线仍开放。见[F-037aj 迭代](iterations/F-037aj-guard-directory-checkpoint-writers.md)。

## F-037ai 混合会话写入前核对原字节（2026-11-12）

隔离 Bun 已验原记录变化和缺失路径被占用时的写入拒绝。普通 WK 已验旧目录恢复。OBL-034 继续承接在途旧写入方保护、正式混合记录及独立文件恢复。OBL-054 和最终离线仍开放。见[F-037ai 迭代](iterations/F-037ai-guard-mixed-checkpoint-publication.md)。

## F-037ah 混合会话的文件授权（2026-11-12）

包内 Bun 已验目录及独立授权的整组采集、原顺序及跨来源路径去重。普通 WK 已验旧目录恢复、同路径复用和不同路径的同名标签。OBL-034 继续承接正式写入前原字节终检、旧写入方保护、草稿状态及独立文件恢复。OBL-054 和最终离线仍开放。见[F-037ah 迭代](iterations/F-037ah-bind-mixed-main-tab-sources.md)。

## F-037ag 目录与独立文件的混合会话格式（2026-11-12）

隔离 Bun 已验目录旧格式的只读兼容、混合记录顺序交接、重复写入和旧备份。普通 WK 仍用原检查点恢复目录标签。OBL-034 继续承接混合来源采集、正式写入前的原字节终检、旧写入方保护及独立文件恢复。OBL-054 和最终离线仍开放。见[F-037ag 迭代](iterations/F-037ag-mixed-main-tab-metadata-probe.md)。

## F-037af 独立文件的会话来源（2026-11-12）

包内 Bun 已验重新授权后匹配同一文件，拒绝同名异路径与替换文件。普通 WK 通过独立文件打开、取消和重选回归。OBL-034 继续承接独立文件的会话格式、正式交付及身份复核，OBL-054 和最终离线保持开放。见[F-037af 迭代](iterations/F-037af-standalone-session-source-proof.md)。

## F-037ae 有未保存标签时的关闭记录（2026-11-12）

普通 WK 已验关闭后台项时保留幸存草稿与原位置，重启重新授权后只恢复幸存标签。OBL-034 继续承接独立文件、完整窗口会话及跨重启身份。OBL-036 承接草稿正文恢复。原生滚动条、辅助技术、OBL-054 和最终离线继续跟踪。见[F-037ae 迭代](iterations/F-037ae-remove-closed-tab-with-dirty-survivors.md)。

## F-037ad 停止滚动后保存主区位置（2026-11-12）

普通 WK 已验单标签滚轮和键盘滚动停下后写入位置、重启恢复及自动定位保留原记录。OBL-034 继续承接有未保存标签时的关闭清理。原生滚动条、辅助技术、OBL-054 和最终离线继续跟踪。见[F-037ad 迭代](iterations/F-037ad-save-viewport-after-scrolling.md)。

## F-037ac 按 Markdown 内容块恢复成组标签（2026-11-12）

普通 WK 已验同目录两篇的内容块定位，跨目录同名文件用真实文件和内部授权定向验证。OBL-034 继续承接仅滚动时写入及有未保存标签时的关闭清理。原生滚动条、辅助技术、OBL-054 和最终离线继续跟踪。见[F-037ac 迭代](iterations/F-037ac-restore-group-tabs-by-markdown-block.md)。

## F-037ab 按 Markdown 内容块恢复单篇标签（2026-11-12）

普通 WK 已验单篇文档正文前插与删除后的定位。OBL-034 继续承接成组标签的位置恢复、仅滚动时写入，以及有未保存标签时的关闭清理。原生滚动条、辅助技术、OBL-054 和最终离线继续跟踪。见[F-037ab 迭代](iterations/F-037ab-restore-single-tab-by-markdown-block.md)。

## F-037aa 保存主区 Markdown 内容块锚点（2026-11-12）

普通 WK 已验主区保存块摘要及同包重启时保留记录。OBL-034 继续承接按原块及邻近块恢复、仅滚动时写入，以及有未保存标签时的关闭清理。原生滚动条、辅助技术、OBL-054 和最终离线继续跟踪。见[F-037aa 迭代](iterations/F-037aa-checkpoint-markdown-block-anchors.md)。

## F-037z 重启后恢复主窗口滚动位置（2026-11-12）

普通 WK 已验重新授权后恢复源码位置、比例回退、检查点保全，以及主动滚动后写入新位置。OBL-034 继续承接稳定内容块、仅滚动时的写入和有未保存标签时的关闭清理。原生滚动条和辅助技术的写入行为留集中验收，步骤见[F-037z 迭代](iterations/F-037z-restore-main-window-viewport.md)。OBL-054 和最终离线仍开放。

## F-037y 主窗口采集和保存滚动位置（2026-11-12）

普通 WK 已验切换干净目录标签后写入位置，以及其余标签均已保存时关闭后台标签后清理对应行。OBL-034 继续承接位置投递和视口应用、块摘要、仅滚动时的保存和仍有未保存标签时的关闭清理。OBL-054 和最终离线仍开放。见[F-037y 迭代](iterations/F-037y-main-window-viewport-checkpoint.md)。

## F-037x 会话检查点的位置格式（2026-11-12）

已验证位置格式、旧记录保全、跨进程读回、恢复校验及受控清空。OBL-034 继续承接普通窗口采集、带位置写入、单标签关闭清理及实际视口恢复。OBL-054 和最终离线仍开放。见[F-037x 迭代](iterations/F-037x-versioned-main-tab-checkpoint-positions.md)。

## F-037w Markdown 位置恢复回退实验（2026-11-12）

已验证原块、邻近块、源码位置和比例的回退顺序。OBL-034 继续承接正式位置字段、版本兼容和备份、关闭清理及窗口采纳。OBL-054 和最终离线仍开放。见[F-037w 迭代](iterations/F-037w-markdown-position-fallback.md)。

## F-037v Markdown 内容块锚点实验（2026-11-11）

已用真实解析验证前插后重新定位及重复块歧义。OBL-034 继续承接逐级回退、正式会话格式、关闭清理和窗口恢复。OBL-054 和最终离线仍开放。见[F-037v 迭代](iterations/F-037v-markdown-block-anchor-probe.md)。

## FINAL-ISSUE-010 硬链接创建后偶发无法重读原路径（开放，2027-01-01）

alpha.418 包内全量首轮，[文档服务测试](../apps/desktop/src/bun/documents/index.test.ts) 创建同名硬链接后，使用首个句柄重读原路径返回 FILE_CHANGED。隔离目录中同包定向十轮与第二次全量均通过。此前 [F-012e](iterations/F-012e-basic-code-fence-presentation.md) 也有同名用例和错误码。未确认根因，后续复现时分别核对路径及文件描述符的读取前后状态，保留现有文件身份检查。详见 [F-039am](iterations/F-039am-main-image-accounting.md)。

## FINAL-ISSUE-009 混合搜索测试首次授权偶发未取得快照（开放，2027-01-01）

alpha.417 包内第二次全量在 [search-snapshot.test.ts](../apps/desktop/src/bun/workspace/search-snapshot.test.ts) 的 isolated workspace index mixed checks 失败。子进程选择合成的 explicit.md 时未取得成功快照，原报错 Fixture picker grant missing，未进入混合搜索。选择器为模拟回执。首轮此项通过，同包原环境定向连续四次通过，使用新的隔离目录第三次全量也通过。未确定根因，保留复现信息。与原生选择器问题分开跟踪，详见 [F-039al](iterations/F-039al-shared-image-parser-budget.md)。

## FINAL-ISSUE-008 原生目录选择器提交后偶发未返回（开放，2026-11-11）

alpha.344 普通窗口用五篇合成文档夹具。首轮在系统选择器定位原目录后按 Return，窗口提示「目录更新未完成」，正常退出操作未生效。进程采样仍可见原生模态调用，根因待查。终止隔离实例后用同包复跑，定位原目录并点击 Open，五篇恢复及退出通过。集中验收用保有历史标签的合成目录，分别用 Return 和 Open 提交选择，再试取消、重选及 ⌘Q。预期选择后可恢复，取消后可重选，退出正常。见[F-037v 迭代](iterations/F-037v-markdown-block-anchor-probe.md)。

alpha.345 用同一夹具验证 Cancel、重新打开选择器、点击 Open 及 ⌘Q 退出。以 Return 确认目录的复验仍待集中验收。见[F-037w 迭代](iterations/F-037w-markdown-position-fallback.md)。

## F-037u 主区会话位置存储实验（2026-11-11）

已验隔离位置记录跨进程往返及正式检查点保全。OBL-034 继续承接正式锚点、正文变化后的逐级回退、关闭清理、窗口接入与完整会话。OBL-054 和最终离线仍开放。见[F-037u 迭代](iterations/F-037u-main-tab-position-storage-probe.md)。

## F-037t 普通窗口跨目录标签恢复（2026-11-11）

普通 WK 已验逐根重新授权并恢复跨目录标签。OBL-034 继续承接跨重启位置、草稿与完整会话。OBL-054 与最终离线保持开放。见[F-037t 迭代](iterations/F-037t-restore-tabs-across-directories.md)。

## F-037s 跨目录标签组的受保护读取（2026-11-11）

已验两根分别授权后的内部读取、同名文档和整组失败释放。OBL-034 继续承接窗口逐根授权、跨目录交付和完整会话。OBL-054 与最终离线保持开放。见[F-037s 迭代](iterations/F-037s-authorized-cross-root-recovery.md)。

## F-037r 普通窗口恢复同目录标签组（2026-11-11）

已验普通窗口 5 篇与 50 篇整组恢复，64 篇由定向用例验证。OBL-034 继续承接跨根、草稿及完整会话。OBL-054 与最终离线保持开放。见[F-037r 迭代](iterations/F-037r-restore-same-root-tab-group.md)。

## F-037q 同目录多篇内部读取（2026-11-11）

已验同目录多篇成组读取、失效收尾与成本观察。OBL-034 继续承接普通窗口的多篇传输、后台状态及完整会话。OBL-054 与最终离线保持开放。见[F-037q 迭代](iterations/F-037q-authorized-group-recovery-baseline.md)。

## F-037p 普通窗口恢复同目录两篇（2026-11-11）

普通 WK 已验两篇一并恢复、模式与固定状态、活动项、逐篇关闭及容量边界。OBL-034 继续承接更多标签、跨根、草稿、副区及完整会话。OBL-054 与最终离线保持开放。见[F-037p 迭代](iterations/F-037p-restore-two-tabs-after-folder-reauthorization.md)。

## F-037o 同目录两篇标签的受保护读取（2026-11-11）

已验同目录两篇标签的独立授权和整组交付边界。OBL-034 继续承接窗口传输与采纳、多标签、跨根、草稿、副区及完整会话。OBL-054 和最终离线保持开放。见[F-037o 迭代](iterations/F-037o-authorized-two-tab-recovery-read.md)。

## F-037n 恢复标签的显式关闭（2026-11-11）

普通 WK 已验最后一篇恢复标签关闭后清空匹配记录，并保留原记录备份。OBL-034 的多标签、跨根、草稿、副区及完整会话继续跟踪。OBL-054 与最终离线保持开放。见[F-037n 迭代](iterations/F-037n-invalidate-restored-tab-on-explicit-close.md)。

## F-037m 普通窗口重新授权恢复（2026-11-11）

普通 WK 已验单篇标签的重新授权、当前正文、固定及模式。OBL-034 继续承接恢复标签显式关闭后历史失效及完整会话。OBL-054 与最终离线继续跟踪。见[F-037m 迭代](iterations/F-037m-restore-one-tab-after-folder-reauthorization.md)。

## F-037l 单篇恢复文档的受保护读取（2026-11-11）

包内验证精确根与文件身份、失效拒绝和晚到授权释放。OBL-034 的普通窗口接入及完整恢复、OBL-054 和最终离线继续跟踪。见[F-037l 迭代](iterations/F-037l-authorized-single-tab-recovery-read.md)。

## F-037k 原生选择器新增根回执（2026-11-11）

包内已验真实新增回执，普通 WK 原生选择回归通过。OBL-034 的持久根身份、受保护读取、打开及完整恢复，OBL-054 和最终离线继续跟踪。见[F-037k 迭代](iterations/F-037k-workspace-picker-root-receipt.md)。

## F-037j 最后一篇关闭后清空本次记录（2026-11-11）

普通 WK 已验实际新发布的本窗口记录被清空，以及旧历史保留。OBL-034 的重新授权恢复、程序性清空、草稿与副区、OBL-054 和最终离线继续跟踪。见[F-037j 迭代](iterations/F-037j-invalidate-owned-checkpoint-after-last-close.md)。

## F-037i 关闭后记录剩余主区标签（2026-11-11）

普通 WK 已验非空关闭后的合格记录与取消保护。OBL-034 的最后关闭失效和完整恢复、OBL-054 及最终离线继续跟踪。见[F-037i 迭代](iterations/F-037i-record-remaining-tabs-after-close.md)。

## F-037h 主区布局变更写入会话（2026-11-11）

普通 WK 已验固定、取消固定、重排与模式变更在同一活动标签下记录。OBL-034 的显式关闭、完整恢复和 OBL-054 的命令继续跟踪，最终离线留人工。见[F-037h 迭代](iterations/F-037h-record-clean-tab-layout-changes.md)。

## F-037g 普通主区记录已保存标签组（2026-11-11）

真实 WK 已验激活后的合格标签组写入及重启保留。OBL-034 的其余状态变更、显式关闭后失效和恢复，OBL-054 的命令与最终离线继续跟踪。见[F-037g 迭代](iterations/F-037g-record-clean-tabs-after-activation.md)。

## F-037f 主区会话记录受控写入（2026-11-11）

包内已验真实目录绑定、跨进程读回及过期不覆盖。OBL-034 的正式记录触发和恢复、OBL-054 的命令与最终离线继续跟踪。见[F-037f 迭代](iterations/F-037f-guarded-main-tab-checkpoint.md)。

## F-031b 普通窗口主区布局（2026-11-11）

普通窗口已接单主区，OBL-048 的正式副区分隔线、动态原生窗口下限与最终离线仍开放。真实拖窗两包同样未观察到位移，最终用实体鼠标复查。见[F-031b 迭代](iterations/F-031b-ordinary-primary-region-shell.md)。

## FINAL-ISSUE-007：极窄高缩放时展开侧栏无宽度（开放，2026-11-11）

相同隔离配置 800 点宽、3 倍缩放，alpha.323 与 alpha.324 均显示侧栏已展开，分隔值为 0，实际只见欢迎区。正常窗口展开和宽度恢复通过。随正式窗口下限复查缩放与侧栏开合。

## F-032c 真实目录树的主副区打开（2026-11-11）

隔离 WK 已验双击、Enter、已有实例和满载回主。OBL-049 的正式路由、预览和文件树拖入继续跟踪；OBL-052 的正式副区仍开放，最终离线留人工。见[F-032c 迭代](iterations/F-032c-real-workspace-tree-region-open.md)。

## F-035p 主区标签拖入已展开副区（2026-11-11）

隔离 WK 已验反向拖入、满载拒绝、收起禁入及草稿状态。OBL-052 的正式副区、文件树入口、自然候选及最终离线仍开放。见[F-035p 迭代](iterations/F-035p-main-tab-drop-to-expanded-secondary.md)。

## F-035o 副区标题拖回主区（2026-11-11）

隔离 WK 已验拖回并激活、草稿和选区、末篇收起及无效放置。OBL-052 的正式副区、反向拖入、自然候选及最终离线仍开放。见[F-035o 迭代](iterations/F-035o-secondary-title-drop-to-main.md)。

## FINAL-ISSUE-006：真实副区拖放间歇未提交（开放，2026-11-11）

alpha.321 用桌面工具实测，个别区内及跨区拖动显示插入线或主区提示，但当次未观察到归属变化；Escape 可取消并保留原布局。另次实际鼠标重试通过。alpha.322 反向拖动也出现只显示提示的尝试；变更坐标后 66 px 路径提交，320 px 路径补一次同落点鼠标点击后提交。根因未确认。最终用实体鼠标复查连续有效/无效放置及取消。见[F-035o 迭代](iterations/F-035o-secondary-title-drop-to-main.md)。

## F-035n 真实副区标题栏排序（2026-11-11）

隔离 WK 已验鼠标、键盘、无效放置、高度及焦点。OBL-052 的跨区拖放、正式副区和自然中文候选继续跟踪，最终离线留人工。见[F-035n 迭代](iterations/F-035n-real-secondary-document-reorder.md)。

## F-035m 真实副区模式与查找（2026-11-11）

隔离 WK 已验双源码视图与编辑主区的模式、查找、移区和保存归属。OBL-052 的正式入口与自然中文候选仍开放，最终离线留人工。见[F-035m 迭代](iterations/F-035m-real-secondary-mode-search-ownership.md)。

## F-035l 真实副区分隔线（2026-11-11）

隔离 WK 已验真实分隔线鼠标与键盘、3px 命中区及文档状态。OBL-052 的正式副区、自然中文候选和实际原生窗口下限仍开放，最终离线留人工。见[F-035l 迭代](iterations/F-035l-real-secondary-document-divider.md)。

## F-035k 真实副区平铺与容量（2026-11-11）

隔离 WK 已验三档高度、两篇副区真实保存、关闭和焦点接续。OBL-052 的正式副区、分隔线操作、动态原生尺寸及自然中文候选继续跟踪，最终离线留人工。见[F-035k 迭代](iterations/F-035k-real-secondary-document-stack.md)。

## F-035j 真实文件移区实验（2026-11-11）

隔离 WK 已验移区、保存、关闭和全窗口草稿退出保护。OBL-052 的正式副区、自然中文候选及正式键盘入口仍开放，最终离线留人工。见[F-035j 迭代](iterations/F-035j-real-document-region-lab.md)。

## FINAL-ISSUE-005：取消关闭后首次撤销偶发无变化（开放，2026-11-11）

alpha.315 普通窗口首次点「继续编辑」后紧接着发送 ⌘Z，正文保留标记；随后再按一次恢复，文件未写入。alpha.314 对照一次和同一 alpha.315 重开三次均一次成功。根因未确认，最终回归用普通窗口和副区复验取消关闭、焦点恢复及首次撤销。见[F-035j 迭代](iterations/F-035j-real-document-region-lab.md)。

## F-035i 双编辑器活动草稿（2026-11-11）

合成双草稿的活动写入、独立撤销和视图保持已在真实 WK 验证。组合输入门禁已有定向自动覆盖；真实双视图自然中文候选待补验，随 OBL-052 的实际副区焦点验收承接。正式副区、键盘等价入口和最终离线仍开放。见[F-035i 迭代](iterations/F-035i-dual-active-editor-lab.md)。

## F-035h 双编辑器只读实验（2026-11-10）

隔离真实 WK 已验只读双视图与滚动锚点。OBL-052 的活动写入、实际副区和正式键盘入口仍开放，最终离线留人工。见[F-035h 迭代](iterations/F-035h-dual-readonly-editor-lab.md)。

## F-035g 编辑器折叠命令归属（2026-11-10）

按活动文档和会话路由标题、代码围栏和 Frontmatter 折叠。OBL-052 的实际双视图、焦点与正式副区仍开放，最终离线留人工。见[F-035g 迭代](iterations/F-035g-editor-folding-command-ownership.md)。

## F-035f 快速聚焦与定位归属（2026-11-10）

按活动文档及会话核对快速聚焦和正文定位。OBL-052 的标题折叠、实际多视图及正式副区仍开放，最终离线留人工。见[F-035f 迭代](iterations/F-035f-editor-location-target-ownership.md)。

## F-035e 编辑命令目标归属（2026-11-10）

源码选区、列表输入、缩进和换行调度已核对活动会话。搜索定位、快速聚焦、标题折叠和实际副区仍待承接，OBL-052 不关闭。最终离线留人工。见[F-035e 迭代](iterations/F-035e-editor-command-target-ownership.md)。

## F-035d 编辑交互检查归属（2026-11-10）

活动会话、中文候选和重读已在单编辑器真实 WK 验证。OBL-052 的真实副区与多个视图的活动规则仍开放；既有 FINAL-ISSUE-001 未因本片关闭。最终离线留人工。见[F-035d 迭代](iterations/F-035d-editor-interaction-ownership.md)。

## F-035c 编辑器交易归属（2026-11-10）

编辑交易按当前文档和会话派发，普通窗口与隔离故障窗已验。OBL-052 的真实副区、输入法活动归属、统一命令和键盘入口仍开放。最终离线留人工。见[F-035c 迭代](iterations/F-035c-editor-dispatch-ownership.md)。

## F-035b 编辑器滚动归属（2026-11-10）

像素滚动和快照的归属、失效及退回路径已验。OBL-052 的真实副区编辑器、活动上下文、统一命令和键盘入口仍开放。最终离线留人工。见[F-035b 迭代](iterations/F-035b-editor-scroll-ownership.md)。

## F-035a 编辑器视口归属（2026-11-10）

内容锚点的登记边界已验；像素滚动、CodeMirror 快照、真实副区编辑器及 OBL-052 的统一命令和键盘等价入口仍开放。最终离线留人工。见[F-035a 迭代](iterations/F-035a-document-viewport-ownership.md)。

## F-032b 主副区路由与高度实验（2026-11-10）

合成布局已验路由与高度一起更新。OBL-049、OBL-051 仍跟踪正式入口、真实文档、编辑上下文、拖放和统一命令。临时预览、收起副区已有实例的呈现和最终离线仍开放。见[F-032b 迭代](iterations/F-032b-document-region-workspace-lab.md)。

## F-032a 持久文档区域路由（2026-11-10）

隔离决策已验。OBL-049 的真实区域、统一命令、键盘入口、临时预览落点及闭合副区已有实例的显露方式仍开放。见[F-032a 迭代](iterations/F-032a-document-region-routing.md)。

## F-034d 副区动态最低高度实验（2026-11-10）

已验证合成副区按文档数更新下限；真实布局缩放分配、原生窗口下限、OBL-051 与最终离线继续跟踪。见[F-034d 迭代](iterations/F-034d-secondary-pane-minimum-height.md)。

## F-034c 副区关闭实验（2026-11-10）

合成布局已验相邻高度转移和最后一篇关闭后的收起。OBL-051 的正式文档、移区、统一命令及原生窗口尺寸仍开放；最终离线继续留人工。见[F-034c 迭代](iterations/F-034c-secondary-pane-removal.md)。

## F-034b 副区分隔线实验（2026-11-10）

隔离窗口的鼠标和键盘相邻调整、触底及 3 px 命中区已验。OBL-051 的正式文档、区域上下文与命令、原生窗口和最终离线继续跟踪。见[F-034b 迭代](iterations/F-034b-secondary-pane-divider.md)。

## F-034a 副区高度分配实验（2026-11-10）

新增分配与满载拒绝已在合成副区验证。真实区域归属、正式展开入口、分隔线调整、OBL-051 和最终离线继续跟踪。见[F-034a 迭代](iterations/F-034a-secondary-pane-height-allocation.md)。

## F-048e 独立阅读代码折叠（2026-11-10）

顶层围栏的折叠、复制和查找定位已验。嵌套容器围栏、跨窗折叠状态、换行专项及最终离线仍开放。见[F-048e 迭代](iterations/F-048e-independent-reader-code-folds.md)。

## F-040d 独立阅读标题折叠（2026-11-10）

普通阅读快照的顶层章节折叠、全文查找自动展开和高亮已验。嵌套容器标题、跨窗、大纲、围栏自身折叠及最终离线继续跟踪。见[F-040d 迭代](iterations/F-040d-independent-reader-heading-folds.md)。

## F-040c 阅读查找可见范围（2026-11-10）

内部 Worker 可按可见区间返回高亮，全文计数保持。正式折叠、查找定位与可见位置测量由 F-040d 承接。见[F-040c 迭代](iterations/F-040c-reader-search-visible-ranges.md)。

## F-040b 独立阅读章节投影（2026-11-10）

已验证独立阅读实际块的顶层章节范围。正文显隐、查找定位与高亮、大纲和跨窗状态仍待承接，最终离线照旧。见[F-040b 迭代](iterations/F-040b-prepare-reader-heading-folds.md)。

## F-038c 全屏重启侧栏回归（2026-11-10）

无保存偏好时的全屏重启侧栏偏差已修正，显式偏好保持。OBL-055 的完整全屏回归、绿钮退出、副区、动画布局与最终离线继续跟踪。见[F-038c 迭代](iterations/F-038c-fullscreen-restore-regression.md)。

## F-039b 非活动标签图片呈现释放（2026-11-10）

已验证切走释放状态持有的图片装饰，切回可重新显示。OBL-024 的完整配额、LRU、堆观测及可见副区保护继续跟踪。见[F-039b 迭代](iterations/F-039b-release-inactive-image-decorations.md)。

## F-023b 未知代码围栏回归（2026-11-10）

四波浪线样本的正式编辑、源码和独立阅读已验。OBL-032 的其余围栏和 HTML 边界继续跟踪。桌面工具在带格式编辑区设置文本选区曾偏移，未保存且可撤销；普通键盘路径成功。最终集中复核时区分工具和编辑器行为，见[F-023b 迭代](iterations/F-023b-unknown-fence-roundtrip.md)。

## F-037e 跨进程会话候选演练（2026-11-10）

已验证同名目录重新授权后仅为未替换文件生成候选。OBL-034 的正式会话保存和恢复、OBL-054 及最终离线继续跟踪。见[F-037e 迭代](iterations/F-037e-probe-main-tab-session-recovery.md)。

## F-037d 主区标签来源核对（2026-11-10）

已验证已保存标签与实际目录授权的绑定。OBL-034 的跨进程恢复链路与正式会话入口、OBL-054、最终离线继续跟踪。见[F-037d 迭代](iterations/F-037d-bind-main-tab-session-metadata.md)。

## F-037c 已保存主区标签采集（2026-11-10）

已验证有界内存采集及票据失效。OBL-034 的目录来源和正式会话保存恢复、OBL-054、最终离线继续跟踪。见[F-037c 迭代](iterations/F-037c-capture-clean-primary-tabs.md)。

## F-037b 重新授权后的主区标签候选（2026-11-10）

已验证当前已授权目录、扫描代际与文件身份的内部候选。OBL-034 的正式会话接入与恢复、OBL-054、最终离线继续跟踪。见[F-037b 迭代](iterations/F-037b-reauthorized-main-tab-candidates.md)。

## F-037a 主区会话元数据（2026-11-10）

隔离实验已验证跨进程元数据和版本保护。OBL-034 的正式会话、身份与授权，OBL-054 的命令接入，以及最终离线继续跟踪。见[F-037a 迭代](iterations/F-037a-main-tab-session-metadata-probe.md)。

## F-038b 主窗全屏命令（2026-11-10）

正式 WK 已代验主窗命令面板全屏往返和前台阅读窗原生快捷键。OBL-055 已接入主窗命令入口，完整义务、主副区联动和最终离线继续跟踪。见[F-038b 迭代](iterations/F-038b-main-window-fullscreen-command.md)。

## F-038a 普通主窗原生全屏（2026-11-10）

正式 WK 已代验原生全屏往返、草稿、选区和侧栏恢复。动画开销、副区、完整命令接入 OBL-055、会话恢复和最终离线继续跟踪。见[F-038a 迭代](iterations/F-038a-native-primary-full-screen.md)。

## F-036d 主区标签跨组拖放（2026-11-10）

正式 WK 已验固定、取消固定和组内移动的键盘组合。alpha.284 连续拖放故障已在 alpha.286 由用户用实体鼠标复验四步通过。OBL-053、完整会话恢复和最终离线继续跟踪。见[F-036d 迭代](iterations/F-036d-primary-tab-move-between-groups.md)。

## F-029c 文件树展开状态（2026-11-10）

正式 WK 已代验重授权后恢复同名根各自的展开与折叠，以及折叠后立即正常退出。OBL-033、OBL-040 的平台持久授权、最近工作区组合、完整会话恢复和最终离线继续跟踪。见[F-029c 迭代](iterations/F-029c-restore-directory-expansion.md)。

## F-029b 上次工作区目录（2026-11-10）

根名册和重启后待授权入口已在正式 WK 验证。OBL-033、OBL-040 的平台持久授权、树展开、最近工作区组合与完整恢复继续跟踪，最终离线留人工。见[F-029b 迭代](iterations/F-029b-workspace-root-roster.md)。

## F-036c 主区标签组内排序（2026-11-10）

当前窗口的组内排序键盘路径已在正式 WK 验证，用户实体鼠标补验通过。OBL-053、跨组改变固定状态和会话恢复继续跟踪。见[F-036c 迭代](iterations/F-036c-primary-tab-order-within-group.md)。

## F-030b 普通主窗双模式（2026-11-07）

当前主区的持久文档仅在编辑和源码之间切换，阅读从独立窗入口打开。普通 WK 已验两标签模式、选区、位置、关闭和退出。OBL-047 的副区、跨窗生命周期及完整位置衔接，预览、会话恢复和最终离线继续跟踪。见[F-030b 迭代](iterations/F-030b-main-window-editing-and-source.md)。

## F-022g 独立阅读窗未保存图片（2026-11-07）

编辑和源码草稿已验本地授权图片、越界占位及快照隔离。OBL-010、OBL-031 的更多图片、按视口加载和其他资源边界继续跟踪。OBL-029 的外观与恢复、主窗双模式迁移以及最终离线仍开放。见[F-022g 迭代](iterations/F-022g-authorized-images-in-unsaved-reader.md)。

## F-022f 独立阅读窗较大图片（2026-11-07）

已保存快照的前两处本地图片已验每张最多 8 MiB，共用 24 MiB 逻辑预算。更多图片、按视口读取、未保存图片授权及其他资源边界继续跟踪。OBL-010、OBL-031 和最终离线仍开放。见[F-022f 迭代](iterations/F-022f-larger-authorized-images-in-independent-reader.md)。

## F-022e 独立阅读窗双图（2026-11-07）

已保存快照已验前两处本地图片和聚合预算。大图、更多图片、按视口读取及未保存图片授权继续跟踪，OBL-010、OBL-031 和最终离线仍开放。见[F-022e 迭代](iterations/F-022e-two-authorized-images-in-independent-reader.md)。

## F-021h 独立阅读窗未保存快照（2026-11-07）

普通窗口已验一次性未保存正文及 1 MiB 实际往返。OBL-029 的恢复、外观组合与最终离线继续跟踪。未保存图片授权、主窗双模式迁移、实时同步和预览保持开放。见[F-021h 迭代](iterations/F-021h-open-current-buffer-in-independent-reader.md)。

## F-053b / F-022d 图片接入（2026-11-07）

工作区编辑模式已接单张位图写入和一次撤销。拖入、独立文件的资产写权限及目录模板继续跟踪。独立阅读窗已接首张授权图片，多图及更大图片保持开放。OBL-010、OBL-031 与最终离线继续跟踪。见[F-053b 迭代](iterations/F-053b-publish-pasted-raster-image.md)和[F-022d 迭代](iterations/F-022d-one-authorized-image-in-independent-reader.md)。

## F-039a 普通 WK 多标签观察（2026-11-07）

1、5 标签实测及现有解析诊断已记录。OBL-024 的 WebKit 资源归因、分类配额、总上限和回收仍待承接。F-072 和副区的可见文档保护保持开放。见[F-039a 迭代](iterations/F-039a-observe-wk-inactive-tab-resources.md)。

## F-056a / F-053a 剪贴板（2026-11-07）

独立阅读选区已验，编辑与源码模式复制边界继续跟踪。位图已验隔离入站，正式授权、排他写入、编辑事务和拖入保持开放。见[F-056a 迭代](iterations/F-056a-copy-independent-reading-selection.md)和[F-053a 迭代](iterations/F-053a-paste-single-raster-image.md)。

## F-036b 最近主区标签切换（2026-11-07）

当前主区的 Control+Tab 已验。OBL-053 仍跟踪标签排序及其他消费者的键盘路径，最近使用顺序跨重启恢复由 F-037 承接。见[F-036b 迭代](iterations/F-036b-recent-primary-tab-switch.md)。

## F-036a 固定主区标签（2026-11-07）

固定与取消固定已通过统一命令和键盘命令面板验证。OBL-053 的排序和其他消费者键盘路径继续跟踪。见[F-036a 迭代](iterations/F-036a-pin-primary-document-tabs.md)。

## F-069a 多标签基线（2026-11-07）

已记录包内 Bun 源控制器的多标签数据。F-039 / OBL-024 的真实 WK 视图、资源归因和缓存回收仍待承接。见[F-069a 迭代](iterations/F-069a-multitab-performance-baseline.md)。

## F-041e 独立阅读窗查找（2026-11-07）

已验独立子窗的可见正文查找。OBL-056 继续跟踪跨窗口条件及最近项，F-041d 的冻结候选与最终离线保持开放。见[F-041e 迭代](iterations/F-041e-independent-reading-find.md)。

## F-048d 独立阅读窗复制代码（2026-11-07）

已验独立窗代码正文复制，沿用 F-048a 的语义。父项围栏折叠、高亮与行号、最终离线继续跟踪。见[F-048d 迭代](iterations/F-048d-independent-reading-code-copy.md)。

## F-021g 独立阅读窗主题（2026-11-07）

已验独立窗内置主题切换与正文位置。OBL-029 的 App 外观组合、恢复和最终离线继续跟踪。见[F-021g 迭代](iterations/F-021g-independent-reading-themes.md)。

## F-021f 独立阅读窗正式入口（2026-11-07）

普通启动已支持一次性打开已保存版本。OBL-029 的独立窗主题切换、F-030 主窗模式迁移、未保存同步、恢复及最终离线保持开放。见[F-021f 迭代](iterations/F-021f-open-saved-reading-window.md)。

## F-021e 阅读快照容量（2026-11-07）

现有 1 MiB 文档上限已在独立阅读实验入口实测，OBL-029 的主题迁移保持开放。正式入口、未保存同步及最终离线另行承接。见[F-021e 迭代](iterations/F-021e-full-size-reading-snapshot.md)。

## F-066b 私有检查点排他发布（2026-11-07）

隔离验证已完成。OBL-036 仍承接真实草稿写入、整理、关闭及恢复。OBL-034、OBL-065、OBL-067 按原责任跟踪。见[F-066b 迭代](iterations/F-066b-private-checkpoint-publication.md)。

## F-021d 已保存快照投递实验（2026-11-06）

alpha.263 已验证现有授权内的已保存快照与单向投递。OBL-029 仍承接主题迁移，完整正文容量、正式入口、未保存同步及最终离线待后续。见[F-021d 迭代](iterations/F-021d-saved-reading-snapshot-probe.md)。

## F-021c 独立阅读窗口实验（2026-11-06）

alpha.262 已验合成文档只读窗口、原生关闭和主窗退出保护。OBL-029 的阅读主题迁移、真实正文来源、跨窗命令及最终离线仍由各责任项承接。见[F-021c 迭代](iterations/F-021c-isolated-reading-window-probe.md)。

## F-031a 主副区布局实验（2026-11-06）

alpha.258 已验隔离分栏和键盘等价操作，用户确认实体鼠标拖动生效。OBL-048 的正式文档工作区入口与上下文仍待承接。副区展开专项、原生窗口最小尺寸和最终离线开放。见[F-031a 迭代](iterations/F-031a-primary-secondary-layout-probe.md)。

## F-066a 草稿日志隔离实验（2026-11-06）

隔离实验验证独立版本与未来版本拒绝。OBL-036 的正式恢复存储、幂等迁移与备份提交仍待承接。跨重启身份、保存和放弃失效依旧由原责任项跟踪。见[F-066a 迭代](iterations/F-066a-recovery-journal-probe.md)。

## F-064bs 当前窗口筛选选项（2026-11-06）

alpha.257 已验混合范围的筛选选项及命中定位，部分承接 OBL-006。OBL-006、OBL-018、OBL-026、OBL-035 继续开放，后台索引、自动配额和最终离线留后续。见[F-064bs 迭代](iterations/F-064bs-pick-filters-in-larger-windows.md)。

## F-064br 缩小当前窗口的正文搜索范围（2026-11-06）

alpha.256 已验混合范围的有界筛选、去重和定位，部分承接 OBL-006。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。混合筛选下拉框、索引调度、自动配额及最终离线继续登记。见[F-064br 迭代](iterations/F-064br-filter-larger-window-search.md)。

## F-064bq 按目标路径核验独立文档命中（2026-11-06）

alpha.255 已验独立路径定位和重复覆盖检查，部分承接 OBL-006。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。混合范围筛选、后台调度、自动配额及最终离线继续登记。见[F-064bq 迭代](iterations/F-064bq-locate-retained-standalone-search-entry.md)。

## FINAL-ISSUE-004：解析树状态前置断言间歇失败（开放，2026-11-06）

alpha.255 首轮全量中，`source-indentation.test.ts:116` 的初始 `syntaxTreeAvailable` 返回 true，断言预期 false，因而该次未执行其后的缩进计划验证。[F-045e](iterations/F-045e-task-list-indentation.md) 已记录相同现象。未改编辑器代码、测试或时限。单项串行三次及随后串行全量中该项通过。根因待查，保留首轮及复跑记录，最终一起复核。

## F-064bp 在筛选下拉框中选择大目录范围（2026-11-06）

alpha.254 已验单根大目录筛选选项。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。独立文档定位、混合范围、索引调度、自动配额和最终离线继续登记。见[F-064bp 迭代](iterations/F-064bp-pick-filters-in-larger-folders.md)。

## F-064bo 缩小单个大目录的正文搜索范围（2026-11-06）

alpha.253 已验证有界单根筛选、范围失效和定位，部分承接 OBL-006。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。筛选下拉框、混合范围、索引调度、自动配额和最终离线继续登记。见[F-064bo 迭代](iterations/F-064bo-filter-larger-single-root-search.md)。

## F-064bn 按目标条目核验正文命中（2026-11-06）

alpha.251 已验证按目标定位的授权边界，部分承接 OBL-006。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。大目录筛选、索引调度、自动配额和最终离线继续登记。见[F-064bn 迭代](iterations/F-064bn-locate-one-search-entry.md)。

## F-064bm 接续窗口正文搜索（2026-11-06）

alpha.250 已验证普通窗口流式查询的有界接续，部分承接 OBL-018。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。索引后台调度、自动配额、跨根及最终离线继续登记。见[F-064bm 迭代](iterations/F-064bm-latest-window-search-query.md)。

## F-064bl 索引候选查询成本对照（2026-11-06）

两批包形态对照通过，继续沿用 alpha.248 与普通直接搜索。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。下一片先承接查询取消与接续。见[F-064bl 迭代](iterations/F-064bl-index-candidate-search-cost.md)。

## F-064bk 为已观察的工作区更新索引（2026-11-06）

alpha.248 已验证单根的工作区显式更新与补齐清单。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。普通窗口接入、跨根、未保存覆盖、调度、自动配额和最终离线继续承接。见[F-064bk 迭代](iterations/F-064bk-refresh-observed-workspace-index.md)。

## F-064bj 补齐落后一代的索引清单（2026-11-06）

alpha.247 已验证原生恰好领先一代且名册完全匹配时可显式恢复清单。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。工作区更新接入、其他失配状态、跨根、未保存覆盖、自动配额及最终离线继续承接。见[F-064bj 迭代](iterations/F-064bj-reconcile-active-index-catalog.md)。

## F-064bi 更新同范围的现有索引（2026-11-06）

alpha.246 已验证同范围有界更新。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。代数不一致后的恢复、工作区更新接入、跨根、未保存覆盖、自动配额及最终离线继续承接。见[F-064bi 迭代](iterations/F-064bi-refresh-active-index.md)。

## F-064bh 为已观察的工作区建索引（2026-11-06）

alpha.245 已验证单根磁盘名册的工作区授权接入。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。持久增量、跨根接入、未保存覆盖、遗留租约、自动配额及最终离线继续承接。见[F-064bh 迭代](iterations/F-064bh-prepare-observed-workspace-index.md)。

## F-064bg 空槽建索引与名册核验（2026-11-06）

alpha.244 已验证内部空槽建索引。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。工作区授权接入、持久增量、遗留租约、自动配额及最终离线继续承接。见[F-064bg 迭代](iterations/F-064bg-prepare-cold-index-cache.md)。

## F-064bf 释放已收尾的索引槽（2026-11-06）

alpha.243 已验证空槽释放及显式复用。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接工作区建索引、持久增量、遗留租约、自动配额及最终离线。见[F-064bf 迭代](iterations/F-064bf-release-finalized-index-slot.md)。

## F-064be 按序清理索引收尾旁车（2026-11-06）

alpha.242 已验证按序清理单份旁车及同选择重试。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接最后释放、槽位复用、遗留租约、自动配额及最终离线。见[F-064be 迭代](iterations/F-064be-index-reclaim-remove-sidecar.md)。

## F-064bd 持久记录索引槽收尾状态（2026-11-06）

alpha.241 已验证固定 v4 收尾清单及跨进程复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接旁车清理、槽位最终释放、遗留租约、自动配额及最终离线。见[F-064bd 迭代](iterations/F-064bd-index-reclaim-finalizing-catalog.md)。

## F-064bc 移除已确认的空待回收目录（2026-11-06）

alpha.240 已验证隔离空目录移除及精确缺失重试。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接固定清单收尾状态、控制记录清除、遗留租约、自动配额及最终离线。见[F-064bc 迭代](iterations/F-064bc-remove-confirmed-empty-index-directory.md)。

## F-064bb 待回收索引空目录确认（2026-11-06）

alpha.239 已验证空目录确认记录及跨进程复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接空目录移除、控制记录收尾、遗留租约、自动配额及最终离线。见[F-064bb 迭代](iterations/F-064bb-staged-index-empty-confirmation.md)。

## F-064ba 显式清理单个待回收索引成员（2026-11-06）

alpha.238 已验证单成员显式清理及同序号复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接空目录持久确认、最终槽收尾、遗留租约、自动配额及最终离线。见[F-064ba 迭代](iterations/F-064ba-staged-index-remove-one-member.md)。

## F-064az 待回收索引缺失成员审计（2026-11-06）

alpha.237 已验证待回收历史名册与现存子集的只读审计。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接显式删除、最终槽收尾、遗留租约、自动配额及离线。见[F-064az 迭代](iterations/F-064az-staged-index-purge-progress-audit.md)。

## F-064ay 待回收索引文件名册（2026-11-06）

alpha.236 已验证固定文件名册、跨进程复核与占用加账。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接部分缺失审计、遗留租约、实际回收、自动配额及最终离线。见[F-064ay 迭代](iterations/F-064ay-staged-index-purge-roster.md)。

## F-064ax 待回收索引占用统计（2026-11-06）

alpha.234 已验证待回收逻辑占用及错误边界。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接删除名册、遗留租约、自动配额、实际回收及最终离线。见[F-064ax 迭代](iterations/F-064ax-staged-index-cache-footprint.md)。

## F-064aw 退役索引移入待回收位置（2026-11-06）

alpha.233 已验证内部排他移动及跨进程位置复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接暂存占用、删除名册、遗留租约、撤权接入及最终离线。见[F-064aw 迭代](iterations/F-064aw-retired-index-stage.md)。

## F-064av 退役索引回收准备记录（2026-11-06）

alpha.232 已验证 v3 准备记录及跨进程复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接待回收位置、遗留租约、实际回收、配额与最终离线。见[F-064av 迭代](iterations/F-064av-retired-index-reclaim-intent.md)。

## F-064au 退役索引排他移动实验（2026-11-06）

alpha.231 的隔离实验验证目录身份及文件守恒。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接持久准备记录、中断恢复、实际回收、配额及最终离线。见[F-064au 迭代](iterations/F-064au-retired-index-exclusive-stage-probe.md)。

## F-064at 退役索引回收预检（2026-11-06）

alpha.231 已验证只读核对原生格式与名册。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。待承接实际回收、中断恢复、持久接入、配额及最终离线。见[F-064at 迭代](iterations/F-064at-retired-index-reclaim-preflight.md)。

## F-064as 退役索引文件身份摘要（2026-11-06）

alpha.230 已验证有界元数据摘要。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。回收前检查、持久接入、实际回收、配额及最终离线继续承接。见[F-064as 迭代](iterations/F-064as-retired-index-inventory-seal.md)。

## F-064ar 私有索引逻辑退役（2026-11-06）

alpha.229 已验证逻辑退役和跨进程拒绝。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。撤权接线、文件身份、回收、写入与最终离线继续承接。见[F-064ar 迭代](iterations/F-064ar-retire-private-index-cache.md)。

## F-064aq 观察与预算只读查询（2026-11-06）

alpha.228 已验证内部观察和预算消费。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。显式退役、正式接入、持久写入、配额和最终离线继续承接。见[F-064aq 迭代](iterations/F-064aq-observed-budgeted-index-search.md)。

## F-064ap 工作区观察失效信号（2026-11-06）

alpha.227 已验证当前观察回执对旧凭据的失效。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。内部消费、正式接入、持久写入、撤权及最终离线继续承接。见[F-064ap 迭代](iterations/F-064ap-workspace-watch-invalidation-hint.md)。

## F-064ao 只读缓存逻辑字节准入（2026-11-06）

alpha.226 已验现有缓存只读准入。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。默认预算、总量与淘汰、写入及撤权处置、最终离线继续承接。见[F-064ao 迭代](iterations/F-064ao-index-read-byte-admission.md)。

## F-064an 直接正文总量扩展（2026-11-06）

alpha.225 已验证普通查询 128 KiB 边界，单文件、原生限额及授权保持。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。持久接入、缓存准入与撤权、最终离线继续承接。见[F-064an 迭代](iterations/F-064an-direct-search-128-kib.md)。

## F-064am 直接正文搜索覆盖扩展（2026-11-06）

alpha.224 已通过 32/33 篇真实 WK 代验。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。字节扩展、持久接入、配额、撤权及最终离线继续承接。见[F-064am 迭代](iterations/F-064am-direct-search-32-documents.md)。

## F-064al 搜索容量分离（2026-11-06）

alpha.223 已验证原有上限及预算分离。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。直接覆盖扩展、持久索引接入及最终离线继续承接。见[F-064al 迭代](iterations/F-064al-separate-content-search-budgets.md)。

## F-064ak 授权查询成本对照（2026-11-06）

沿用 alpha.222 的两批有界成本对照通过。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。直接容量扩展、正式持久接入、配额、撤权处置及最终离线继续承接。见[F-064ak 迭代](iterations/F-064ak-authorized-search-cost-comparison.md)。

## F-064aj 内部工作区严格只读查询（2026-11-06）

alpha.222 已验有界内部授权查询、取消和终态复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。成本、正式接入、撤权处置、配额及最终离线继续承接。见[F-064aj 迭代](iterations/F-064aj-trusted-workspace-readonly-index.md)。

## F-064ai 原生索引正文名册核对（2026-11-06）

alpha.221 已验证同代失配、原生边界与实际包内核对。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。正式接入、撤权处置、配额及最终离线继续承接。见[F-064ai 迭代](iterations/F-064ai-verify-native-index-roster.md)。

## F-064ah 私有索引同名册只读重开（2026-11-06）

alpha.220 已验证清单预检和内部只读重开。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。原生实际正文核对、撤权处置、配额及最终离线继续承接。见[F-064ah 迭代](iterations/F-064ah-exact-index-readonly-reopen.md)。

## F-064ag 授权正文与私有索引连验（2026-11-06）

alpha.219 包内资源已用合成夹具连验快照和持久索引。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。正式接入、撤权处置、容量和重建及最终离线继续承接。见[F-064ag 迭代](iterations/F-064ag-authorized-private-index-integration.md)。

## F-064af 单根索引正文快照（2026-11-06）

alpha.219 已验证有界正文快照与文件身份，未写入缓存。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。缓存接入、撤权处置、配额与最终离线继续承接。见[F-064af 迭代](iterations/F-064af-single-root-index-rows.md)。

## F-064ae 单根索引范围身份（2026-11-06）

alpha.218 已验证单根范围键与当次授权复核。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。正文快照、撤权后的缓存处置、配额及正式接入和最终离线继续承接。见[F-064ae 迭代](iterations/F-064ae-single-root-index-scope.md)。

## F-064ad 私有索引槽占用统计（2026-11-06）

alpha.217 已验证有界逻辑字节统计。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。容量配额、淘汰、授权撤销、正式接入及最终离线继续承接。见[F-064ad 迭代](iterations/F-064ad-private-index-cache-footprint.md)。

## F-064ac 私有索引缓存槽（2026-11-06）

alpha.216 已验证隔离 App 数据中的私有槽和原生复用。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。容量观测、配额、授权撤销、正式接入及最终离线继续承接。见[F-064ac 迭代](iterations/F-064ac-private-app-index-cache-slot.md)。

## F-064ab 窗口流式正文片段（2026-11-06）

alpha.215 已验证有界流式展示、取消和终态定位。OBL-006、OBL-018、OBL-026、OBL-035 继续开放，持久增量、容量与虚拟化及最终离线继续承接。见[F-064ab 迭代](iterations/F-064ab-stream-window-search-previews.md)。

## F-064aa 窗口正文搜索进度协议（2026-11-06）

alpha.213 已验证逐篇进度的传输与取消。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。暂定结果展示、持久增量及最终离线继续承接。见[F-064aa 迭代](iterations/F-064aa-window-search-progress-transport.md)。

## F-064z 有界搜索逐文件进度（2026-11-06）

alpha.212 已验证内部进度与取消。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。窗口传输和暂定结果、持久增量及最终离线继续承接。见[F-064z 迭代](iterations/F-064z-bounded-per-file-search-progress.md)。

## F-064y 按文件显示命中片段（2026-11-06）

alpha.211 已验证分组片段和未保存整组覆盖。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。流式进度、持久增量与最终离线继续承接。见[F-064y 迭代](iterations/F-064y-group-content-search-fragments.md)。

## F-064x 目录命中重开（2026-11-06）

alpha.210 已验证关闭的目录文档从命中重开。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。按文件显示上下文、流式结果及持久增量由后续承接。见[F-064x 迭代](iterations/F-064x-reopen-retained-directory-search-result.md)。

## F-064w 当前窗口正文搜索（2026-11-06）

alpha.209 已验证窗口混合查询、未保存覆盖和独立文件定位。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。普通目录派生标签关闭后的定位由 F-064x 承接，持久增量、流式结果与最终离线继续登记。见[F-064w 迭代](iterations/F-064w-window-content-search-with-standalone.md)。

## F-064v 混合查询与独立文件定位传输（2026-11-06）

alpha.208 已验证混合查询和独立文件定位 RPC。OBL-006、OBL-018、OBL-026、OBL-035 继续开放，普通窗口入口由下一片接入。见[F-064v 迭代](iterations/F-064v-mixed-content-search-transport.md)。

## F-064u 独立文件定位准备（2026-11-06）

alpha.207 已验证内部保留句柄定位准备。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。混合查询与定位的传输、窗口入口由后续切片承接。见[F-064u 迭代](iterations/F-064u-prepare-retained-search-location.md)。

## F-064t 有界混合查询（2026-11-06）

alpha.206 已验证内部目录与独立文件混合查询。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。独立文件定位、查询传输与窗口接入由后续切片承接。见[F-064t 迭代](iterations/F-064t-bounded-mixed-workspace-search.md)。

## F-064s 独立文件授权快照（2026-11-06）

alpha.205 已验证原授权的有界只读快照。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。混合查询、普通窗口入口和定位由后续切片承接。见[F-064s 迭代](iterations/F-064s-retained-standalone-search-snapshot.md)。

## F-064r 有界直接匹配（2026-11-06）

alpha.204 已验证普通窗口直接匹配和原生同义性。OBL-006、OBL-018、OBL-026、OBL-035 继续开放。原生持久增量路线、顶层独立文件和最终离线继续承接。见[F-064r 迭代](iterations/F-064r-direct-bounded-window-search.md)。

## F-064q 有界成本对照（2026-11-06）

alpha.203 资源上的两批对照已核验同义命中。OBL-006、OBL-018、OBL-026、OBL-035 均继续开放。此次性能对照只覆盖已读取的固定小快照。见[F-064q 迭代](iterations/F-064q-bounded-search-cost-comparison.md)。

## F-064p 隔离持久索引复用有限通过（2026-11-06）

alpha.203 包内已验证私有槽、清单代数和有界复用。OBL-006、OBL-018、OBL-026、OBL-035 保持开放。默认缓存归属、授权撤销、容量和 schema 生命周期仍由 F-064 承接。见[F-064p 迭代](iterations/F-064p-bounded-index-reuse.md)。

## F-064o 窗口多文件夹搜索有限通过（2026-11-06）

alpha.202 已验证多文件夹覆盖、根归属、未保存正文与定位。OBL-006、OBL-018、OBL-026、OBL-035 继续由 F-064 承接，顶层独立文件、完整调度、持久缓存与 schema 仍开放。见[F-064o 迭代](iterations/F-064o-window-folder-content-search.md)。

## F-064n 多根传输有限通过（2026-11-06）

alpha.201 包内已验证多根协议、取消、窗口退出边界及正式原生搜索，真实 WK 回归单根。OBL-006、OBL-018、OBL-026、OBL-035 继续由 F-064 承接。见[F-064n 迭代](iterations/F-064n-multi-root-search-transport.md)。

## F-064m 内部多根查询有限通过（2026-11-06）

alpha.200 包内已验证多根授权、共享预算及取消后清理，真实 WK 回归单根。OBL-006、OBL-018、OBL-026、OBL-035 继续由 F-064 承接，尚待跨根入口、完整调度、持久缓存与 schema 验收。见[F-064m 迭代](iterations/F-064m-bounded-multi-root-content-search.md)。

## F-064l 根选择有限通过（2026-11-06）

alpha.199 已验证同名根区分和单根查询。选择仅复用当前授权，跨根调度与持久索引生命周期仍由 F-064 后续承接。OBL-006、OBL-018、OBL-026、OBL-035 继续开放，离线留最终人工。见[F-064l 迭代](iterations/F-064l-content-search-root-selector.md)。

## F-064k 路径筛选有限通过（2026-11-06）

alpha.198 已通过路径包含、排除与同名结果区分的真实 WK 代验。筛选条件只比较当前授权根内的相对路径。OBL-006、OBL-018、OBL-026、OBL-035 仍由 F-064 承接，最终离线留待人工。见[F-064k 迭代](iterations/F-064k-content-search-path-filters.md)。

## F-064j 文件名筛选有限通过（2026-11-06）

alpha.197 已通过单根真实 WK 代验。筛选只缩小当次授权查询范围。OBL-006、OBL-018、OBL-026、OBL-035 仍由 F-064 承接，完整受控服务、调度、持久缓存及 schema 继续开放。见[F-064j 迭代](iterations/F-064j-content-search-file-filter.md)。

## F-064i 单文件夹命中定位有限通过（2026-11-06）

alpha.196 已经真实 WK 受托代验和独立复核。当前搜索在授权文件夹内核对命中文档版本，取消及未采用授权有清理路径。OBL-006、OBL-018、OBL-026、OBL-035 仍由 F-064 承接。完整受控服务、调度、持久缓存及 schema 生命周期继续开放，离线验证留最终人工。见[F-064i 迭代](iterations/F-064i-open-content-search-result.md)。

## F-059b 完整目录有限通过（2026-10-18）

最终独立Spec与交叉Standards均0必要有限阻断，主线批准有限非离线受托代验通过；下段“待复核”为历史实测收据，不关闭未测边界，Git待执行。

[唯一迭代](iterations/F-059b-trash-directory.md)alpha186已完成自建目录真实WK有限代验，待最终独立复核，不冒用户亲验或完整父完成。逐篇dirty取消/先保存/子树与根成功、未显示资产字节/链接本体/外部哨兵、无关选区undo及正常退出已核，两个目录可从系统Trash恢复。无既有OBL主责；自然IME/真实OS拒绝或未知/跨卷/敌对别名并发及完整父/后续区域消费者继续保持。`F-059b-offline-final`留最终人工，不执行断网；所有冻结、专项及FINAL001002003保持。

## F-059a 单文件废纸篓有限通过（2026-10-18）

独立最终 Spec 及交叉 Standards 均0必要有限阻断，主线已批准有限非离线受托代验通过；下段保留实测时待批准收据，未测项和父义务保持，Git待执行。

[唯一迭代](iterations/F-059a-trash-markdown-file.md)alpha185 当前授权单个 Markdown 移入系统废纸篓已完成有限真实 WK 受托代验，待独立最终复核与主线批准，非用户亲验、未 Git。取消/先保存取消、dirty 放弃后明确磁盘确认、只读与独立文件、无关文档源码/选区/撤销、浅深及正常退出已核；三份自建 Trash 物料可恢复，四 SHA 与 baseline 一致。Tab+Return 关闭但未移动的观察不冒键盘确认通过。无既有 OBL 主责，不关闭其他 ID。完整目录及资产影响清单、后续区域消费者继续归 F-059；异常恢复不绕过 F-028/F-066。`F-059a-offline-final`留最终人工，不断网。真实 unknown/OS NO/别名并发/自然IME未测；FINAL001002003、阅读子窗、冻结和专项边界保持。

## F-062a 持久最近文档有限通过（2026-10-18）

独立最终Spec及交叉Standards均0必要有限阻断，主线已批准有限非离线受托代验通过；下段是实测时待批准收据，未测项和父义务保持，Git待执行。

[唯一迭代](iterations/F-062a-recent-documents.md)alpha184当前主区20条持久MRU、当前授权集合过滤、Quick Open空态/同分已完成有限真实WK受托代验，待独立最终复核与主线批准，非用户亲验、未Git。已核普通保存保持ID/rank、重启显式授权恢复、关闭标签/移出根不清历史及浅深/正常退出；本片无既有OBL主承接项，不新增虚假claim或关闭其他ID。完整F-062/F-063、F-029根授权恢复、后续区域/可靠重命名消费者仍开放。`F-062a-offline-final`留最终人工，不执行断网。新建/复制MRU、自然IME、真实OS持久失败、非受控fullreload及极端实际大树未实测；设置叠加Quick、操作未生效与IMK stderr留唯一不归因，FINAL001002003、阅读子窗、冻结与专项保持。

## F-058b 普通 dirty 两版本复制有限通过（2026-10-18）

[唯一迭代](iterations/F-058b-duplicate-buffer-document.md)alpha180普通未保存文档显式选择当前内存或已确认磁盘版本复制，经有限真实WK受托代验及最终独立两轴复核，主线批准通过，非用户亲验。只读dirty组合、真实1MiB桥接、自然IME/跨卷等未验。无既有 OBL 主责，不关闭或迁移 ID；conflicted/failed/missing/恢复等复制余项继续归 F-058 后续切片，F-028/F-066 消费者保留，F-028c 不绕过。`F-058b-offline-final`留最终人工、不在本轮断网；完整父及 FINAL001002003、阅读子窗、冻结和专项保持。

## FINAL-ISSUE-003：权限元数据通知测试偶发缺失（开放，2026-10-18）

F-058a冻结全量一次在`write-capability.test.ts`的metadata event fences用例收到空hints，未证明与本片无关，不归旧：`/tmp/f058a-source-tests-final.log`保留原失败。主线整文件6/0、独立整文件6/0、单例连续10次及documents组合130/0均未复现；同冻结源码完整复跑1647/1，仅既有FINAL002失败。按用户允许偶发问题最终集中处理，本项记录而不猜修、不放宽测试；不能以重跑通过关闭。最终需复核通知启动/取消与权限探测的真实交错，确认是否产品或测试时序问题；无稳定红前不作根因结论，不执行离线操作。

## F-058a 有限片通过与保留责任（2026-10-18）

[唯一迭代](iterations/F-058a-duplicate-disk-document.md)alpha178已完成已打开clean文档磁盘原字节复制的有限真实WK受托Agent代验，非用户亲验；独立最终Spec33/184、前端Standards37/305均0必要有限非离线验收阻断，主线批准本片通过，Git待执行。原五SHA不变、两副本逐字节同源，源身份/选区/历史、只读独立源及显式授权目标、其他dirty、取消/浅深/正常退出已核。本片没有既有 OBL 主承接项，不关闭其他 ID；dirty/冲突/恢复等版本选择留 F-058b，F-028/F-066消费者及完整父 F-058 保持开放。`F-058a-offline-final` 留最终人工，不断网；跨卷、自然IME、所有真实OS故障/unknown回执与完整并发时序未测。包内Bun运行仓库全绿不关闭源码FINAL002与单次FINAL003；FINAL001、F-057b本会话空目录例外、阅读子窗口、专项与冻结stash保持。

## F-057b alpha179有限非离线片通过（2026-10-18）

用户已确认：仅本 App 本会话新建的空目录可见，重扫后不消失，可在其中新建 Markdown；其他空目录仍隐藏。[F-057b唯一迭代](iterations/F-057b-create-folder.md)alpha179有限真实WK受托代验及最终独立复核通过，主线批准本片通过，非用户亲验。空目录/嵌套/隐藏/重扫/自动观察/dirty与undo/保存/移除重加/重启与正常退出已核；精确选区、自然IME、真实OS故障、跨卷未实际验，手动接受仅正式测试。没有既有 OBL 主承接项，不关闭其他 ID或完整父F-057。`F-057b-offline-final`留最终人工，FINAL001002003、阅读子窗、冻结及专项边界保持。

## F-057a 新建文件有限验收与保留责任（2026-10-18）

[唯一迭代](iterations/F-057a-create-markdown-file.md)alpha177授权根内空白Markdown排他创建有限非离线受托Agent代验通过，非用户亲验；本片没有既有OBL主承接项，不关闭其他ID。F-057父项文件夹创建仍待后续切片，F-058复制不因本片通过冒已完成。`F-057a-offline-final`登记留最终人工，不执行断网；自然IME、跨卷完整语义、真实OS故障及全部并发时序未验证，实际WK证据分alpha176/177记录于唯一迭代。既有FINAL001/002、阅读子窗、冻结stash和专项边界不变；Git待执行。

## F-061c 目录根移除有限交付（2026-10-17，完整义务开放）

[唯一迭代](iterations/F-061c-remove-folder-root.md)alpha175经真实WK及独立最终两轴0必要阻断，主线批准有限非离线受托Agent代验通过，非用户亲验，Git待执行。OBL-007仅补根撤销消费者，不关闭F-025主责及真实卷语义/后续索引义务；F-061a未测输入矩阵、OBL-033/040完整恢复与OBL-061/F-075键盘汇合仍开放。无独占打开文档与欢迎页最近入口已补验；精确选区、自然IME及真实并存剩余根迁移未GUI测。`F-061c-offline-final`留最终人工，不断网；FINAL-ISSUE-001/002、阅读子窗、专项和冻结stash均保持。

## F-061b 独立根移除有限交付（2026-10-17）

[唯一迭代](iterations/F-061b-remove-standalone-root.md)alpha174独立文件根解除窗口引用已受托Agent有限非离线代验，不关闭完整F-061或既有义务。目录根移除、OBL-007根派生授权撤销仍归原主责F-025及后续消费者；OBL-033/040完整恢复、OBL-061/F-075键盘汇合继续开放。失联恢复只有controller/service+结构组合证据，不冒真实断链；自然IME/极端竞态/真实图片解码不扩证。`F-061b-offline-final`留最终人工，不断网执行；FINAL-ISSUE-001/002及其余专项/冻结边界保持。

## F-061a 输入验收边界（2026-10-17，开放）

用户确认alpha172实体分隔线和根拖动生效；alpha173清理版完成命令排序、dirty/undo、折叠/隐藏、覆盖去重与正常退出补验。工具拖动未完成后续事件、同工具既有splitter亦失败，根因未定，非产品已修复。真实外来drop/中心与子项拒绝/控件拖动/Escape中途取消/浅深插入线、清理包实体拖动复验仍留F-061后续输入集中回归，不能以模型/SSR/事件stub替代或漏记；状态未完成，最终发布审查须逐项核对。[唯一证据](iterations/F-061a-top-level-display-order.md)。此为输入工具与覆盖限制，不挪入偶发产品缺陷FINAL001/002；离线另留最终人工。

## F-047e 技术待收敛与 F-060c 承接（2026-10-17）

F-061a 窗口内排序实施不关闭F-029/OBL-033/040：完整根集合恢复及授权重绑定尚未实现，未来在可信根恢复后映射展示顺序；当前运行时opaque key不可直接持久化。OBL-061仍F-075键盘总汇合，本片仅交付自己的键盘等价消费者，不迁移责任。

[F-047e](iterations/F-047e-definition-list-editing.md)定义列表仍未实现：有限14例不能覆盖完整语义，document容器及interrupt窄修均在固定GFM表格P0失败；证据冻结，后续必须解决宿主块归属并重验，不取消原需求或转为已完成。[F-060c](iterations/F-060c-reveal-workspace-item.md)文件树Finder定位alpha169已通过真实WK/Finder非离线受托代验及独立最终复核；OBL-060保持实现中，完整父项与最终离线均开放。源码及包内同一长空白超时保留FINAL-ISSUE-002。

## F-047d alpha168 有限候选收据（2026-10-16）

[F-047d](iterations/F-047d-emoji-completion.md)编辑按需Emoji候选非离线有限片经真实WK及最终两独立轴复核，由主线批准受托Agent代验通过，非用户亲验。未新增/关闭既有OBL主责，S11候选有限入口已承接；完整F047、自然IME、阅读子窗、冻结F041d及专项/offline仍开放。FINAL-ISSUE-001/002为用户允许延期的独立问题，不因本片通过消失；确定性循环导入缺陷已本轮修复并回归。

## FINAL-ISSUE-001：偶发组合输入后交互阻断（开放，2026-10-16）

用户明确允许偶发问题先记录、最后集中解决。本项由最终集中问题收敛轮负责，关联F-047d及编辑交互/退出保护；不再阻塞F-047d有限候选功能交付，不代表已修复或确认与该功能无关。alpha166一次出现计划外`ji`、按钮持续禁用和CmdQ无响应，用户退出后同版多次及alpha167诊断对照未复现；自然输入源/工具/产品根因未知。原始顺序、失败、元数据与正常对照见[F-047d第7节](iterations/F-047d-emoji-completion.md)。

最终收敛必须重建可重复反馈或明确补充捕获方案，验证组合结束/取消、模式切换、保存与正常退出；不得仅用重启正常或测试绿关闭。本项与最终离线人工分开，不要求断网；未授予强制结束用户使用中的实例。临时诊断清理后保留文档与可恢复实现记录；发布完成审查必须逐项检查本项，当前状态：待最终集中处理。

## FINAL-ISSUE-002：长空白用例间歇超时（2026-10-16 登记，2027-01-01 已修复）

alpha.416 消除了硬换行判断对同一串空格的重复扫描。空格数从 50,000 增至 100,000 时，字符读取次数由 150,003 增至 300,003。原五文件组合两次通过，全量该用例由 18,284.97 ms 降至 15.80 ms，未调整测试或时限。与原规则的节点及偏移对照通过。结论只覆盖本用例的空格扫描，旧版在不同测试组合间的耗时波动原因仍未知。见 [F-018k 迭代](iterations/F-018k-linear-hard-break.md)。

alpha.415 全量仅此项超时（18,284.97 ms），单跑两次通过，五文件组合连续两次超时。隔离计时显示两次构建语法树占了绝大部分时间，仅在隔离副本移除 HardBreak 后从 17,944.26 ms 降到 15.29 ms。未改正式语法或时限。F-018k 继续处理。见 [F-039ak 迭代](iterations/F-039ak-parser-publication-check.md)。

alpha.414 全量仍仅此项超时（18,312.44 ms）。原时限下单跑 96 项通过，与四个相关测试文件组合复跑 137 项通过。见 [F-039aj 迭代](iterations/F-039aj-main-parser-grace.md)。

alpha.413 全量仍仅此项超时（18,945.84 ms）。原时限下单跑 96 项通过，与四个相关测试文件组合复跑 136 项通过。见 [F-039ai 迭代](iterations/F-039ai-bounded-parser-grace.md)。

alpha.412 全量仍仅此项超时（18,760.79 ms）。原时限下单跑 96 项通过，与四个相关测试文件组合复跑 130 项通过。见 [F-039ah 迭代](iterations/F-039ah-main-parser-admission.md)。

alpha.411 全量仍仅此项超时（18,916.76 ms）。原时限下单跑 96 项通过，与四个相关测试文件组合复跑 128 项通过。见 [F-039ag 迭代](iterations/F-039ag-main-tab-switch-timing.md)。

alpha.410 全量仍仅此项超时（18,568.54 ms）。原时限下单跑 96 项通过，与三个缓存相关测试文件组合复跑 122 项通过。见 [F-039af 迭代](iterations/F-039af-main-parser-reuse.md)。

alpha.409 全量仍仅此项超时（18,492.15 ms）。原时限下单跑 96 项通过，与解析缓存测试组合复跑 113 项通过。见 [F-039ae 迭代](iterations/F-039ae-main-parser-ownership.md)。

alpha.408 全量仍仅此项超时（18,800.29 ms）。原时限下单跑 96 项通过，与解析缓存测试组合复跑 110 项通过。详见 [F-039ad 迭代](iterations/F-039ad-parser-accounting-cost.md)。

alpha.407 全量仍仅此项超时（18,497.00 ms）。单文件及与解析缓存测试组合复跑通过。原时限不变，详见 [F-039ac 迭代](iterations/F-039ac-deferred-parser-budget.md)。

alpha.406 包内全量仍仅此项超时（18,723.28 ms），单文件与同本轮新增测试组合复跑均通过，原时限不变。见 [F-039ab 迭代](iterations/F-039ab-wk-parser-reuse.md)。

alpha.405 包内全量两次均仅此项超时，单文件以及与本轮新增测试同进程运行通过。保留原时限和开放状态，详见 [F-039aa 迭代](iterations/F-039aa-controller-cache-reuse.md)。

alpha.347 包内全量首轮再次出现该用例超时，未改测试或时限。复跑记录见[F-037y 迭代](iterations/F-037y-main-window-viewport-checkpoint.md)。

F-047d alpha167与alpha168全量首跑均在既有callout-query的long whitespace用例触发5秒超时，实际约18.5/18.7秒；未改源码测试或放宽时限。alpha167同源码复跑全绿；alpha168单文件96/659、2.75秒通过，但串行全量再次1520通过/1失败，原日志`/tmp/f047d-alpha168-tests.log`及`/tmp/f047d-alpha168-tests-serial.log`保留。完整client与其余文件分进程合计207文件、1521/36556通过，不代表原同进程问题修复。现有证据不足以归因资源争用或算法回归；最终集中收敛轮需检查稳定性/成本与测试调度，不能仅凭重跑绿关闭。当前开放，不作为本片新增功能已修复内容。另逐文件验证暴露的本片新增循环依赖属于确定性缺陷，由F-047d当轮修复，不纳入本项延期。

## F-047c alpha165 有限协作收据（2026-10-16）

[F-047c](iterations/F-047c-emoji-editing.md)固定Emoji短码编辑显示与源码保真经真实WK、最终两独立轴0必要阻断，主线批准非离线受托Agent代验通过，非用户亲验。本片协作OBL-068/069，不迁移主责或关闭整项；S11按需候选须下一独立切片承接，尚未实现。自然IME、直接glyph拖选、合法Sup真实组合、密集真实视口/完整竞态/RSS、阅读子窗、完整F047及offline-final保持开放。失败记录在唯一迭代，Git待实际执行。

## F-047b alpha164 有限协作收据（2026-10-16）

[F-047b](iterations/F-047b-subsup-editing.md)编辑上下标及源码保真经实际WK与最终独立双轴0必要阻断，由主线批准非离线受托Agent代验通过，非用户亲验，已提交推送f01c3b9。本片仅协作OBL-068/069，不迁移主责或关闭整项；自然IME、密集真实视口、图片交互、完整竞态/RSS、阅读子窗及offline-final仍开放，完整F-047未完成。原alpha163显示失败及alpha164工具操作限制保留唯一迭代。

## F-047a alpha162 有限协作收据（2026-10-16）

[F-047a](iterations/F-047a-highlight-editing.md)编辑高亮与源码保真经真实WK及独立最终双轴0必要阻断，主线批准非离线有限片受托Agent代验通过，非用户亲验。本片浅深绘制/源码隔离仅协作OBL-068/069，不改变主责、状态或关闭整项；系统外观及完整扩展矩阵不冒已测。完整F-047、阅读子窗、自然IME等未测边界和offline-final继续开放，无新增OBL主责。Git待主线实际执行。

## F-046a alpha161 有限承接收据（2026-10-15）

[F-046a](iterations/F-046a-frontmatter-editing.md)首部识别、编辑原文折叠、源码完整与有限语法诊断经真实WK及独立最终双轴0必要阻断，主线批准非离线有限片受托Agent代验通过，非用户亲验。本片没有新增或关闭既有OBL主责条目；完整F-046/S-06、阅读子窗口呈现专项、自然IME/极端等未测边界和offline-final继续开放。五自建样本原样、正常退出及权限恢复已核；Git待主线实际执行。

## 阅读独立子窗口迁移责任（2026-10-15）

用户决定主窗口含主/副区仅编辑/源码，阅读独立子窗口；本次仅记录，新窗口尚未实现。沿既有主责保留以下迁移义务，不关闭任何父项或旧义务：F-021 / OBL-029 负责阅读承载与主题；F-030 / OBL-047 负责主窗双模式和跨窗口命令生命周期；F-032、F-055 负责预览落点及持久化衔接；F-068 负责旧阅读/编辑入口调整；F-017 / OBL-067 与 F-037/F-066 负责关闭/退出和恢复协作。子窗数量、文档容量、内容来源与未保存同步在相关最小设计收敛，尚无默认结论，未额外列为专项禁推进。

F-041 / OBL-056 已验 alpha158 同模式查找保留；[F-041d](iterations/F-041d-reading-visible-search.md)未提交 nearest 候选冻结保留、不自动回滚，暂停按旧模式发布，后续重评跨窗口查找衔接。历史主窗阅读验收不替代新窗口验收，所有最终离线人工项及 F-028c/专项边界不变。本记录是开放责任登记，不是子窗口已实现或验收收据。

## F-022c alpha142 局部承接结果（2026-10-15）

[F-022c](iterations/F-022c-local-editing-images.md)非离线有限片已获实际WK与最终独立双轴0必要阻断、主线受托Agent代验通过，非用户亲验。OBL010/031局部承接编辑PNG/JPEG消费者：scope扩权不重读正文、越界/symlink拒绝及远程/SVG不加载有本轮有限实证；完整义务仍实现中。自然IME/完整竞态/RSS、canonical极端成本与F-022c-offline-final保持开放，Git待执行。

## F-045h alpha138本片正式通过（2026-10-14）

主线正式批准F-045h alpha138非离线有限片受托Agent代验通过，**非用户亲验**。最终独立Spec0必要阻断、Standards14项/938断言通过；源码及包内Bun运行仓库各1056/30750/167，type/full lint/docs通过。Git待主线实际执行，未预写提交或推送。

本片交付固定编辑Table结构、源码纯颜色、可靠cell格式/真实空gap模板及整Table引用兼容，并完成只读原生surface窄修与临时诊断清理。实际动态权限证据为chmod后重新读取，不是watcher实时切换；自然物理IME、完整焦点/系统动态外观/大规模UI性能及首次拒绝后React挂载等未实操边界保留。完整S-02/F-045/F-054、协作义务与offline-final仍开放；135失败、137修复复验及138清理包证据均保留，以下待最终复核记录为历史。

## F-045h alpha138收尾补证（2026-10-14，待最终复核）

同alpha138用既有faultflag启动exec91711，打开tables编辑，呈现故障注入后立即进入安全源码、clean且完整原文保留；选择alpha有AX明确选区证据，CmdShiftB无变化。CmdQ后CUA App quit、exec退出0、PID消失。readonly已恢复644，三样本SHA全部原样，无保存、无网络改动。新增临时诊断已清理，原fault实验仍仅依既有flag存在。此前普通Tab未移焦不等于功能损坏，完整焦点矩阵未验证；本条补足上条待做safe/权限恢复事项，不改写历史。当前仍待最终独立审核与主线批准，不得Git。

## F-045h alpha138待最终复核（2026-10-14）

[F-045h](iterations/F-045h-gfm-table-editor-structure.md)：alpha138/hash `1h5nydskwv1b7`直接解包`/tmp/agentic-direct138.elBVZD`，无faultflag启动exec22897；两独立轴诊断清理0必要阻断，源码及包内Bun运行仓库各1056项/30750断言/167文件，type/full lint/docs通过。当前仅待最终复核，未正式验收、不得Git；完整S-02/F-045/F-054、协作义务及offline-final开放。

无实验UI的真实只读编辑/源码、动态权限重读、工具组合输入取消/提交、退出取消与正常退出、表格单cell格式及历史/跨标签已取得局部证据；三fixture磁盘SHA原样，无正文保存或网络修改。Tab后焦点仍editor，不计遍历成功；readonly权限444尚待恢复644，同包safe实验回归仍待做。自然IME、首次controller拒绝后React挂载等未WK覆盖。OBL-030/064/068/069仅消费者协作，不迁移主责或关闭整项；下方alpha135待验与137局部证据为历史，不改写版本，详见唯一。

## F-045h 已实现待真实验收（alpha135，2026-10-14）

[F-045h](iterations/F-045h-gfm-table-editor-structure.md)：本片无F-045专属主责ID；OBL-068/069外观、OBL-064原文历史与OBL-030安全仅消费者协作，不迁移主责或关闭整项。

两独立代码轴0必要阻断；主线全量1054项/30709断言/166文件及type/full lint/docs/lock检查通过。alpha135/hash `ojkq48m8uyy3`已构建并直接解包启动exec40200，真实WK待验；包内Bun运行仓库测试exec46543进行中，尚无完成结论。未正式验收、未Git。完整S-02/F-045/F-054、协作义务及offline-final保持开放。

## F-045g 有限片通过与阅读故障后续责任（2026-10-13）

[F-045g](iterations/F-045g-gfm-table-reading.md)canonical/阅读表格已实现，alpha132有限WK及边框失败保留，alpha133边框修正复验、独立最终两轴0剩余必要阻断后，主线正式批准非离线有限片受托Agent代验通过，非用户亲验；Git待执行。无F045专属主责ID；OBL-030安全、OBL-064原文历史及OBL-068/069外观仅消费者协作，不迁移或关闭完整责任，父/S02/offline-final保持开放。

阅读无EditorView时解析故障注入停在pending的真实发现与普通段落controller红对照已在唯一记录；沿既有OBL-070/F-013保留可恢复后续责任。[F-013d](iterations/F-013d-reading-fault-recovery.md)已实现、源码自动验证与独立代码两轴通过，alpha134非离线有限片已获主线批准受托Agent代验通过，非用户亲验，Git待实际执行。主线此前clean自建样本关闭重开已恢复编辑，编辑模式故障注入成功安全源码，CmdQ正常退出、两样本hash原样且readonly恢复644；该历史局部恢复不关闭完整无view恢复责任，禁止把关闭dirty文档作为恢复策略，完整OBL-070/父/offline-final开放。

## F-045b/c/e 消费者回归（2026-10-13）

[F-045b](iterations/F-045b-gfm-task-list.md)任务控件及[F-045c](iterations/F-045c-task-list-continuation.md)任务续写alpha.128有限非离线范围经真实WK受托Agent代验及独立最终两轴通过，已提交推送1db784e。涉及OBL-058命令、OBL-064历史/IME、OBL-066权限及OBL-068/069外观的消费者协作，未迁移主责或关闭整项；具体实操与未覆盖矩阵见唯一记录，各offline-final仍最终人工。[F-045e](iterations/F-045e-task-list-indentation.md)alpha129任务结构有限片也经实际WK与独立最终两轴及主线批准通过；完整复杂结构余项、父F-043/F-045及上述义务仍开放。

## F-043j 局部承接通过（2026-10-12）

[F-043j](iterations/F-043j-selected-emphasis-completion.md) alpha.125 星号选区斜体包裹非离线有限片经最终独立两轴各0必要阻断、主线批准受托Agent代验通过，非用户亲验。局部承接OBL-058；OBL-064仅消费者协作，不迁移其主责。完整父/E-05/两项义务与F-043j-offline-final继续开放，实际证据和限制见唯一迭代。

本片通过（2026-10-11）：[F-041c](iterations/F-041c-source-replace-all.md)普通源码全部替换alpha.120已由受托Agent代验通过，非用户亲验；最终独立Spec及Standards均0剩余阻断，主线正式确认。源码与包内Bun运行仓库各936项通过，真实WK普通/同文/多行/删除、历史选区、只读/安全/IME工具路径、成本拒绝后恢复、浅深外观及退出已记录，三样本磁盘未变。查找栏展开替换后可点“全部替换”，作用当前文档全部匹配，单次撤销；结果显示匹配数和实际改变数。高开销、结果超既有字节上限或过期操作整次拒绝，不部分修改，不自动保存。Git待实际执行；F-043f已推送231f2eb。父F-041、完整OBL-056、F-028c待决及最终离线仍开放，Worker竞态/自然物理IME/RSS未实操边界见唯一迭代；下方旧状态保留历史。

## 本片通过：F-043f CommonMark 列表结构缩进（2026-10-11）

[F-043f](iterations/F-043f-commonmark-list-indentation.md) alpha.119非离线本片经最终独立verifier确认0剩余阻断，主线正式批准受托Agent代验通过，非用户亲验；Git待实际执行。普通编辑/源码列表结构缩进已局部可用，保持正文物理顺序，提升B及其原后代，尾随未选C按Markdown归入B；必要时增加结构空行而保留marker/数字，首项缩进与顶层反缩进为no-op。复杂Tab、无法可靠处理的lazy延续、任务项及过大的相关结构窗口整次拒绝，不部分修改；引用等完整结构缩进仍未交付。OBL-058局部承接、OBL-064消费者协作，父F-043、完整义务与F-043f-offline-final继续开放；实际证据和未实测边界见唯一迭代。

实际Git收据：F-043e已提交推送`e242e92b1414ea27a2e6647ddf4cd89e37067363`，主线核验远端main同SHA、当时clean。下方F-043e待Git为此前历史，不声明本片已提交。


## 本片通过：F-027d 完整目录安全重扫与原子更新（2026-10-05）

[F-027d](iterations/F-027d-atomic-folder-rescan.md)alpha.96非离线本片已受托Agent代验通过，最终独立verifier 0剩余阻断、主线确认，非用户亲验；源码/包内各777项及真实WK证据保留，Git待实际执行：complete根现有重扫接候选/接受，所有refresh统一完整分页暂存后原子发布；noncomplete保留恢复途径，无自动watch/正文刷新，不绕过F-028c，不新增全局编辑冻结。实际重扫、失败恢复及编辑状态回归已验证；未实操边界与alpha.95未知toast保留。OBL-005/016局部、011延期，父/离线开放。前轮F-027c已提交推送`d80171040089facd4950790814eeeb69cff34012`，远端main同SHA、当时干净；权限测试历史未归因观察保留。

## 本片通过：F-027c 内部目录候选安全接受（2026-10-05）

[F-027c](iterations/F-027c-directory-candidate-acceptance.md)alpha.94 非离线内部服务本片已由受托Agent代验通过，非用户亲验；最终独立verifier 0剩余阻断、主线确认。源码/包内各767项及真实WK启动/退出smoke证据保留，Git待主线实际执行。原候选完整metadata复扫一致后同步CAS服务树并记录有界幂等回执；无RPC/UI/watch，不改打开正文/基线/历史或rescan/hidden。前端分页一致性拆至F-027d、之后再watch；OBL-005/016局部、OBL-011延期，父/离线开放。F-027b已提交推送`de027433f1d350d0a4adc0ee6086434fbde602b1`，远端main同SHA，当时干净；首轮权限红未归因观察保留。

## 前轮通过：F-027b 目录核对候选基础（2026-10-05）

正式结论：F-027b alpha.93非离线内部服务本片已受托Agent代验通过，非用户亲验；最终独立verifier 0本片阻断，主线确认。首轮权限测试红保留未归因非阻断观察，不声明已修或绝对无关，后续复现须采时序独立诊断。Git待主线实际执行。无接受发布/UI/RPC/watch；父F-027、完整OBL-005/016、延期OBL-011及F-027b-offline-final继续开放。下方待验检查点保留历史。

当前检查点：最小方案经主线批准和独立核对后已实现内部候选服务；定向26/171、源码全量759/19526、typecheck/lint/文档检查通过，待独立最终代码复核及打包代验，未验收。无接受发布/UI/RPC/watch，候选不改变当前树或正文；下方方案待核对为此前历史，完整父功能/义务与最终离线继续开放。

[F-027b](iterations/F-027b-controlled-directory-reconciliation.md) 已选定并形成内部候选最小方案，主线已批准，待独立核对后实现。只安全全根扫描私有候选与稳定核对结果，不接受发布、不改当前树/授权/asset scopes/正文，无UI/RPC/自动watch，不改rescan/hidden。F-027c后续承接接受发布与前端分页一致性，其后才接watch；OBL-005/016局部承接、OBL-011延期，完整父项及F-027b-offline-final开放。前轮F-026c已提交推送 `e1e792ce26024fd5df935a5e2f0f55933280fa5e`，远端main同SHA，当时干净；以下旧Git待执行为历史。

## 前轮通过：F-026c 统一多根文件树（2026-10-05）

正式结论：F-026c alpha.92 非离线本片已通过。用户自然Space必要路径亲验通过，其余为受托Agent代验；最终独立verifier 0剩余阻断，复跑18 tests / 168 assertions / 4文件 / 213毫秒及检查通过，主线确认正式通过。Git待主线实际执行，不预写成功。父F-026、完整义务、F-026c-offline-final及已记录未实操边界保持开放，历史候选/失败记录不删除。

最新结论：用户亲验 alpha.92 点击目录名后自然 Space，正文、文件及目录均无变化，必要自然键盘复验通过。结合既有 Agent 实际代验，F-026c 非离线本片为“验收完成候选、待最终 verifier”，尚未最终放行、不预写 Git；用户只亲验所述路径，不补造其余逐项亲验。真实统一混合树、隐藏例外/去重、导航、模式/选区/历史及退出证据见唯一迭代；自然 IME、只读新路径等未实操限制保留。无主承接/延期 OBL，OBL-008 仅协作，父 F-026、F-026c-offline-final 及 F-028c 产品选项继续开放。以下旧检查点保留历史，不代表当前状态。

续接检查点：工具反复超时，PID 46708 仍存在但不代表窗口可响应，现场保留；当前线程已建立每 10 分钟 ACTIVE heartbeat `agentic-markdown` 续接既有授权任务，不新增权限。F-026c 仍未验收、不得 Git，F-028c 产品决定仍待用户；详细失败与重试记录见唯一迭代。

[F-026c](iterations/F-026c-unified-workspace-tree.md) 实现与自动验证已完成，源码 738 tests / 19307 assertions 通过；独立 Spec 38 tests / 340 assertions、Standards 20 tests / 94 assertions，代码两轴 0 阻断。alpha.85 已构建、包内 738 tests / 19307 assertions 通过；heartbeat 续接已实际打开 cover.md：统一树顶层叶、一个持久标签、编辑模式完整 108 字节且 clean；随后加入文件夹超时、结果未核验。工具长延迟原因未知，请求耗时含选择器等待、非读取性能。代验继续重试，未验收、不得 Git。复用既有授权/扫描，将目录根与独立 Markdown 文件汇入同一树与滚动容器，统一选择和键盘导航；单击仍仅选择，双击/Enter 持久打开。不新增临时预览、拖放或最终排序规则，不扩大磁盘/授权操作。无主承接或延期 OBL，OBL-008 仅协作检查、主承接仍 F-025；完整父 F-026 与 F-026c-offline-final 保持开放，离线留最终人工，不断网。F-028c 撤销历史仍待用户决定，不默认清空或绕过；下方 F-026c“仅调查”是此前历史。

## 前轮：F-028b 内部候选接受与结果确认（2026-10-05）

F-028b 已由主线实际提交推送 `3ef744de93d7eae34707fc9ff10441d1ed192946`，ls-remote 核验远端 main 同 SHA，当时 git status 为空。下方待 Git 状态保留为提交前历史；本片非离线内部服务受托代验范围、F-028c 待用户决定及父项/离线开放状态不变。

[F-028b](iterations/F-028b-external-refresh-acceptance.md) alpha.84 非离线内部服务本片经独立最终 verifier 核对 0 阻断，主线确认受托 Agent 代验通过，非用户亲验；Git 待执行。仅接受/查询并更新内存基线，不写磁盘、不等同 durable 保存；无 UI/RPC，不宣称自动刷新。无主承接/延期 OBL，完整父功能及 F-028b-offline-final 留最终人工保持开放，不断网。

F-028c 自动刷新遇到撤销历史处理产品选项，主线已异步询问用户，当前待用户决定；不得默认清空历史，也不得以仅处理空历史文档绕过该决定。F-026c 仅调查、未启动，不以推荐代替实施授权或方案。

## 前轮：F-028a 外部刷新候选基础（2026-10-05）

F-028a 已由主线实际提交推送 `37e35ee7cedc82cf297520352b79e76b0aa93893`，ls-remote 核验远端 main 同 SHA，当时 git status 为空；下方待 Git 文案为提交前历史。非离线内部服务受托代验结论不扩大，父 F-028 与 F-028a-offline-final 继续开放。

[F-028a](iterations/F-028a-external-refresh-candidates.md) alpha.83 内部服务非离线本片经独立最终 verifier 核对 0 阻断，主线确认受托 Agent 代验通过，非用户亲验；Git 待执行。真实服务集成及原生保存补证见唯一迭代，窗口仅启动/退出 smoke，不冒称自动刷新 UI 验收。仅候选获取、绑定检查与丢弃，不接受候选或推进基线；无主承接/延期 OBL，父 F-028 及完整 F-027 义务开放，F-028a-offline-final 留最终人工，不断网。

F-026b 非离线本片（指针用户确认、其余 Agent 代验）及 F-027a 非离线本片（Agent 代验）已提交推送 `ef1768d2cbde5b85027c54d7cac8d584924ea811`，主线以 ls-remote 核验远端同 SHA；当时仍有下一片 F-028a 草案未跟踪，不宣称全工作树干净。两片离线最终人工及完整父功能开放，下方待 Git 记录保留为提交前历史，不覆盖此实际结果。

## 历史：F-026b 指针人工验收通过（2026-10-05，提交前）

用户明确确认“分割线验证通过。请继续”，补齐 [F-026b](iterations/F-026b-window-sidebar-layout.md) 的指针拖动人工验收；此前 alpha.81 非指针路径及新进程布局恢复为 Agent 代验，独立最终代码复核 0 阻断，不改写成用户逐项亲验。非离线本片现已通过，alpha.82 包含该布局实现及已代验的 [F-027a](iterations/F-027a-open-document-external-changes.md)，组合因指针待验而暂缓 Git 的阻碍解除；提交、推送及远端核验仍待主线实际执行，不预写成功。完成收尾后按既有授权连续推进，不重复请求下一轮确认。

父 F-026/F-027、完整 OBL-005/016、OBL-011 及后续消费者仍开放。F-026b-offline-final 与 F-027a-offline-final 保留最终人工待验，不断网、不执行网络隔离。下方 2026-10-04 的未验收及 Git 暂缓记录均为历史，失败及证据边界保留，以本节和唯一迭代末节为当前结论。

## 历史：本片已代验、Git 暂缓：F-027a 外部变化观察（2026-10-04）

[F-027a](iterations/F-027a-open-document-external-changes.md) alpha.82 非离线本片经独立最终 verifier 核对 0 阻断，主线确认受托 Agent 代验通过，非用户亲验；真实证据与未实操边界见唯一迭代。父 F-027 / 完整 OBL-005/016 开放，OBL-011 可靠身份跟随及 F-028 刷新冲突留后续，F-027a-offline-final 留最终人工，不断网。Git 暂缓：实际 alpha.82 同时包含尚未通过的 F-026b，相关接线交织，单独暂存不等于已验组合，不改写同版本源码绕过验收。暂无后续新实现，先完成 F-026b 指针确认；不把它列为离线延期。

F-026b 并列保持 alpha.81 指针拖动待确认、整片未通过、不得 Git，范围及失败历史见下方与唯一迭代；不得用 F-027a 启动覆盖其待验责任。

## 历史：并列待验：F-026b 主窗口侧栏布局（2026-10-04）

[F-026b](iterations/F-026b-window-sidebar-layout.md) alpha.81 非指针路径及新进程布局恢复已实证，独立最终代码复核 0 阻断；指针拖动仍待确认，整片未通过、不得 Git，当前包保留运行，详细证据见唯一迭代。仅当前窗口显隐/主动宽度记忆和布局恢复，不恢复根授权或文档会话、不实现副区/多窗口；手册本片仍为规划，未记作可用。父 F-026 开放，本片无主承接义务，F-026b-offline-final 留最终人工、不执行。前轮 F-026a 已提交推送 `9f26ab027a46af40c5c6759357eb7420baf07e66`，远端一致、当时干净。

## 前轮结论：F-026a 非离线本片已代验（2026-10-04，历史）

[F-026a](iterations/F-026a-root-hidden-files.md) alpha.76 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立最终 verifier 0 阻断，主线收尾检查通过。每根隐藏开关、持久偏好及来源/状态保持已实证，alpha.75 partial 失败与授权修复、未实操边界保留。父 F-026 仍实施中，OBL-008 协作余项开放且主承接不变，F-026a-offline-final 留最终人工、不执行。Git 待主线实际核验。

## 前轮结论：F-022b 非离线本片已代验（2026-10-04，历史）

[F-022b](iterations/F-022b-directory-reading-images.md) alpha.74 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立最终 verifier 0 阻断，主线收尾检查通过。实际目录覆盖/子根吸收扩权、跨根隔离、隐藏独立文件例外及状态保持见唯一迭代；验证限制保留。父 F-022 / OBL-010/031 仍实现中，F-022b-offline-final 留最终人工。Git 待主线实际核验。

## 前轮结论：F-025a 非离线本片已代验（2026-10-04，历史）

[F-025a](iterations/F-025a-safe-folder-workspace.md) alpha.73 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立 verifier 最终 0 阻断，增量 33 项 / 208 断言及主线收尾检查通过。实际多根覆盖、派生打开保存、状态保持和设置隔离/正常退出证据见唯一迭代，alpha.71/.72 失败保留历史。单击仅选择，非最终预览；父 F-025 与 OBL-004/007/008/015/023/039 完整责任仍实现中，F-025a-offline-final 留最终人工，不断网。Git 待主线实际核验。

## 前轮结论：F-023a 非离线本片已代验（2026-10-04，历史）

[F-023a](iterations/F-023a-safe-reading-html.md) alpha.70 非离线本片于 2026-10-04 受托 Agent 代验通过，非用户亲验；独立 planner 与 verify_html_acceptance 最终均 0 阻断，Git 待主线实际核验。真实 WK 安全呈现/完整源码降级、dirty 撤销及模式/主题/外观和退出证据已记录；WK 未实测 sentinel/网络探针或新开第二文档，Chrome/集成证据不冒充 WK。首开失败与工具超时保留历史；F-023a-offline-final 留最终人工，不断网，父 F-023/完整 OBL-032 及后续范围开放。

## 前轮结论：F-022a 非离线本片已代验（2026-10-04，历史）

[F-022a](iterations/F-022a-local-reading-images.md) alpha.69 非离线本片于 2026-10-04 经受托 Agent 代验通过，非用户亲验；独立 Spec / Standards 最终均 0 阻断，Git 待主线实际执行核验；已补齐关闭 B 返回、浅/深/当前系统外观、主题复用及正常退出实证，临时文件校验未变。晚回执/释放由单测覆盖，不冒称 UI race 或 RSS；超时和首次测试失败历史保留。F-022a-offline-final 留最终人工，不断网，父 F-022/完整 OBL-010/031 及后续消费者开放。

## 前轮结论：F-021b 非离线本片已代验（2026-10-04，历史）

2026-10-04 F-021b alpha.66 非离线本片经用户授权由 Agent 代验通过，非用户亲验；独立 Spec / Standards 最终复核均无阻断。用户要求不修改系统网络、不再尝试断网，真实 WK 离线子项 `F-021b-offline-final` 留最终统一人工确认，仍未验收、不阻塞本片提交及后续推进。唯一证据见 `docs/iterations/F-021b-window-reading-themes.md`；父 F-021/完整 OBL-029、窗口恢复及副区余项保持开放，失败及未证实边界保留。Git 待主线实际执行并核验，不预写成功。

## 当前承接：阅读消费者三片（2026-10-03）

当前结论：F-020b/F-021a/F-030a alpha.62 于 2026-10-03 经用户授权由 Agent 代验通过，非用户亲验；独立复核及临时内容清理完成。以下未验收/待 IME 等检查点保留历史，不覆盖当前结论；真实版本及失败边界见唯一迭代。完整父功能、OBL-030/047 仍开放，OBL-029 延期，其他义务不关闭。连续自动推进及验收后 Git 授权保持，已提交并推送 `b94c5e17177d22858ebca69d2dcbd7628beb1d0d`，远端 main 核验一致、当时工作树干净；不预写本条文档同步的提交结果。

当前包已更新 alpha.62，源码/包内各 617 项测试通过，权限文案修正独立复核无阻断，新包已启动并打开 A；实际新版复验仍在进行，未全验收、不提交。alpha.61 跟随系统设置及阅读画面有实际证据，后续恢复深色动作未单独复核设置值；不混作新版证据。以下旧版本检查点保留历史，详细边界见唯一迭代，父功能/义务不关闭。

最新交付为 alpha.61：源码/包内各 615 项测试通过，长文经命令面板编辑→阅读→编辑位置保持已实际复测，alpha.60 跳顶缺陷的该路径已修复；Escape 后焦点及其他剩余 UI 验收仍开放，未总体验收、不提交。alpha.60 浅色截图为旧版局部证据，已恢复深色。历史失败不删，版本及真实证据见三份唯一迭代，完整父功能/义务不关闭。

最新局部进展：alpha.60 已实际打开 reading-a、进入阅读并复验正确只读文案，规范解析 20 块、DOM 诊断 68 个受控元素且无编辑 DOM，深色截图样式可辨；第二文件及剩余必需代验仍被工具超时阻塞，未验收、不提交，运行现场保留。常规自动推进仍由 Agent 执行，不用工具异常替代验收；详细证据见 F-021a，以下检查点为历史，完整父功能/义务继续开放。

最新检查点：alpha.59 已取得临时文档打开、未保存阅读呈现、三模式往返、阅读撤销不改正文及普通退出的局部实证；发现阅读状态文案缺陷后修正交付 alpha.60，源码/包内各 612 项测试通过。新版首次连接仍超时，尚未复验、未验收、不提交；选区保留未实证。多实例和工具延迟未归因，完整父功能/OBL 开放。继续自动推进，不逐轮要求用户手动打开文件，仅真实无法克服的阻塞保留协助例外。下方 alpha.59 初次阻塞状态保留历史，当前包与证据以三份唯一迭代为准。

当前检查点：三片已交付 alpha.59，全量源码/包内测试各 611 项、17215 断言通过，构建及独立双轴复核完成；真实 UI 仅观察到欢迎页和选择器，后续工具持续超时，尚未验证阅读/三模式/DOM，未验收、不得提交本批。保持连续授权，先恢复桌面交互完成本批代验；不推断锁屏或应用故障。恢复路径与证据见三份唯一迭代，父功能和完整义务仍开放，OBL-029 延期。下方启动记录保留历史。

F-019b 已代验并提交推送后，现启动 F-020b/F-021a/F-030a；唯一迭代分别建立，基础依赖满足。OBL-030 与 OBL-047 本轮局部实施，OBL-029 延期保持待承接；其他未关闭责任不变。三片尚未验收，不将依赖满足或开始实施当作义务关闭。下方前轮检查点保留历史。

## 当前连续 MVP 迭代授权（2026-10-02）

2026-10-03 当前结论：F-019b alpha.58 本片经用户授权由 Agent 代验通过，独立 verifier 无阻断，并复跑 18 项测试 / 149 断言、真实 Vite Worker 4 合法＋1 非法请求及文档/义务检查通过；不是用户亲验。下方“阻塞”“未验收”“待独立复核”等检查点均为历史，当前以此结论及 F-019b 唯一迭代为准。真实运行中取消、主题专项、实际最终退出未实操及工具通信失败未归因的局限保留；完整父 F-019、OBL-013/021 不关闭，后续三片仅方案。当前 Git 尚待主 Agent 执行并核验，不预写提交推送成功，连续批次授权保留。

2026-10-03 最新代验检查点：F-019b alpha.58 已补齐主要真实窗口路径：B 解析成功，切回 A 结果失效且未保存正文保留、重新解析成功；关闭脏 A 取消后保留正文/dirty/结果，关闭 clean B 无弹窗；退出取消后保留正文/dirty 并取消派生结果。本片为“Agent 受托代验完成候选、待独立验收复核”，不记作用户亲验或已验收，复核前不提交。运行中 Worker 取消未实际捕获，由受控测试覆盖；工具延迟/通信失败历史仍未归因。完整父 F-019、OBL-013/021 开放，后续三片仅方案，连续授权不变。下方阻塞检查点为此前记录，最新证据以 F-019b 唯一迭代为准。

2026-10-03 继续代验补充：F-019b alpha.58 已有真实窗口初次解析、未保存修改失效及重新解析证据；第二文件选择和重绑应用超时，切换、关闭、运行中取消及退出仍未实证。OBL-013 保持实现中、OBL-021 待承接，不以局部成功关闭整项或提交推送本片。

2026-10-03 检查点：F-019b alpha.58 已实现、构建及通过自动验证和独立复核，真实窗口代验受桌面工具延迟/超时阻塞，尚未验收。OBL-013 保持实现中、OBL-021 待承接，未关闭任何完整父项；连续批次授权保留，不能用工具阻塞或已有测试代替验收。F-020b/F-021a/F-030a 仅方案。详细证据与未归因通信失败见 F-019b 唯一迭代。

用户补充：明确留待专项设计的产品选项暂不自动开发，先推进不受其阻碍的已确认 MVP 功能。保留待设计项及其依赖、承接责任；已确认且独立的子范围可以推进，不得虚构默认方案绕过待设计决定，也不得自动验收或关闭这些待设计项。

用户授权推荐顺序连续实施、Agent 自动代验及失败修复；每轮仍先写唯一迭代、声明主承接/延期、运行检查并独立评审。首轮 F-019b 局部承接当前文档 Canonical 任务管线的 OBL-013，OBL-021 延期；完整 OBL-013 与父 F-019 不因此关闭。不提供 HTML、资源加载、链接导航或正式阅读模式，尚无本片完成或代验结论。不能自动验证的必要责任保留开放，不能以授权替代证据；下方逐轮结束记录为历史，本批外恢复默认流程。用户随后授权每轮验收及独立评审通过、相关检查完成后自动提交推送，限定本轮暂存范围并核验远端，不含强推、历史改写、发布或 tag。

## L2 长行与跨模式保护批次已验收（2026-09-28）

2026-09-28 用户明确确认“验收通过”，alpha.33 的 A / F-018f 源码长行 token 保护、B / F-015b 保存回执跨模式回归、C / F-016b 运行时权限跨模式回归、D / F-017b 关闭退出跨模式回归均在本片范围获总体验收，本批授权结束，恢复用户逐轮选择。该确认不补造逐项亲验；此前 529 项 / 4630 断言、B/C/D 37 项 / 749 断言、13/13 WKWebView 正确性报告及真实窗口证据和未实测边界保留。密集 200k 行合成 dispatch 编辑/源码 128/125ms 的性能余项仍开放。现有软换行及普通 1 MiB 不变，父功能与 OBL-003 / OBL-065 / OBL-066 / OBL-067 完整余项、未来消费者不关闭。本次仅文档收尾，无代码、版本、构建、提交或推送；不自动开始下一轮。

## 已结束的 L2 补证批次（2026-09-27，以下保留历史）

用户已授权按 A → B → C → D 推进本批至集中人工验收：F-013c 源码 CommonMark 颜色补齐、F-018d 超长行真实 EditorView（编辑器视图）交互测量、F-012i 当前解析调度与销毁取消实测、F-018e 传输观测补证。四片已随 alpha.32 完成实现与自动验证；2026-09-27 用户确认 A / F-013c 验收通过，B/C/D 在用户授权下均已由 Agent 代验通过，B/C 已补齐实际运行中取消和重跑，D 仅研究边界；本批切片范围验收结束；真实 WebView 报告 7/7 成功，两套 Bun 各 487 项测试 / 3831 断言通过。研究中不可测指标须如实保留未知，不关闭完整余项；普通 1 MiB 生产边界不变。父 F-012 / F-013 / F-018 仍未完成，OBL-003 / OBL-012 / OBL-069 本批仅局部承接，OBL-020 / OBL-041 / OBL-068 / OBL-070 等延期保持开放。此前全部已验收切片与证据保留。批次已结束，下一轮由用户选择，不自动进行 Git 操作或后续新功能。

## 前批已验收记录（历史结论）

2026-09-27 本批 A / F-012f、B / F-018c、C / F-012g、D / F-012h 已获用户总体验收通过。用户确认 CommonMark 允许的引用语法无需空格，忽略该问题；不采用此前针对此问题的 A/B 修改提议，不改解析行为。详见[集中验收结论](iterations/2026-09-27-l2-batch-acceptance.md)。这是用户总体确认，不补造逐项深色、IME、启动或其他操作，不宣称 Agent 已启动 alpha.29；此前构建/测试/未启动记录保留为当时证据。F-012 / F-018 父功能仍部分完成，OBL-003 / OBL-012 / OBL-020 / OBL-041 / OBL-068 仅本片范围已验收，余项全部开放。批次授权结束，下一轮由用户选择；本次仅文档收尾，无代码、版本、构建或 Git 操作。

### 当前模式既有证据回链（不关闭未来责任）

OBL-065 的当前编辑/源码/安全源码保存链路已有 [F-013b 受托窗口验证](iterations/F-013b-safe-source-fallback.md)与 [F-014b 模式回归](iterations/F-014b-cjk-mode-regression.md)历史证据；OBL-066 当前模式只读拒写亦见 F-013b；OBL-067 当前文档关闭重开及未保存保护见 F-013b 和 [F-017a](iterations/F-017a-close-unsaved-confirmation.md)。此为已有证据引用，不将这些迭代改成相应 OBL 的主承接、不补造新验证或整项关闭；目录、阅读、副区、恢复及后续调度接入仍由登记的唯一主承接负责。

本批 OBL-012 / OBL-020 / OBL-041 已有真实消费者局部实现，不再笼统延期为 L3 阻塞；完整调度/缓存预算/未来命令责任仍开放，详见[本批清单](iterations/2026-09-27-l2-batch-acceptance.md#实际证据与剩余范围)。

## 先前批次记录

2026-09-27 本批已验收结束：用户明确确认“验收通过。进入下一轮迭代”。A / F-012e alpha.26 语言展示通过；B / F-013b 由用户接受受托 Agent 代验结果通过，不改写为用户逐项亲验；C / F-014b 与 D / F-018b 的此前验收保留。未补造真实 IME 候选自然故障、深色或键盘按钮本轮复验。OBL-068 / OBL-069 / OBL-070 / OBL-064 / OBL-003 的未来消费者及余项继续开放，父功能不提前完成。批次授权结束，恢复用户逐轮选择；下一轮尚未选择，未开始新功能，未提交或推送。详细构建、窗口验证与限制仍见各唯一迭代及统一清单。

2026-09-26 历史修订交付（以下为当时证据）：A 围栏显隐修订已构建为 `0.1.0-alpha.25`（hash `1i19cut7t322i`，canary），归档版本已核对；alpha.24 为中间包，不交付。本机全量 451 项 / 3305 断言 / 68 文件通过，Lint/类型检查及独立规格/规范复核通过；仅检查围栏首尾标记，避免按长代码块行数遍历。新包 `/private/tmp/agentic-markdown-batch25.6spzk9/Agentic Markdown-canary.app` 尚未启动或完成窗口复验，A 待复验；C 已验收，D 已由用户总体验收通过；B 待授权的 Agent 实际代验。alpha.23 的 448 项测试、46 行实验报告和窗口证据保留为历史，不作为 alpha.25 实测；父功能及开放 OBL 不关闭。

这是 MVP 规格 6.1 的可追踪明细，不改变产品范围或冻结技术方案。2026-09-21 起新增迭代使用本表；L1 已验收历史文档不补造承接或验收证据。每项仅一个主承接功能；其他功能是协作者，不承担模糊的共同关闭责任。

- 状态：待承接 → 实现中 → 待人工验收 → 已验收。验收可由用户执行，或在明确授权下由 Agent 代验；记录执行者、实际证据和限制，待人工验收状态在代验批次中表示待验收。只有范围得到真实验收后填写证据并关闭；父功能完成不自动关闭。
- 主承接功能开始时必须在迭代中声明全部所属 ID，并更新本表迭代链接。切片只承接部分时保持父功能未完成；其他项继续待承接，不得静默跳过。
- 本轮实际承接用 `obligations` 标记；剩余同父功能项用 `deferred-obligations` 标记并说明理由和后续切片。机器检查显式承接/延期覆盖，不强迫一个切片实现整个父功能。
- 改派须同步唯一主承接方、相关迭代及文末记录；改变行为或取消需求仍需用户确认。ID 不复用、不删除历史。
- 每轮同时填写继承约束检查：F-002；中文与浅深/系统外观；统一命令/键盘；内容安全与匿名日志。新增 UI 和模块不得因未单列 ID 而免除这些持续要求。
- 若某项没有引入缓存等适用对象，仍需在验收证据说明不适用的事实和用户确认，不以实现空对象来凑完成。
- 已关闭项只代表证据明确覆盖的切片范围；备注中的未来接入必须关联未关闭 ID。已有 ID 能覆盖时复用，否则新增稳定 ID 与唯一主承接方，不重开已验收范围、不以基础切片关闭替代全产品验收。
- 运行 `bun run check:obligations` 检查 ID/承接方/状态/证据/迭代引用和真实规格状态。它不能理解语义、判断实现正确性或证明人类确实验收；评审必须核对实际内容。每轮选项介绍与验收关闭前人工核对本表。

| ID | 来源 | 主承接 | 未完成交付 | 状态 | 迭代记录 | 验收证据 |
| --- | --- | --- | --- | --- | --- | --- |
| OBL-001 | F-003 / G-01～G-04、Q-28 | F-012 | buffer/disk revision 分离、身份与基线 hash；增量 Patch 传输，失配拒绝与权威重同步 | 已验收 | [F-012b](./iterations/F-012b-incremental-save-channel.md) | 2026-09-25 用户确认 alpha.17 验收通过，见迭代第 7 节；关闭显式保存消费者范围，不代表每键同步。未来解析消费者的版本生命周期仍由 F-012 后续切片承接，四项延期与父功能未完成边界保留。 |
| OBL-002 | F-003 / G-01、G-02、G-04 | F-015 | write 服务接入与运行时载荷、权限、版本复核；稳定错误 | 已验收 | [F-015a](./iterations/F-015a-manual-save.md) | 2026-09-22 用户明确确认 F-015a 验收通过；见迭代第 7 节。 |
| OBL-003 | F-003 / Q-27、Q-28 | F-018 | 实测 1/10/50MB RPC 延迟、CPU、复制与内存，比较全量/二进制/chunk/patch；样本规模非性能门槛。F-018a 上行与 F-018b 全文下行实验已验收；F-018c 承接超长行自有装饰局部保护。严格单向、实际复制、逐行换行/token 及完整大文档保护余项仍开放，不以不可用指标冒充完成 | 实现中 | [F-018a](./iterations/F-018a-large-document-probe.md)、[F-018b](./iterations/F-018b-downlink-transfer-probe.md)、[F-018c](./iterations/F-018c-long-line-local-protection.md)、[F-018d](./iterations/F-018d-long-line-view-probe.md)、[F-018e](./iterations/F-018e-transport-observability.md)、[F-018f](./iterations/F-018f-long-line-rendering-protection.md)、[F-018g](./iterations/F-018g-dense-line-performance.md)、[F-018h](./iterations/F-018h-responsive-dense-line-editing.md)、[F-018i](./iterations/F-018i-large-document-open-interaction.md)、[F-018j](./iterations/F-018j-responsive-multiline-editing.md)、[F-018k](./iterations/F-018k-linear-hard-break.md) | 2026-09-27 用户总体验收本批切片范围通过；先前历史验收保持，完整余项仍开放，不关闭整项，证据见对应唯一迭代当前结论。 F-018d 真实 EditorView 长行交互与 F-018e 传输观测alpha.32 已于 2026-09-27 授权 Agent 代验通过（本片范围）；不以研究补证关闭完整责任。 F-018f 用户已确认保持软换行并授权开始源码 token 保护，alpha.33 于 2026-09-28 本片范围获用户总体验收通过，完整余项仍开放。 2026-09-28 F-018g alpha.34 诊断能力与有限归因证据于 2026-09-28 用户授权 Agent 代验通过；未交付生产优化、完整性能仍未解决，不关闭完整责任。 [F-018h](./iterations/F-018h-responsive-dense-line-editing.md) 局部承接输入响应优化：alpha.38 于 2026-09-28 用户总体验收本片范围通过；Text identity/requestId 非保存 revision，完整余项保持开放。 2026-09-28 F-018i alpha.43 真实磁盘观测与BOM正确性修复于2026-09-28用户总体验收本片范围通过；无提速结论，完整余项开放。 2026-09-28 F-018j alpha.47于2026-09-28用户总体验收本片范围通过；仅多行大文档解析路径选择，完整余项开放。 2027-01-01 F-018k alpha.416 已验连续空格扫描和实窗长文编辑，传输、内存及完整大文档保护余项开放。 |
| OBL-004 | F-003 / G-01、G-02 | F-025 | scan 受控服务、请求大小和授权校验 | 实现中 | [F-025a](./iterations/F-025a-safe-folder-workspace.md) | 2026-10-04 alpha.73 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中；本片局部承接，完整责任及后续消费者开放，F-025a-offline-final留最终人工，不断网。 |
| OBL-005 | F-003 / G-01、G-02、G-04 | F-027 | watch 受控服务与 identity/revision/hash 防陈旧提交 | 实现中 | [F-027a](./iterations/F-027a-open-document-external-changes.md)、[F-027b](./iterations/F-027b-controlled-directory-reconciliation.md)、[F-027c](./iterations/F-027c-directory-candidate-acceptance.md)、[F-027d](./iterations/F-027d-atomic-folder-rescan.md)、[F-027e](./iterations/F-027e-descriptor-directory-watch.md) | F-027a/b非离线局部已代验；F-027c内部安全接受/CASalpha.94非离线局部已受托代验通过，已提交推送d801710；F-027d可见安全重扫/原子分页alpha.96非离线局部已受托代验通过，已提交推送a635538，无自动watch。完整义务及各片offline-final开放，首次权限红未归因观察保留。 F-027e alpha.97 安全目录自动观察非离线本片经最终独立复核与主线确认受托代验通过，非用户亲验、Git待执行；仅局部承接，F-027e-offline-final开放。 |
| OBL-006 | F-003 / G-01、G-02 | F-064 | search/index 受控服务、运行时校验和稳定错误 | 待承接 | — | — |
| OBL-007 | F-004 / G-03、G-12、G-13 | F-025 | 目录根 opaque capability 与派生句柄生命周期；移除根撤销全部派生授权；真实卷语义去重 | 实现中 | [F-025a](./iterations/F-025a-safe-folder-workspace.md) | F-025a alpha.73非离线有限片已受托代验；协作消费者[F-061c](./iterations/F-061c-remove-folder-root.md)alpha175非离线有限片已受托代验，不迁移主责，不关闭完整责任、真实卷语义或后续消费者。两片offline-final均留最终人工，不断网。 |
| OBL-008 | F-004 / W-18、G-12 | F-025 | 首次目录扫描即不递归目录 symlink；文件 symlink 仅授权内普通文件，越界/失效/循环排除；F-026 消费同一过滤结果并验证文件树展示，不重复实现授权规则 | 实现中 | [F-025a](./iterations/F-025a-safe-folder-workspace.md) | 2026-10-04 alpha.73 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中；本片局部承接，完整责任及后续消费者开放，F-025a-offline-final留最终人工，不断网。 |
| OBL-009 | F-004 / G-12、G-13 | F-015 | 写入前复核目标及父目录，防路径替换，大小写/Unicode 碰撞按真实卷语义 | 已验收 | [F-015a](./iterations/F-015a-manual-save.md) | 2026-09-22 用户明确确认 F-015a 验收通过；见迭代第 7 节，安全及卷边界不变。 |
| OBL-010 | F-004 / G-12、G-13 | F-022 | 资产授权与 realpath 越界检查，不继承未授权 scope | 实现中 | [F-022a](./iterations/F-022a-local-reading-images.md)、[F-022b](./iterations/F-022b-directory-reading-images.md)、[F-022c](./iterations/F-022c-local-editing-images.md) | F-022c alpha142编辑PNG/JPEG非离线有限片受托Agent代验通过，非用户亲验；本轮授权/执行网络边界局部结果见唯一，Git待执行，完整义务、自然IME/极端canonical及offline-final仍开放。 F-022b alpha.74 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中。F-022b-offline-final 留最终人工。 2026-10-04 alpha.69 非离线本片受托Agent代验通过，非用户亲验，独立双轴0阻断；局部承接单独文档 PNG/JPEG 只读资产，目录根等后续范围开放；子项 F-022a-offline-final 留最终人工，不执行断网，完整义务不关闭。 |
| OBL-011 | F-004 / G-13 | F-027 | 可靠外部身份跟随，保留 documentId，无法可靠识别时不猜测 | 待承接 | — | F-027a与[F-027b](./iterations/F-027b-controlled-directory-reconciliation.md)明确延期可靠身份跟随，不猜rename；同路径候选稳定性不是documentId跟随，完整责任待承接。 |
| OBL-012 | F-005 / Q-26 | F-012 | 编辑解析任务取消、优先级、generation/revision、限并发和有界队列；过期结果拒绝。F-012g 承接当前控制器生命周期回归，统一调度与完整取消证据仍开放，不冒充全部受 L3 阻塞 | 实现中 | [F-012g](./iterations/F-012g-editor-lifecycle-regression.md)、[F-012i](./iterations/F-012i-parser-lifecycle-probe.md)、[F-012j](./iterations/F-012j-latest-parser-work.md) | 2026-09-27 用户总体验收本批切片范围通过；先前历史验收保持，完整余项仍开放，不关闭整项，证据见对应唯一迭代当前结论。 F-012i 当前解析调度/销毁取消实测alpha.32 已于 2026-09-27 授权 Agent 代验通过（本片范围）；不改变生产调度策略或关闭完整责任。 2026-09-28 F-012j 已选、alpha.40 于 2026-09-28 用户总体验收本片范围通过，仅局部承接，完整余项开放。 |
| OBL-013 | F-005 / Q-26 | F-019 | 阅读解析任务取消、优先级、限流和结果版本隔离 | 实现中 | [F-019a](./iterations/F-019a-canonical-commonmark-foundation.md)、[F-019b](./iterations/F-019b-current-document-canonical-parsing.md) | 2026-10-01 alpha.55本片获用户总体验收；2026-10-03 F-019b alpha.58当前文档管线获授权Agent代验通过，独立复核无阻断，非用户亲验；运行中取消实操未捕获，由受控测试覆盖。完整阅读任务及多消费者优先级等责任保留，OBL-021延期，不关闭整项。 |
| OBL-014 | F-005 / Q-26 | F-024 | 重模块加载/渲染的取消、限流、优先级和过期提交隔离 | 实现中 | [F-024a](./iterations/F-024a-fence-language-loading.md)、[F-024b](./iterations/F-024b-visible-fence-parsing.md)、[F-024c](./iterations/F-024c-fence-worker.md)、[F-024d](./iterations/F-024d-fence-span-transport.md)、[F-024e](./iterations/F-024e-visible-fence-colors.md)、[F-024f](./iterations/F-024f-fence-viewport-reuse.md)、[F-024g](./iterations/F-024g-dense-fence-colors.md)、[F-024h](./iterations/F-024h-dense-fence-lines.md)、[F-024i](./iterations/F-024i-fence-language-registry.md)、[F-024k](./iterations/F-024k-independent-json-fences.md)、[F-024l](./iterations/F-024l-fence-worker-reuse.md)、[F-024m](./iterations/F-024m-overlapping-fence-highlights.md)、[F-024n](./iterations/F-024n-reader-fence-overlap.md)、[F-024o](./iterations/F-024o-fence-retry-limit.md)、[F-024p](./iterations/F-024p-reader-fence-paint-failures.md)、[F-024q](./iterations/F-024q-inflight-fence-modules.md)、[F-024r](./iterations/F-024r-fence-view-concurrency.md)、[F-024s](./iterations/F-024s-fence-shared-queue.md)、[F-024t](./iterations/F-024t-fence-batch-admission.md)、[F-024u](./iterations/F-024u-fence-focus-retry.md)、[F-024v](./iterations/F-024v-shared-fence-views.md)、[F-024w](./iterations/F-024w-fence-permission-reuse.md)、[F-024x](./iterations/F-024x-three-visible-fence-views.md)、[F-024y](./iterations/F-024y-fence-capacity-retry.md)、[F-024z](./iterations/F-024z-wk-fence-saturation.md)、[F-024aa](./iterations/F-024aa-fence-module-costs.md)、[F-024ab](./iterations/F-024ab-fence-window-limit.md)、[F-024ac](./iterations/F-024ac-fence-window-queue.md)、[F-024ad](./iterations/F-024ad-wk-fence-window-queue.md)、[F-024ae](./iterations/F-024ae-fence-edit-bursts.md) | 2027-01-01 主窗解析实验仅承接同模块在途合并和需求失效。多模块限流、优先级、渲染取消及结果交付仍开放。F-024b 承接单视图延后解析与过期结果隔离。F-024c 后台实验验证单视图取消与请求归属。F-024d 核对区间回执与在途请求的对应关系。F-024e 承接单视图装饰失效。F-024f 仅翻页时保留仍合格的装饰。F-024g 验证密集标记回退与失效。F-024h 核对逐行回退与失效。F-024i 核对别名共用在途加载、失效与失败隔离。F-024k 核对两组任务的失效及失败隔离。F-024l 核对同批滚动时不打断正常请求，以及需求变化后的失效。F-024m 仅保留当前合格且已完成的代码块，覆盖局部失败和过期返回。F-024n 核对独立阅读窗的折叠、迟到、失效和失败隔离。F-024o 限定失败重试并核对拆分后取消和过期隔离。F-024p 核对阅读窗绘制失败时的局部降级和同步失效。F-024q 核对在途解析的交接、取消与失效。F-024r 核对多视图逆序交付、发送后取消及迟到结果隔离。F-024s 在隔离队列验证活动视图优先、合并、部分入队、取消和失效。F-024t 核对部分接收、让位、暂停和取消时嵌套提交的归属。F-024u 验证焦点优先、让位重试和迟到任务失效。F-024v 在真实文件移区实验核对两篇文档的高亮、焦点和切换模式后的请求。F-024w 验证单独切换权限时保留在途工作和其他配置变化时的失效。F-024x 核对三视图卸载、重新挂载和失效。F-024y 核对语法队列空位补发与取消。F-024z 核对实窗满载后延后的脚本请求和自动补发。F-024aa 核对两类语法交错交付时的取消与迟到结果。F-024ab 对照窗口合计限流下的等待和取消。F-024ac 验证计时前等待、焦点优先和取消补发。F-024ad 核对两类语法同轮发送和静止补发。F-024ae 核对连续编辑时取消、交付和静止文档的进度。 |
| OBL-015 | F-005 / Q-26 | F-025 | 目录扫描取消、优先级、有界调度与 latest-wins | 实现中 | [F-025a](./iterations/F-025a-safe-folder-workspace.md) | 2026-10-04 alpha.73 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中；本片局部承接，完整责任及后续消费者开放，F-025a-offline-final留最终人工，不断网。 |
| OBL-016 | F-005 / Q-26 | F-027 | watch 合并调度、取消、限流及 generation/revision 隔离 | 实现中 | [F-027a](./iterations/F-027a-open-document-external-changes.md)、[F-027b](./iterations/F-027b-controlled-directory-reconciliation.md)、[F-027c](./iterations/F-027c-directory-candidate-acceptance.md)、[F-027d](./iterations/F-027d-atomic-folder-rescan.md)、[F-027e](./iterations/F-027e-descriptor-directory-watch.md) | F-027a/b非离线局部已代验；F-027c有界接受/回执及共享调度alpha.94非离线局部已受托代验通过，已提交推送d801710；F-027d可见安全重扫/原子分页alpha.96非离线局部已受托代验通过，已提交推送a635538。完整watch及各片offline-final仍开放。 F-027e alpha.97 安全目录自动观察非离线本片经最终独立复核与主线确认受托代验通过，非用户亲验、Git待执行；仅局部承接，F-027e-offline-final开放。 |
| OBL-017 | F-005 / Q-26 | F-063 | Quick Open 连续查询取消、优先级、有界调度与过期结果隔离 | 实现中 | [F-063a](./iterations/F-063a-quick-open.md) | alpha183选择/焦点原红实际补验及alpha182沿用路径经独立最终复核与主线有限批准通过；自然IME/离线/极端实际大树未测，完整区域与后续MRU消费者保持开放，不关闭父义务。 |
| OBL-018 | F-005 / Q-26 | F-064 | 搜索/索引任务取消、优先级、有界调度和过期结果隔离 | 待承接 | — | — |
| OBL-019 | F-005 / Q-26 | F-070 | 前台/扫描/索引/恢复任务联合优先级与背压收敛 | 待承接 | — | — |
| OBL-020 | F-005 / Q-22 | F-012 | 编辑派生缓存分类配额、总上限与 LRU/成本淘汰；权威编辑状态不可驱逐。F-012h 承接当前非活动解析状态回收；分类字节预算与未来消费者仍开放 | 实现中 | [F-012h](./iterations/F-012h-inactive-parser-cache.md)、[F-012k](./iterations/F-012k-editor-derived-cache-budget.md) | 2026-09-27 用户总体验收本批切片范围通过；先前历史验收保持，完整余项仍开放，不关闭整项，证据见对应唯一迭代当前结论。 2026-09-28 F-012k 已选、alpha.40 于 2026-09-28 用户总体验收本片范围通过，仅局部承接，完整余项开放。 |
| OBL-021 | F-005 / Q-22 | F-019 | 解析派生缓存分类配额、总上限、淘汰及观测 | 待承接 | — | — |
| OBL-022 | F-005 / Q-22 | F-024 | 重模块/渲染缓存分类配额、总上限、淘汰及观测 | 实现中 | [F-024a](./iterations/F-024a-fence-language-loading.md)、[F-024b](./iterations/F-024b-visible-fence-parsing.md)、[F-024c](./iterations/F-024c-fence-worker.md)、[F-024d](./iterations/F-024d-fence-span-transport.md)、[F-024e](./iterations/F-024e-visible-fence-colors.md)、[F-024f](./iterations/F-024f-fence-viewport-reuse.md)、[F-024g](./iterations/F-024g-dense-fence-colors.md)、[F-024h](./iterations/F-024h-dense-fence-lines.md)、[F-024i](./iterations/F-024i-fence-language-registry.md)、[F-024k](./iterations/F-024k-independent-json-fences.md)、[F-024l](./iterations/F-024l-fence-worker-reuse.md)、[F-024m](./iterations/F-024m-overlapping-fence-highlights.md)、[F-024n](./iterations/F-024n-reader-fence-overlap.md)、[F-024o](./iterations/F-024o-fence-retry-limit.md)、[F-024p](./iterations/F-024p-reader-fence-paint-failures.md)、[F-024q](./iterations/F-024q-inflight-fence-modules.md)、[F-024r](./iterations/F-024r-fence-view-concurrency.md)、[F-024s](./iterations/F-024s-fence-shared-queue.md)、[F-024t](./iterations/F-024t-fence-batch-admission.md)、[F-024u](./iterations/F-024u-fence-focus-retry.md)、[F-024v](./iterations/F-024v-shared-fence-views.md)、[F-024w](./iterations/F-024w-fence-permission-reuse.md)、[F-024x](./iterations/F-024x-three-visible-fence-views.md)、[F-024y](./iterations/F-024y-fence-capacity-retry.md)、[F-024z](./iterations/F-024z-wk-fence-saturation.md)、[F-024aa](./iterations/F-024aa-fence-module-costs.md)、[F-024ab](./iterations/F-024ab-fence-window-limit.md)、[F-024ac](./iterations/F-024ac-fence-window-queue.md)、[F-024ad](./iterations/F-024ad-wk-fence-window-queue.md)、[F-024ae](./iterations/F-024ae-fence-edit-bursts.md) | 2027-01-01 主窗解析实验仅承接单窗一种语言的复用和次数观察。多模块配额、成本与淘汰仍开放。F-024b 承接单视图输入上限与汇总观测。F-024c 后台实验限制输入量和工作线程实例数。F-024d 限定区间数组的传输量。F-024e 观察可见标记数及同步更新成本。F-024f 观察翻页复用和编辑清除成本。F-024g 对照光标位置和等长行的标记密度。F-024h 核对跳过行数和保留区间。F-024i 核对注册表按窗口复用。F-024k 核对两种模块的同窗复用和视图释放。F-024l 核对同批请求、创建及终止次数，不据此推算内存。F-024m 核对部分重叠时的请求及整批预算，不缓存正文。F-024n 核对独立阅读窗的整批预算、范围复用与释放。F-024o 核对每文档的失败计数、共享导入及版本隔离。F-024p 核对可见块的绘制重试次数、解析请求数与范围释放。F-024q 核对跨批次的解析请求数、延迟回执与释放。F-024r 分别统计创建、终止及关闭事件，尚未测量 WK 线程与堆回收。F-024s 在隔离脚本核对复用、容量及故障重建时的关闭事件。F-024t 核对等待容量、两类 Worker 复用与最后一个视图释放。F-024u 验证每种语法一个等待位时只补发缺失的任务，正式配额仍待定。F-024v 记录移区实验窗口两种语法的线程创建、终止与请求次数，正式容量未定。F-024w 对照移区实验中主副区往返的请求增量与关闭后的线程计数。F-024x 核对三视图共享线程的请求与终止计数。F-024y 核对等待容量不变时的请求次数与释放。F-024z 观察实窗满载时的线程、请求与着色区间计数。F-024aa 计量两个模块合计在途的请求、输入和区间数组。F-024ab 核对两种调度下的输入与回执峰值。F-024ac 仅在分栏实验约束两类在途文本的合计额度。F-024ad 核对实窗首批输入合计达到和超出额度的边界。F-024ae 核对替换版本时的发送、复用与终止计数。 |
| OBL-023 | F-005 / Q-22 | F-025 | 扫描派生缓存分类配额、总上限、淘汰及观测 | 实现中 | [F-025a](./iterations/F-025a-safe-folder-workspace.md) | 2026-10-04 alpha.73 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中；本片局部承接，完整责任及后续消费者开放，F-025a-offline-final留最终人工，不断网。 |
| OBL-024 | F-005 / Q-22 | F-039 | 多文档可重建缓存统一配额/总上限/LRU观测；文本、撤销、模式、锚点和 revision 永不驱逐 | 实现中 | [F-039c](./iterations/F-039c-inactive-cache-inventory.md)、[F-039d](./iterations/F-039d-editing-image-pool.md)、[F-039e](./iterations/F-039e-shared-image-budget.md)、[F-039f](./iterations/F-039f-image-budget-retry.md)、[F-039g](./iterations/F-039g-visible-image-ownership.md)、[F-039h](./iterations/F-039h-shared-view-image-budget.md)、[F-039i](./iterations/F-039i-collapsed-image-views.md)、[F-039j](./iterations/F-039j-retain-image-priority.md)、[F-039k](./iterations/F-039k-continuous-image-edits.md)、[F-039l](./iterations/F-039l-visible-cache-inventory.md)、[F-039m](./iterations/F-039m-async-tree-ownership.md)、[F-039n](./iterations/F-039n-reuse-ready-long-document-tree.md)、[F-039o](./iterations/F-039o-remount-parser-wakeup.md)、[F-039p](./iterations/F-039p-first-viewport-folds.md)、[F-039q](./iterations/F-039q-shared-tree-accounting.md)、[F-039r](./iterations/F-039r-tree-ownership-by-visibility.md)、[F-039s](./iterations/F-039s-multitab-tree-budget.md)、[F-039t](./iterations/F-039t-shared-editor-cache-snapshot.md)、[F-039u](./iterations/F-039u-long-document-image-budget.md)、[F-039v](./iterations/F-039v-deferred-parser-unmount.md)、[F-039w](./iterations/F-039w-reclaimable-editor-caches.md)、[F-039x](./iterations/F-039x-editor-index-snapshot.md)、[F-039y](./iterations/F-039y-cache-pressure-order.md)、[F-039z](./iterations/F-039z-cache-pressure-hysteresis.md)、[F-039aa](./iterations/F-039aa-controller-cache-reuse.md)、[F-039ab](./iterations/F-039ab-wk-parser-reuse.md)、[F-039ac](./iterations/F-039ac-deferred-parser-budget.md)、[F-039ad](./iterations/F-039ad-parser-accounting-cost.md)、[F-039ae](./iterations/F-039ae-main-parser-ownership.md)、[F-039af](./iterations/F-039af-main-parser-reuse.md)、[F-039ag](./iterations/F-039ag-main-tab-switch-timing.md)、[F-039ah](./iterations/F-039ah-main-parser-admission.md)、[F-039ai](./iterations/F-039ai-bounded-parser-grace.md)、[F-039aj](./iterations/F-039aj-main-parser-grace.md)、[F-039ak](./iterations/F-039ak-parser-publication-check.md)、[F-039al](./iterations/F-039al-shared-image-parser-budget.md)、[F-039am](./iterations/F-039am-main-image-accounting.md)、[F-039an](./iterations/F-039an-main-image-parser-budget.md)、[F-039ao](./iterations/F-039ao-main-cache-rotation.md)、[F-039ap](./iterations/F-039ap-main-cache-mixed-costs.md)、[F-039aq](./iterations/F-039aq-bounded-multi-parser-grace.md)、[F-039ar](./iterations/F-039ar-main-multi-tab-timing.md)、[F-039as](./iterations/F-039as-main-image-read-budget.md)、[F-039at](./iterations/F-039at-main-image-inflight.md)、[F-039au](./iterations/F-039au-source-highlight-lifetime.md) | 2027-01-01 已验后台字段、图片计量、共享池补位实验和编辑池重试，隔离主副区图片归属、共享补位及压缩释放已代验，已验短时编辑和持续输入后的优先恢复、删除定义后补位，已测多视图树和索引、长文重挂后的重复树及复用修正，已验同步重挂后的慢回复刷新，已修正完整后台树的首屏标题索引，已验控制器按需跨根去重计量以及活动、其他可见和后台文档的归属，已测 1 至 50 篇标签下可见语法树的软预算超额，分栏实验窗口已验树与共享图片池合计、压缩补位与关闭归零，已核对长文大图同屏与活动文档压缩时的保留量，已修正延迟卸载与超限拒绝触发的解析竞争，双篇实验已核对结构索引估算与后台独占量，分栏实窗已验索引与分类汇总，隔离实验已验压力下的后台保留顺序、共享引用及滞回与按需恢复的差别，隔离控制器已验小文档保留与按需恢复，分栏实验实窗已验重挂复用和长文触发释放、输入后自动回收与可见项保护，已对照复用解析估算时的保留决定和核算成本，已验普通输入规则下后台交易和延迟回复的归属，普通窗口实验已验实际重挂复用与超额释放，已测四组标签切换耗时及活动树不完整时的提前释放，已在隔离控制器验证有限暂留与到期复核，普通窗口对照未见 200 ms 暂留带来复用收益，改为活动树发布后复查已验同组树与索引各命中 10/10，分栏实验已验图片增长触发后台解析释放与可见副区保护，普通主窗实验已验图片计量随视图切换与关闭，已验主窗实验在大图加载后释放后台解析并保留草稿与撤销，两轮等成本短文实测确认按最近访问顺序保留，已验跳过放不下的文档后保留更小候选，主窗实验多篇暂留已验共享额度与重挂复用，四篇轮换已对照复用与挂载耗时，普通主窗已验跨标签限制在途图片请求，已核对无图片视图时的在途计量，已验源码高亮随视图销毁，完整配额及淘汰仍开放 |
| OBL-025 | F-005 / Q-22 | F-063 | 文件名查询缓存纳入分类配额与总上限；无缓存时记录不适用理由 | 实现中 | [F-063a](./iterations/F-063a-quick-open.md) | 无跨查询缓存；查询暂存与probe响应纳联合模型并有定向释放回归，非实测堆峰值。alpha183有限实测经独立最终复核与主线有限批准通过，极端实际大树与后续消费者保持开放。 |
| OBL-026 | F-005 / Q-22 | F-064 | 搜索/索引可重建缓存分类配额、总上限、淘汰及观测 | 待承接 | — | — |
| OBL-027 | F-007 / U-01 | F-012 | 编辑模式基础装饰外观接入，切换 token 不触发重解析；F-012c 覆盖标题、粗体、斜体和行内代码及标题缩进修复；未来扩展外观由未关闭 OBL-068（F-012 主承接、F-042 协作）继承验证，不以本片关闭替代 | 已验收 | [F-012c](./iterations/F-012c-basic-live-formatting.md) | 2026-09-26 用户确认 alpha.19 标题修复验收通过，连同 alpha.18 基础验收关闭本片范围；见迭代第 5 节末尾。其余延期及父功能未完成状态不变。 |
| OBL-028 | F-007 / U-01 | F-013 | 当前 CommonMark 基础源码高亮外观接入，不因切换外观重解析；统一等宽/字号/常规字重、仅颜色语法；未来扩展外观由 OBL-069 保留 | 已验收 | [F-013a](./iterations/F-013a-source-mode-foundation.md) | 2026-09-26 用户确认 alpha.21 验收通过，见迭代第 8 节；仅关闭本片基础外观范围，未来扩展归 OBL-069，父功能未完成。 |
| OBL-029 | F-007 / U-01 | F-021 | 独立阅读主题与 App 外观边界，不误以外壳主题替代正文主题 | 实现中 | [F-021b](./iterations/F-021b-window-reading-themes.md) | 2026-10-04 alpha.66 非离线本片由受托Agent代验通过，双轴最终复核无阻断，非用户亲验；用户禁止继续断网，稳定子项 [F-021b-offline-final](./iterations/F-021b-window-reading-themes.md#最终人工待验f-021b-offline-final2026-10-04) 留最终统一人工确认，仍未验收、不阻塞本片交付和后续。窗口恢复留 F-037、副区后续接入，完整义务不关闭。 |
| OBL-030 | F-008 / G-14、G-16 | F-020 | 富内容威胁语料、净化/CSP/协议；任何模式首次引入富内容前复验 Electrobun 2.0.1 的新窗/下载限制，解决仍存在的缺口；1.18.1 绕过为历史证据，升级不等于修复验收 | 实现中 | [F-020a](./iterations/F-020a-rich-content-security-foundation.md)、[F-020b](./iterations/F-020b-safe-commonmark-reading.md) | 2026-10-01 alpha.56本片用户总体验收通过，既有未实操与退出未归因历史保留；2026-10-03 F-020b alpha.62安全阅读消费者局部获授权Agent代验通过，非用户亲验。不先修原生或运行下载PoC，不把静态风险当入口可利用，完整义务保持开放。 |
| OBL-031 | F-008 / G-14、G-16 | F-022 | 本地/远程资源、SVG 等不可信资产的执行/网络/授权边界与恶意语料 | 实现中 | [F-022a](./iterations/F-022a-local-reading-images.md)、[F-022b](./iterations/F-022b-directory-reading-images.md)、[F-022c](./iterations/F-022c-local-editing-images.md) | F-022c alpha142编辑PNG/JPEG非离线有限片受托Agent代验通过，非用户亲验；本轮授权/执行网络边界局部结果见唯一，Git待执行，完整义务、自然IME/极端canonical及offline-final仍开放。 F-022b alpha.74 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中。F-022b-offline-final 留最终人工。 2026-10-04 alpha.69 非离线本片受托Agent代验通过，非用户亲验，独立双轴0阻断；本地 PNG/JPEG 阅读边界局部承接，远程/SVG/其他格式、编辑消费者及完整缓存留后续；F-022a-offline-final 留最终人工，完整义务不关闭。 |
| OBL-032 | F-008 / G-14、G-16 | F-023 | 原始 HTML 与未知围栏安全降级，frame/脚本禁止与恶意语料 | 实现中 | [F-023a](./iterations/F-023a-safe-reading-html.md) | 2026-10-04 alpha.70非离线本片受托Agent代验通过、非用户亲验，两路独立最终0阻断；独立完整阅读 HTML 零属性呈现局部承接，行内/资源属性/编辑/未知围栏余项开放；F-023a-offline-final 留最终人工，不断网，完整义务不关闭。 |
| OBL-033 | F-004、F-008 / G-03、G-26、W-04 | F-029 | 根集合/树/最近项持久数据独立版本、幂等可恢复迁移、备份提交与未来版本拒绝；恢复授权，失效时按需重授权，不复制正文、不启动全量遍历 | 实现中 | [F-029a](./iterations/F-029a-recent-standalone-files.md) | 2026-10-15 alpha145独立文件元数据存储及显式重新选择入口非离线有限片已代验；完整根/树/组合及平台持久授权恢复责任仍开放，离线留最终人工。 |
| OBL-034 | F-003、F-008 / G-04、G-26、M-14 | F-037 | 完整 session schema 版本、幂等可恢复迁移、备份提交与未来版本拒绝；跨重启文档稳定身份与会话关联 | 待承接 | — | — |
| OBL-035 | F-008 / G-26 | F-064 | index schema 独立版本、可重建数据迁移/重建与未来版本安全处理 | 待承接 | — | — |
| OBL-036 | F-008 / G-26 | F-066 | recovery schema 独立版本、权威草稿幂等可恢复迁移、备份提交与未来版本拒绝 | 待承接 | — | — |
| OBL-037 | F-008 / G-26 | F-067 | 新增排版偏好纳入配置版本/迁移/备份保护 | 待承接 | — | — |
| OBL-038 | F-008 / G-14、G-16、G-23 | F-073 | 跨模块恶意语料、安全边界及匿名日志配额/无正文凭据路径泄漏的汇合验证 | 待承接 | — | — |
| OBL-039 | F-009 / W-01 | F-025 | 欢迎页打开/加入文件夹入口，进入工作区消失，不强制教程或联网 | 实现中 | [F-025a](./iterations/F-025a-safe-folder-workspace.md) | 2026-10-04 alpha.73 非离线本片受托 Agent 代验通过，非用户亲验；完整义务仍实现中；本片局部承接，完整责任及后续消费者开放，F-025a-offline-final留最终人工，不断网。 |
| OBL-040 | F-009 / W-01、W-04 | F-029 | 欢迎页最近项入口、失效处理和清除，与工作区恢复衔接 | 实现中 | [F-029a](./iterations/F-029a-recent-standalone-files.md) | 2026-10-15 alpha145最近独立文件欢迎页入口/重选/清除非离线有限片已代验；工作区组合与完整恢复衔接后续承接，不关闭完整义务，离线最终人工开放。 |
| OBL-041 | F-006 / E-21、U-11 | F-012 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口。F-012g 承接已存在命令的实时只读/候选上下文回归，未来格式与分栏入口仍开放 | 实现中 | [F-012g](./iterations/F-012g-editor-lifecycle-regression.md) | 2026-09-27 用户总体验收本批切片范围通过；先前历史验收保持，完整余项仍开放，不关闭整项，证据见对应唯一迭代当前结论。 |
| OBL-042 | F-006 / E-21、U-11 | F-013 | 当前编辑/源码切换命令统一注册及上下文保护，仅快捷键、不新增按钮/菜单/命令面板入口；本片无拖放/分隔线；降级及阅读返回等后续命令接入由 OBL-070 保留 | 已验收 | [F-013a](./iterations/F-013a-source-mode-foundation.md) | 2026-09-26 用户确认 alpha.21 验收通过，见迭代第 8 节；仅关闭本片当前切换命令范围，后续归 OBL-070，父功能未完成。 |
| OBL-043 | F-006 / E-21、U-11 | F-014 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 已验收 | [F-014a](./iterations/F-014a-undo-ime-foundation.md) | 2026-09-22 用户确认 F-014a 验收通过，见迭代第 7 节；关闭当前原文底座范围，本片无拖放/分隔线。正式模式同一命令接入与上下文复验仍由 F-014 后续切片承接，父功能未完成。 |
| OBL-044 | F-006 / E-21、U-11 | F-015 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 已验收 | [F-015a](./iterations/F-015a-manual-save.md) | 2026-09-22 用户明确确认 F-015a 验收通过；见迭代第 7 节，本片无拖放/分隔线。 |
| OBL-045 | F-006 / E-21、U-11 | F-016 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 已验收 | [F-016a](./iterations/F-016a-single-file-readonly.md) | 2026-09-25 用户确认 alpha.14 验收通过，含深色选区修复复验，见迭代第 8 节；关闭当前单文件原文底座范围，本片无拖放/分隔线。完整目录工作区、正式模式与未来写交互的能力接入及上下文复验仍由 F-016 后续切片承接，父功能部分完成。 |
| OBL-046 | F-006 / E-21、U-11 | F-017 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 已验收 | [F-017a](./iterations/F-017a-close-unsaved-confirmation.md) | 2026-09-25 用户确认 alpha.15 验收通过，见迭代第 6 节；关闭当前单窗口常驻标签工作区范围，本片无拖放/分隔线。正式模式、副区域及恢复记录消费者的统一命令接入和上下文复验仍由 F-017 后续切片承接，父功能部分完成。 |
| OBL-047 | F-006 / E-21、U-11 | F-030 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-030a](./iterations/F-030a-mode-lifecycle-foundation.md) | 2026-10-03 F-030a alpha.62主区三模式命令局部获授权Agent代验通过，非用户亲验；副区等未来消费者与完整义务保持开放。 |
| OBL-048 | F-006 / E-21、U-11 | F-031 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-049 | F-006 / E-21、U-11 | F-032 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-050 | F-006 / E-21、U-11 | F-033 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-051 | F-006 / E-21、U-11 | F-034 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-052 | F-006 / E-21、U-11 | F-035 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-035q](./iterations/F-035q-real-region-fold-commands.md) | [F-039l](iterations/F-039l-visible-cache-inventory.md) 发现真实文件移区实验未注册标题折叠命令，alpha.393 已验活动文档折叠与压缩重挂，正式接入仍开放 |
| OBL-053 | F-006 / E-21、U-11 | F-036 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-054 | F-006 / E-21、U-11 | F-037 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-055 | F-006 / E-21、U-11 | F-038 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 待承接 | — | — |
| OBL-056 | F-006 / E-21、U-11 | F-041 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-041a](./iterations/F-041a-source-document-search.md)、[F-041b](./iterations/F-041b-source-single-replacement.md)、[F-041c](./iterations/F-041c-source-replace-all.md)、[F-041d](./iterations/F-041d-reading-visible-search.md) | alpha.112普通源码查找非离线受托代验通过，非用户亲验。F-041b逐项替换alpha.114非离线本片经最终独立verifier 0剩余阻断、主线确认受托Agent代验通过，非用户亲验；关闭旧意图及113提示P2修正后两轴无代码阻断，源码/包内Bun仓库均885/20840，F-041b已提交推送678000d9e0b1a526973f3a42bbfa87d13b4a461a，远端一致、当时clean；F-041c成本保护补实验及最小生产方案已独立复核，已实现构建alpha.120、源码/包内Bun仓库各936项及独立代码两轴通过，真实WK收尾及最终独立Spec/Standards均无阻断，主线确认非离线受托代验通过，Git待实际执行；F-014c已交付，不关闭本义务，F-041c-offline-final留最终人工；用户确认保留⌘H隐藏App、替换查找栏按钮进入，快捷键以后统一设计。2026-10-15 F-041d阅读同模式alpha158经最终两独立轴0必要阻断及主线正式批准非离线有限片受托Agent代验通过，非用户亲验，Git待实际执行；跨模式nearest未提交候选冻结保留，暂停旧模型发布，在同唯一迭代后续重评跨窗口需要，编辑模式及其他替换后续，完整F-041d、命令责任与父F-041保持开放；F-041a-offline-final与F-041b-offline-final留最终人工，不以切片关闭义务，失败/未实操边界见唯一迭代。 |
| OBL-057 | F-006 / E-21、U-11 | F-042 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-042a](./iterations/F-042a-inline-format-commands.md) 、[F-042b](./iterations/F-042b-native-inline-format-menu.md) | F-042b alpha.123原生三格式菜单非离线有限片经独立最终Spec/Standards 0必要阻断及主线批准受托代验通过，非用户亲验，Git待实际执行；局部承接本义务，SDK registry与未实测限制见唯一迭代，完整责任及F-042b-offline-final开放；alpha.111 三类行内格式命令本片非离线受托 Agent 代验通过，最终独立复核 0 剩余阻断、主线确认，Git 待实际执行，非用户亲验。失败与未实测边界保留；OBL-064 消费者协作、完整义务、父与 F-042a-offline-final 开放。 |
| OBL-058 | F-006 / E-21、U-11 | F-043 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-043j](./iterations/F-043j-selected-emphasis-completion.md)、[F-043i](./iterations/F-043i-selected-inline-code-completion.md)、[F-043a](./iterations/F-043a-source-line-wrapping.md)、[F-043b](./iterations/F-043b-contextual-pairing.md)、[F-043c](./iterations/F-043c-commonmark-list-continuation.md)、[F-043d](./iterations/F-043d-source-fence-indentation.md)、[F-043e](./iterations/F-043e-editing-fence-indentation.md)、[F-043f](./iterations/F-043f-commonmark-list-indentation.md)、[F-043g](./iterations/F-043g-commonmark-quote-indentation.md)、[F-043h](./iterations/F-043h-explicit-fence-completion.md) | F-043i反引号选区包裹alpha.124非离线有限片经独立最终Spec/Standards各0必要阻断、主线正式批准受托Agent代验通过，非用户亲验；工具组合转换路径与未实测限制见唯一，局部承接本义务，完整义务与F-043i-offline-final开放。 F-043h EOF显式围栏补齐alpha.122非离线有限片真实WK受托Agent代验通过，最终独立Spec/Standards各0必要阻断、主线正式批准，非用户亲验；源码953/27456、包内Bun仓库953/27457通过，Git待执行，局部承接本义务，完整义务与F-043h-offline-final开放； F-043g引用层级按用户A完整段落处理，alpha.121非离线有限片真实WK受托Agent代验通过、最终独立两轴0必要阻断、主线确认，非用户亲验，Git待执行；源码/包内Bun仓库各946项通过，邻接lazy亦可整次拒绝等限制见唯一迭代；必要分隔保留段落独立，未选块内容/层级/顺序保持，完整义务与离线最终人工开放。F-043f列表结构缩进alpha.119非离线本片经最终独立verifier0剩余阻断、主线正式批准受托Agent代验通过，非用户亲验，Git待执行；尾随兄弟归属B和必要空行规则已局部交付，复杂Tab/lazy/任务/大相关块等拒绝限制保留，完整义务及F-043f-offline-final开放。F-043e实际Git收据e242e92b1414ea27a2e6647ddf4cd89e37067363、远端一致，下述待Git为历史。[F-043e](./iterations/F-043e-editing-fence-indentation.md)编辑模式顶层围栏/段落Tab已按主线批准实现代码候选，源码912/26382及type/full lint通过，两独立lane0代码阻断，alpha118非离线本片经最终独立verifier0剩余阻断、主线正式批准受托代验通过，非用户亲验，Git待执行，完整义务与F-043e-offline-final开放。F-043d alpha.117非离线本片经最终独立verifier 0剩余必要阻断、主线正式确认受托Agent代验通过，非用户亲验；已提交推送3a6213aa02867dd1a90949071b83d9a7e33294f0，远端同SHA/当时clean；116问题与117实际复验见唯一，PID9762已退出且样本原样。F-043d-offline-final留最终人工，完整责任开放。F-043a/F-043b 本片已通过；F-043c alpha.109 非离线本片受托 Agent 代验通过，非用户亲验，Enter/Shift+Enter 经统一注册与公开 CM 入口，实时模式/权限/IME 守卫和真实 WK 回归见唯一迭代。Git 待实际执行。各片限制及 offline-final 留最终人工，父完整责任开放。 |
| OBL-059 | F-006 / E-21、U-11 | F-044 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-044a](./iterations/F-044a-source-line-navigation.md)、[F-044b](./iterations/F-044b-source-multiple-selections.md) | F-044a 非离线本片已受托代验通过；F-044b alpha.103 三项选择命令统一注册与上下文守卫本片通过，独立两轴 0 阻断、主线确认，自然 IME/Escape 用户亲验、其余受托代验。Git 待执行；完整责任及两片 offline-final 开放。 |
| OBL-060 | F-006 / E-21、U-11 | F-060 | 本功能命令统一注册；按选区/活动文档/模式上下文控制可用性，操作及拖放/分隔线有键盘等价入口 | 实现中 | [F-060a](./iterations/F-060a-reveal-current-document.md)、[F-060b](./iterations/F-060b-open-current-default-app.md)、[F-060c](./iterations/F-060c-reveal-workspace-item.md)、[F-060d](./iterations/F-060d-open-workspace-default-app.md) | alpha146当前文档Finder定位及alpha147默认应用打开命令/键盘已有限代验；alpha169树选中项Finder及alpha170树选中文件默认应用命令/键盘已真实有限代验；完整义务开放，离线留最终人工。 |
| OBL-061 | F-006 / E-21、U-11 | F-075 | 完整核心流程键盘汇合验收，包含拖放/分隔线等价入口及焦点可见 | 待承接 | — | — |
| OBL-062 | F-010 / W-24（既有完整范围） | F-012 | 局部编辑保持 BOM、未触及范围的混合 LF/CRLF 与末尾属性，不统一改写全文；新增行使用光标所在上下文主导风格 | 已验收 | [F-012a](./iterations/F-012a-memory-editing-foundation.md) | 2026-09-22 用户明确确认 F-012a 验收通过，包含选区修复复验；见迭代文末结论。 |
| OBL-063 | F-010 / W-24（既有完整范围） | F-015 | 保存保持 BOM、LF/CRLF 与混合未触及范围及末尾换行属性，不因保存统一转码或改写全文；与读取/编辑基线一致 | 已验收 | [F-015a](./iterations/F-015a-manual-save.md) | 2026-09-22 用户明确确认 F-015a 验收通过；见迭代第 7 节。 |
| OBL-064 | F-014 / OBL-043 后续范围 | F-014 | 正式编辑/源码模式共用撤销历史、同一命令与上下文复验；F-014b 当前模式回归随 alpha.23 于 2026-09-26 获用户总体验收通过，不补造逐项输入法操作；后续装饰/补全消费者仍保留，不以单片关闭整体 | 实现中 | [F-014b](./iterations/F-014b-cjk-mode-regression.md)、[F-014c](./iterations/F-014c-raw-only-history-guards.md) | F-014c alpha.115经最终独立verifier 0剩余阻断及主线确认非离线本片受托代验通过，非用户亲验；源码/包内Bun仓库均893/20929/143文件，已提交推送e492c6fb5c39a94268949f85558a3d5a43b24cc8，远端一致/当时clean；[F-043d](./iterations/F-043d-source-fence-indentation.md)仅历史/IME消费者协作；alpha.117基线感知缩进/lazy raw及历史/输入法工具路径非离线本片经最终独立verifier 0剩余必要阻断、主线确认受托代验通过，非用户亲验；F-043d已提交推送3a6213aa02867dd1a90949071b83d9a7e33294f0、远端一致；[F-043e](./iterations/F-043e-editing-fence-indentation.md)仅后续编辑模式历史/IME消费者，alpha118非离线本片经最终独立verifier0剩余阻断、主线确认受托代验通过，非用户亲验，Git待执行，不变更本义务主责；精确字节与上限seam证据和WK回归分列，不关闭完整义务，F-014c-offline-final留最终人工；不以通用插入问题推定F-041b失败。F-014b 当前消费者范围用户验收保持；[F-044b](./iterations/F-044b-source-multiple-selections.md) alpha.103 多选区历史及自然中文 IME 消费者本片通过，IME 用户亲验、历史受托代验；[F-043c](./iterations/F-043c-commonmark-list-continuation.md) alpha.109 列表消费者的历史及中文输入源工具路径本片受托代验通过，非用户亲验，原失败与未实测范围保留。不变更主承接 F-014，不关闭完整 CJK/未来消费者或 offline-final。 |
| OBL-065 | F-015 / 正式模式及后续消费者 | F-015 | 正式模式、副区与后续保存消费者复用同一安全保存链路，完整调度、保存期间状态与命令上下文复验；F-035 / F-065 / F-066 各自集成结果回链，不要求全部消费者先完成才能使用 F-015a | 实现中 | [F-015b](./iterations/F-015b-cross-mode-save-regression.md) | 2026-09-28 用户总体验收 alpha.33 当前模式切片范围通过，不补造逐项操作；未来消费者责任保持开放。 |
| OBL-066 | F-016 / OBL-045 后续范围 | F-016 | 目录工作区、正式模式和新增写交互接入只读能力及命令上下文；随 F-025 / F-030 / F-035 及相关写功能到位分片验证，不因当前单文件保护已验收而关闭 | 实现中 | [F-016b](./iterations/F-016b-cross-mode-permission-regression.md) | 2026-09-28 用户总体验收 alpha.33 当前模式切片范围通过，不补造逐项操作；未来消费者责任保持开放。 |
| OBL-067 | F-017 / OBL-046 后续范围 | F-017 | 正式模式、副区和恢复记录消费者的关闭/退出保护及命令上下文复验；F-035 复用 F-017a 后补副区验收，F-066 接入显式放弃使恢复记录失效，避免已放弃正文复活 | 实现中 | [F-017b](./iterations/F-017b-cross-mode-close-regression.md) | 2026-09-28 用户总体验收 alpha.33 当前模式切片范围通过，不补造逐项操作；未来消费者责任保持开放。 |
| OBL-068 | F-007 / OBL-027 后续范围 | F-012 | 后续编辑语法扩展与装饰的浅深/系统外观及主题切换不重解析验证；F-012d/e 已验收，F-012f 承接引用与分隔线外观；其他未来扩展仍保留同一开放责任，F-042 协作，不以单片关闭整体 | 实现中 | [F-012d](./iterations/F-012d-basic-list-presentation.md)、[F-012e](./iterations/F-012e-basic-code-fence-presentation.md)、[F-012f](./iterations/F-012f-basic-quote-rule-presentation.md)、[F-012l](./iterations/F-012l-basic-link-presentation.md)、[F-012m](./iterations/F-012m-basic-setext-heading-presentation.md)、[F-012n](./iterations/F-012n-basic-escape-entity-presentation.md)、[F-012o](./iterations/F-012o-basic-hard-break-presentation.md)、[F-012p](./iterations/F-012p-composed-syntax-regression.md) | 2026-09-27 用户总体验收本批切片范围通过；先前历史验收保持，完整余项仍开放，不关闭整项，证据见对应唯一迭代当前结论。2026-09-29 F-012l链接外观alpha.48本片于2026-09-29获用户总体验收通过；仅局部承接，不关闭完整余项。F-012m实现及本机自动验证完成，alpha.49构建及包内测试通过，已启动并做有限外观检查；2026-09-29用户总体验收alpha.49本片范围通过。 F-012n已实现、定向验证通过，全量复跑通过，alpha.50构建及包内测试通过，已启动并完成有限呈现/模式验证，2026-09-29用户总体验收alpha.50本片范围通过。 F-012o已验收（用户接受自动验收、免人工），仅局部承接，本机自动验证通过、alpha.51构建及包内测试通过，未启动窗口；用户于2026-09-29接受自动验收作为本片完成依据并免人工，本片已验收。 F-012p alpha.53于2026-09-29获用户总体验收通过，保留此前Agent代验及未实操边界，不补造逐项亲验，仅局部承接，完整余项开放。 |
| OBL-069 | F-007 / OBL-028 后续范围 | F-013 | 未来源码高亮扩展的浅深/系统外观及主题切换不重解析验证；F-042 协作，随 F-013 后续消费者落实，不以基础颜色高亮验收替代完整外观接入；仅追踪既有责任，不新增范围 | 实现中 | [F-013b](./iterations/F-013b-safe-source-fallback.md)、[F-013c](./iterations/F-013c-commonmark-source-highlighting.md) | 2026-09-27 用户接受 F-013b 受托 Agent 核心路径代验结果，本片已验收；未来消费者仍开放，不补造未重验项。 F-013c 当前 CommonMark 颜色补齐 alpha.32 已于 2026-09-27 获用户总体验收通过；未来扩展外观继续开放。 |
| OBL-070 | F-006 / OBL-042 后续范围 | F-013 | 源码安全降级、阅读前置模式返回等后续消费者的统一命令与上下文保护及键盘等价入口，随对应 F-013 / F-030 消费者到位回归；不以当前编辑/源码往返验收关闭；仅追踪既有责任，不新增范围 | 实现中 | [F-013b](./iterations/F-013b-safe-source-fallback.md)、[F-013d](./iterations/F-013d-reading-fault-recovery.md) | 2026-09-27 用户接受 F-013b 受托 Agent 核心路径代验结果，本片已验收；未来消费者仍开放，不补造未重验项。2026-10-13新增阅读无EditorView故障注入pending证据见F-045g唯一；2026-10-14 F-013d已实现，源码自动验证与独立代码两轴通过，alpha134非离线有限片已获主线批准受托Agent代验通过，非用户亲验，Git待实际执行；完整义务及offline-final保持开放，clean重开恢复不关闭该责任。 |

### 已验收范围与后续责任关联（2026-09-25）

- 2026-09-26 补充：OBL-028 / OBL-042 关闭 F-013a 当前基础源码外观及切换命令范围；未来源码扩展外观归 OBL-069（F-013 主承接、F-042 协作），后续降级/阅读返回命令上下文归 OBL-070（F-013 主承接）。不新增产品范围，不关闭父功能。
- 2026-09-26 补充：OBL-027 关闭基础装饰及标题修复范围；未来编辑语法扩展外观由未关闭 OBL-068 主承接，F-012 负责、F-042 协作，不新增产品范围。
- OBL-001 的显式保存验收保留；编辑解析消费者版本隔离归未关闭 OBL-012，阅读解析归 OBL-013，缓存分别归 OBL-020 / OBL-021。不把后台保存镜像当作已交付解析管线。
- OBL-043 / OBL-045 / OBL-046 的历史验收保留，其后续消费者分别由 OBL-064 / OBL-066 / OBL-067 显式承接；F-015 的完整消费者与调度余项归 OBL-065。
- OBL-034（F-037 会话）与 OBL-036（F-066 恢复）仍分别负责自身数据版本与迁移；首次持久化时共同确定跨重启身份、授权和显式放弃失效约定。F-066 还须实现增量日志、检查点、受限后台持久化以及恢复为 dirty、missing 和 Duplicate 分支，不仅是恢复弹窗；关闭保护集成回链 OBL-067。
- 未启动的消费者在对应迭代声明本表主承接责任；协作验收证据回链主承接记录，不制造两个主承接方。这里是未来责任登记，不是新增验收证据或冻结完整数据结构。

## 变更记录

- 2026-09-27 用户总体验收 F-012f / F-018c / F-012g / F-012h 通过：OBL-003 / OBL-012 / OBL-020 / OBL-041 / OBL-068 仅本片范围已验收，所有完整余项仍开放；父功能未完成。保留 CommonMark 无空格引用，未改代码或解析语法。

- 2026-09-27 用户批准 A/B 修正，当前实施中：引用连续区块、容器满宽水平线、正确引用围栏组合、长行基础结构保留而仅简化行内装饰。未构建新包，不关闭 OBL-068 / OBL-003 或父功能；先前“策略待确认”为历史反馈状态。

- 2026-09-27 用户反馈：本批 F-012f / F-018c 呈现不符预期，转待修改，方案待讨论；OBL-068 / OBL-003 保持实现中。F-012g/h 暂未发现问题，不等于总体或逐项通过，其他责任不关闭。

- 2026-09-27 L2 四片 alpha.27 已交付待集中人工验收：OBL-068 / OBL-003 / OBL-012 / OBL-041 / OBL-020 本片范围已有实现与自动验证，整项开放。OBL-065/066/067 补当前模式既有证据引用，不更换主承接、不冒充完整责任已验收。

- 2026-09-27 本批验收结束：F-012e alpha.26 与 F-013b 本片通过，后者为用户接受受托 Agent 代验结果；OBL-068 / OBL-069 / OBL-070 仅本片范围通过，未来扩展/阅读返回等消费者继续开放。C/D 既有验收不变，父功能不关闭，不补造未复验项。

- 2026-09-26 用户反馈：C / F-014b alpha.23 总体验收通过，OBL-064 当前消费者回归已验收，未来消费者仍开放，父 F-014 未完成；不补造逐项输入法操作。A 其余项通过，围栏显隐调整尚未打包、待复验，OBL-068 不关闭；B/D 尚未人工验证，OBL-069 / OBL-070 / OBL-003 保持开放。

- 2026-09-26 实测补充：alpha.23 本机与包内 Bun 最终各 448 项通过；包内首次并行权限测试波动与重跑证据留唯一迭代，不隐去。真实报告 46 行（45 成功、1 不支持）、六条下行成功，实验自动退出；A 浅色及 B 两类隔离、继续编辑保存已有窗口证据，正常启动无实验入口。真实 IME、深色及完整选区/历史仍人工，OBL 全部开放、无用户验收结论。

- 2026-09-26：四片统一构建交付 alpha.23（hash `3ukcs6yqf2ef9`），全部待人工验收；448 项测试 / 3195 断言 / 68 文件通过。OBL-068 的列表历史已验收范围保持，新增围栏范围待验收；OBL-069 / OBL-070 本片降级待验收，未来范围开放；OBL-064 实现中，真实 IME 留人工；OBL-003 全文下行实际实验尚运行、无最终结果。所有 OBL 整项及父功能不关闭。

- 2026-09-26：用户批次授权按 A F-012e → B F-013b → C F-014b → D F-018b 推进并最终统一人工验收。OBL-068 增加 F-012e 回链，F-012d 列表已验收历史保留；OBL-069 / OBL-070 关联实现中的 F-013b；OBL-064 关联已授权未实现 F-014b，OBL-003 增加 F-018b 回链。各项均保持开放，其他未来责任不取消；本批尚未构建交付，最后已交付 alpha.22，不宣称后续包或验收完成。

- 2026-09-26：用户确认 F-012d alpha.22 验收通过并要求进入下一轮；OBL-068 仅列表外观范围已验收，其他未来扩展仍开放，整项保持实现中；三项延期及父功能未完成状态不变。不补造逐项用户操作，不自动选择下一项或执行 Git。

- 2026-09-26 补充：alpha.22 样本在先前自动化超时后恢复读取，实际窗口验证基础列表圆点/原编号/激活标记、源码完整标记往返及任务原文、代码/HTML不误装饰。中文 IME、深色、完整复制保存与软换行专项仍留人工；工具超时不作性能结论，OBL-068 整项仍开放。

- 2026-09-26：F-012d alpha.22（hash `hq9fjhk765f2`）已交付待人工验收，全量 420 项测试与独立两轴复核通过；新版已启动，打开样本自动化超时，实际列表交互仍留人工。OBL-068 整项保持实现中、仅本片列表范围待验收，不关闭其他未来扩展；父功能及三项延期不变。

- 2026-09-26：用户授权推荐 F-012d 列表基础排版推进人工验收，OBL-068 进入实现中，本片仅承接列表外观、整项继续开放；其他未来编辑扩展仍由同 ID 保留，不新增 ID 或关闭父功能。OBL-012 / OBL-020 / OBL-041 延期，尚未交付或验收。

- 2026-09-26：用户确认 F-013a alpha.21 验收通过并进入下一轮；OBL-028 / OBL-042 关闭本片基础范围，新增 OBL-069 / OBL-070 显式保留既有未来外观及命令责任，迭代列为延期。用户总体确认不补造逐项操作，父功能及其他延期保持；不修改代码、版本或 Git。

- 2026-09-26：F-013a 纯代码源码样式 alpha.21 已构建交付（hash `2g8sxm1ncmwm0`），本机全量 413 项测试及独立复核通过；尚未启动新包或完成真实窗口复验，旧版未强退。OBL-028 / OBL-042 继续待人工验收、不关闭，alpha.20 历史和父功能边界保留。

- 2026-09-26：用户确认 F-013a 源码呈现调整为统一等宽字体/字号/常规字重、仅颜色高亮，去除粗体/斜体/链接下划线/行内代码背景；计划 alpha.21 尚未构建交付，alpha.20 历史证据不改写。OBL-028 / OBL-042 不关闭，父功能及原后续范围保留。

- 2026-09-26：F-013a alpha.20（hash `zsxy0ahkqunh`）已交付，OBL-028 / OBL-042 转待人工验收、不关闭；本机与包内 Bun 各 412 项测试、独立两轴复核及真实窗口模式/选区/历史/保存回归通过。真实 IME、双标签、长文滚动与浅色外观留人工，父 F-013 及其他后续范围未完成。

- 2026-09-26：用户选择 A 并授权 F-013a 源码模式基础推进人工验收，OBL-028 / OBL-042 转实现中；尚未交付或验收。仅编辑/源码快捷键切换、共享状态及当前基础高亮，自动异常降级和完整后续范围不取消，父 F-013 未完成；OBL-064～067 仅回归当前消费者、不关闭。

- 2026-09-26：新增 OBL-068 显式追踪 OBL-027 基础验收之外的既有编辑扩展外观责任，唯一主承接为 F-012、F-042 协作；本片声明延期，保持待承接，不新增产品范围或重开已验收基础范围。

- 2026-09-26：用户确认 alpha.19 标题修复验收通过并进入下一轮，OBL-027 本片基础装饰及标题修复范围关闭；未来扩展外观由 F-012 / F-042 后续切片继承验证。OBL-012 / OBL-020 / OBL-041 继续延期，父功能未完成；不补造逐项操作，不改写历史验证证据，不授权 Git 或自动开发下一项。

- 2026-09-26：标题缩进修复 alpha.19 已构建交付（hash `1k4fgrxx9s6d3`），全量 404 项测试及独立复核通过；OBL-027 转为待人工验收、不关闭。尚未启动新包或完成真实窗口像素复验，alpha.18 基础验收历史与其余责任不变。

- 2026-09-26：用户授权 F-012c 标题缩进修复，OBL-027 转为实现中，计划 alpha.19；当前尚未构建交付，不记修复已验收。alpha.18 基础验收保留，其他延期及父功能未完成状态不变。

- 2026-09-25：用户确认 F-012c alpha.18 验收通过，同时反馈正文 Markdown 标题缩进不齐，原因待诊断；OBL-027 暂不关闭，待修复复验。代码围栏及列表样式不属本片，后续范围未取消；OBL-012 / OBL-020 / OBL-041 与父功能未完成边界保持。不补造逐项用户操作，不改写历史证据。

- 2026-09-25：F-012c alpha.18 实现、自动验证及独立复核完成，OBL-027 本片基础装饰范围进入待人工验收；OBL-012 / OBL-020 / OBL-041 继续延期。真实输入法、选区手感等等待用户确认，不关闭父功能或遗留项。
- 2026-09-25：用户确认 F-012c 范围并授权推进人工验收，OBL-027 本片基础装饰范围进入实现中；OBL-012 / OBL-020 / OBL-041 延期，OBL-001 / OBL-062 既有验收不变。不关闭其他模式、扩展或父功能。

- 2026-09-25：用户批准全 MVP 依赖校正。OBL-008 由尚未启动的 F-026 改派 F-025，确保首次扫描即落实安全，F-026 保留展示集成；无既有承接迭代需迁移。新增 OBL-064～OBL-067 记录既有未完成范围，并在 F-014a～F-017a 追加追踪说明；原验收和历史决定不变。OBL-030 区分历史漏洞与 2.0.1 待验证责任，不因升级自动关闭。

- 2026-09-25：用户明确“验收通过。进入下一轮迭代”，F-012b alpha.17 已验收，OBL-001 保存消费者范围关闭；未来解析消费者版本生命周期仍留后续 F-012，不是每键后台同步。OBL-012 / OBL-020 / OBL-027 / OBL-041 延期、OBL-062 既有验收、普通 1 MiB 与 F-018 余项不变，父 F-012 未完成。不补造逐项用户动作或改写未测记录，不自动选择下一轮或执行 Git。

- 2026-09-25：F-012b alpha.17 构建完成，OBL-001 转为待人工验收；两套 Bun 各 390 项测试及单样本真实窗口连续增量保存通过，双标签、IME、主题与选区留人工验证。仅显式保存使用 patch，不是每键同步；四项延期、OBL-062 既有验收、普通 1 MiB 和 F-018 / OBL-003 余项不变，父 F-012 未完成。

- 2026-09-25：用户选择 A 并授权 F-012b 推进到人工验收，OBL-001 转为实现中。仅将增量 patch 与失配重同步接入显式保存消费者，不做每键后台同步；OBL-012 / OBL-020 / OBL-027 / OBL-041 保持待承接，OBL-062 已验收结论不变。尚未交付，父 F-012 未完成；普通 1 MiB、F-018 / OBL-003 余项保留。

- 2026-09-25：用户确认 F-018a alpha.16“验收通过”，本实验切片已验收；不补造逐项用户操作，不修改原始报告或既有 Agent 验证边界。OBL-003 整项仍实现中、不填关闭证据：全文下行、严格单向、编码尺寸、实际复制等测量责任保留。父 F-018 部分完成，普通生产读写仍限 1 MiB；未授权下一轮或 Git 操作。

- 2026-09-25：F-018a alpha.16 实验切片进入待人工验收；真实 WebView 报告 40 行中 39 成功、1 RPC 二进制不支持，手动取消 50 MB 后可重跑 1 MB。OBL-003 整项仍为实现中：全文下行、严格单向拆分、编码尺寸、实际复制及不可观测指标不因本片有结果而关闭；父 F-018 和普通 1 MiB 边界不变。三个原始报告保存于迭代 evidence 目录，结论不推广为正式大文档能力。

- 2026-09-25：用户选择推荐 A 并授权 F-018a 推进到人工验收，OBL-003 转为实现中，关联大文档与超长行早期验证。本轮合成 1/10/50 MB 为隔离实验，普通生产读写仍保留 1 MiB 上限；尚未交付或验收，不关闭 ID。完整模式、大文档/超长行保护及生产上限调整仍留 F-018 后续切片，父功能未完成。

- 2026-09-25：用户确认“验收通过，进入下一轮迭代”，F-017a alpha.15 已验收，OBL-046 当前工作区范围关闭。正式模式、副区域及恢复记录消费者接入和上下文复验仍留 F-017 后续切片，父功能部分完成；不补造逐项用户操作，不授权 Git 或自行选择下一轮实现。

- 2026-09-25：F-017a alpha.15 构建完成，两套 Bun 各 368 项测试及单样本真实窗口关闭/退出验证通过；多文档、浅深外观及全 clean 退出继续留人工验收。OBL-046 保持待人工验收，未关闭 ID 或父功能，后续消费者责任不变。

- 2026-09-25：F-017a 具名关闭确认、当前有效请求收尾失败提示及联动回归完成，368 项测试与两路独立复核通过，OBL-046 转为待人工验收；alpha.15 构建及真实窗口证据待补，不关闭 ID 或父功能。正式模式、副区域与恢复记录消费者继续留后续切片。

- 2026-09-25：用户确认推荐的 F-017a 并授权推进到人工验收，OBL-046 转为实现中。本片收口当前单窗口常驻标签的关闭与退出命令，不新增拖放或分隔线；正式模式、副区域及恢复记录消费者仍留 F-017 后续切片接入与复验。未交付或验收，不关闭 ID 或父功能。

- 2026-09-25：用户确认“验收通过，进入下一轮迭代”，F-016a alpha.14 已验收，含深色选区修复复验；OBL-045 当前单文件原文底座范围关闭。完整目录工作区、正式模式与未来写交互的能力接入及上下文复验仍由 F-016 后续切片承接，父功能仅部分完成。不补造用户逐项动作，不授权 Git 操作或自行选择下一轮。

- 2026-09-25：alpha.14 选区修复完成构建、自动测试与深色真实窗口验证，仅该视觉项待用户复验并确认浅色无回归。F-016a 其他人工项通过的结论保留；OBL-045 不提前关闭，父 F-016 未完成。

- 2026-09-25：用户确认 F-016a 除深色选区低对比外的其他人工项均通过；视觉修复与复验留在原迭代，OBL-045 保持待人工验收且不关闭，父 F-016 未完成。

- 2026-09-22：F-016a 当前单文件只读保护实现及自动测试完成，OBL-045 转为待人工验收。361 项测试通过；旧窗口存在用户未保存内容，未擅自关闭，不以自动测试替代新包真实窗口或人工验收。完整目录工作区与正式模式消费者仍留后续，ID 与父功能未关闭。

- 2026-09-22：用户选择推荐的 F-016a 并授权推进到人工验收，OBL-045 转为实现中。本片覆盖当前单文件正文、保存与历史命令的只读能力约束；没有新增拖放或分隔线。完整目录工作区、正式模式和未来写交互的接入及上下文复验仍由 F-016 后续切片承接，不关闭 ID 或父功能。

- 2026-09-22：用户确认“验收通过。其中，中文候选期间无法保存和切换标签，符合预期。”，F-014a 已验收，OBL-043 当前原文底座范围关闭。正式编辑/源码模式命令接入与上下文复验继续由 F-014 后续切片承接，日/韩及完整 CJK 责任保留，父 F-014 仍部分完成；不补造输入法品牌或逐项人工操作证据，不授权 Git 操作。

- 2026-09-22：F-014a alpha.12 完成构建、两套 Bun 各 352 项测试和双文档历史窗口回归，OBL-043 转为待人工验收；真实中文候选仍待人工验证，不以粘贴或合成状态替代。父 F-014 及后续切片责任不变，未关闭 ID。

- 2026-09-22：用户确认 F-014a 最小方案并授权推进到人工验收，OBL-043 转为实现中，尚未关闭。本片仅覆盖当前原文底座的统一撤销/重做与中文输入基础，日/韩及跨正式模式保持后续切片责任，父 F-014 未完成。

- 2026-09-22：用户按推荐顺序选择 F-014a，当前设计中、待确认最小方案；OBL-043 关联迭代但保持待承接，不视为已实现。中文输入与统一撤销/重做由本片规划，日/韩及跨正式模式留后续。

- 2026-09-22：用户明确确认“F-015a / F-012a 验收已通过”，关闭 OBL-002 / OBL-009 / OBL-044 / OBL-062 / OBL-063；不补造逐项人工操作或测试证据。父 F-012 / F-015 仍部分完成，其他延期保持；本次不授权 Git 操作。

- 2026-09-22：F-015a 最终 alpha.10 构建、344 项全量测试及保存/外部冲突实际界面验证完成，打包 Bun 保存专项为 10 项/59 断言；最终证据已补入迭代文档。四项承接仍待用户验收，未关闭任何 ID，不将 alpha.9 中间包算作最终交付。

- 2026-09-22：F-015a 手动保存切片进入待人工验收，OBL-002 / OBL-009 / OBL-044 / OBL-063 同步待验收；最终版本及验证证据记录于唯一迭代文档。尚无用户验收结论，不填写关闭证据，不改变 OBL-062 复验状态或完整父功能范围。

- 2026-09-22：用户确认生产采用小型 Node-API 原生模块，F-015a 恢复前后端实现与原生编译、打包、运行时加载验证。OBL-002 / OBL-009 / OBL-044 / OBL-063 保持实现中，尚无人工验收结论；不关闭 F-012a 选区复验、OBL-062 或父 F-015。

- 2026-09-22：F-015a 隔离 PoC 获得双 Bun 各 2 项/16 断言的有限验证，直接 FFI 的 Darwin 可变参数 ABI 问题改由实验 shim 验证；生产原生接入路线尚待用户选择。四项承接继续实现中但未完成，不将 PoC 当产品验收，也不降低安全要求。

- 2026-09-22：用户选择 F-015a 当前文档安全手动保存并授权推进人工验收；OBL-002 / OBL-009 / OBL-044 / OBL-063 由本片登记承接，状态“实现中”仅表示已启动方案与技术 PoC，不代表已实现、PoC 通过或已验收。完整 F-015 的正式模式、完整调度与后续消费者仍须后续切片接入验证；F-012a 选区修复待复验、OBL-062 未关闭。

- 2026-09-22：用户反馈选区显示问题，其他项目验收通过；alpha.8 修复及自动/界面验证完成，仅选区显示待用户复验。OBL-062 仍待人工验收，不以部分确认关闭，父 F-012 和五项延期状态不变。

- 2026-09-22：最终 alpha.7 构建与滚动/关闭回归完成，两套 Bun 全量测试各 323 项通过，记录已补齐。F-012a / OBL-062 继续待人工验收，五项延期及父功能未完成状态不变；历史 alpha.6 待补记录由此更新，不删除过程。

- 2026-09-22：F-012a 局部原文编辑保真与保护已实现，OBL-062 转为待人工验收；alpha.6 最终构建与滚动回归证据仍待主任务补齐，不声称已通过。五项延期义务保持原状态，父 F-012 未完成；本轮用户批准实现，不等于验收。

- 2026-09-22：用户选择 F-012a 内存编辑底座，OBL-062 由该片承接；其余五项显式延期且保留部分基础接入责任。原生关闭前保护发现 SDK 边界，需确认处理方向；所有义务均未验收。
- 2026-09-22：用户选择方案 A，先专项验证原生关闭前拦截，保留红灯交互；未变更承接范围，OBL-062 仍实现中，全部后续义务保留。
- 2026-09-22：隔离关闭拦截 PoC 的原生及前端异步确认 happy path 通过，生产接入路线仍待确认；不构成编辑保真或承接义务验收，状态不变。
- 2026-09-22：用户明确批准升级 Electrobun 2.0.1，改用官方关闭生命周期，取代原生补丁候选；先迁移验证框架，不改变本片及延期义务的承接和验收状态。
- 2026-09-22：2.0.1 迁移产物 alpha.4 自动检查、基础窗口回归及独立官方关闭验证通过，待用户回归验收；仍未接入编辑底座，不关闭 OBL-062 或其余义务。
- 2026-09-22：用户确认“验证通过。进入下一轮迭代”，Electrobun 2.0.1 / alpha.4 前置迁移人工回归通过；不追加用户具体操作或安全证据。F-012a 编辑底座尚未接入，OBL-062 保持实现中，其余义务状态不变，均不因迁移验收关闭。

命令交付 OBL-041～OBL-060 中的选区、拖放、分隔线仅在该功能涉及这些操作时适用；不要求给撤销等无关功能新增拖放。每项仍需列明实际适用命令与键盘验证。

- 2026-09-21：将规格 6.1 六组映射拆为唯一主承接的交付项；欢迎页文件夹与最近项分别归 F-025、F-029。全部待承接，未因 L1 验收关闭。原 6.1 概览保留。
- 2026-09-22：F-010 进入读取保真设计；将 W-24 既有编辑与保存要求显式记录为 OBL-062 / OBL-063，分别由 F-012 / F-015 主承接，均待承接。此记录不新增范围，不因 F-010 的后续验收自动关闭完整 W-24。
- 2026-09-29：用户已选择[F-012l](iterations/F-012l-basic-link-presentation.md)链接基础呈现，最小方案待确认、未实施。仅局部承接OBL-068单行明确行内链接/尖括号自动链接外观；所有引用式链接和定义、多行链接、图片保留原文，无跳转或加载。OBL-012 / OBL-020 / OBL-041延期，OBL-068完整余项及父F-012保持开放，不改变alpha.47或执行Git。
- 2026-09-29 后续确认：用户已确认F-012l最小方案，当前开始实施，以上待确认记录保留历史。未预写实现完成、验证或验收；本片仅局部承接OBL-068，三项延期及父功能余项继续开放，无Git授权。
- 2026-09-29 验收收尾：用户总体验收F-012l alpha.48本片范围通过，不补造逐项操作或Agent启动证据。OBL-068整项、OBL-012 / OBL-020 / OBL-041与父F-012 / F-042余项保持开放；本片授权结束，下一轮未具体选择，无Git。
- 2026-09-29 后续启动：用户确认推荐A/[F-012m](iterations/F-012m-basic-setext-heading-presentation.md)并授权推进人工验收。Setext标题外观局部承接OBL-068，最小方案已确认、实施中；未预写实现或验收。OBL-012 / OBL-020 / OBL-041延期、完整OBL-068及父F-012/F-042开放，无Git。
- 2026-09-29 F-012m收尾：用户总体验收alpha.49本片范围通过，历史有限窗口检查与中断后未实操边界保留，不补造用户逐项操作。完整OBL-068、延期OBL-012 / OBL-020 / OBL-041与父F-012/F-042开放；本片授权结束，下一轮未选择或实施，无Git。
- 2026-09-29 F-012n收尾：用户总体验收alpha.50本片范围通过，不补造逐项亲验，不删除首轮失败未归因及真实验证局限。完整OBL-068与OBL-012 / OBL-020 / OBL-041及父F-012/F-042开放；本片授权结束，下一项未选择或实施，无Git。
- 2026-09-29 F-012o/p决定：用户接受F-012o自动验收作为本片完成依据并明确免人工，本片已验收，不补造窗口实操、不改默认流程。F-012p新获授权实施并由Agent代验，未预写通过；完整OBL-068、OBL-012/020/041及父F-012/F-042开放，无Git。
- 2026-09-29 F-012p收尾：alpha.53受托Agent代验后，用户明确总体验收通过；保留此前Agent证据与未实操边界，不补造逐项亲验。完整OBL-068、OBL-012/020/041与父F-012/F-042开放，F-012o免人工决定不变；下一项未选择，无Git。
- 2026-09-30 F-019a启动：用户确认最小规范解析与隔离固定语料实验台方案，当前实施中；OBL-013仅局部承接实验任务取消与代际隔离，完整优先级、限流和阅读消费者责任仍开放，OBL-021延期。不预写实现、验证、构建或验收完成，无Git授权。
- 2026-10-01 F-019a交付：alpha.55实现及自动验证完成，真实窗口固定语料三次10/10通过，待用户人工验收；alpha.54失败与公开Worker分支修正历史保留，实际运行中取消未操作，不能用受控测试冒充。完整OBL-013及父F-019开放、OBL-021延期，无Git。
- 2026-10-01 F-019a收尾：用户总体验收alpha.55本片通过，未补造键盘、主题或取消逐项操作；完整OBL-013及父F-019开放、OBL-021延期。用户授权提交推送，执行结果另记，下一功能未选择。
- 2026-10-02：用户授权连续 MVP 实施、Agent 代验及修复，保留每轮唯一文档、独立复核和承接检查，不以授权替代验收证据。F-019b 开始局部承接 OBL-013，OBL-021 延期；完整父功能及义务不关闭。随后追加每轮验收通过后自动提交推送授权，仍须相关检查、限定暂存及远端核验，不含强推、历史改写、发布或 tag。
# F-051a 有限阅读通过边界（2026-10-14）

F-051b编辑消费者alpha140非离线有限片已获主线批准受托Agent代验通过，非用户亲验；两独立最终复核均0必要阻断，真实WK有限证据见[F-051b唯一记录](iterations/F-051b-editing-callouts.md)。消费既有安全/原文/外观协作约束，不新增或迁出主责，不关闭任何完整义务。自然物理IME、完整像素/复杂嵌套、新Worker错误重试真实注入及RSS未测边界保留，offline-final仍最终人工，Git待主线执行。下方F-051a的“编辑后续”为alpha139历史，不覆盖本条有限片收据。

[唯一迭代](iterations/F-051a-github-alert-reading.md) canonical/阅读五型有限片alpha139已获主线批准非离线受托Agent代验通过，非用户亲验。本片无新增主责或迁出义务；安全/原文/外观协作约束不据此关闭，完整 F-051/S-20、编辑消费者及三模式一致性仍后续。F-051a-offline-final 保持最终人工，不断网测试；专项设计及 F-028c 决定未获新授权，Git待主线执行。
