# 代码导览 · Architecture

[中文](#一局怎么跑起来) · [English](#from-input-to-pixels) · [贡献指南 · Contributing](CONTRIBUTING.md)

## 一局怎么跑起来

浏览器从 [index.html](index.html) 依次加载普通脚本，最后由 [main.js](main.js) 创建 `Game` 和画面。运行时没有后端。开发版直接读取文件，静态站点按进度加载部分美术，离线版把脚本、样式和资源写进同一个文档。三种入口共用一套战斗代码。

```text
键鼠 / 触屏 / 手柄 → main.js + pad.js → Game (engine.js)
                                      ├── 事件 → 战斗反馈、音效、菜单
                                      ├── 状态 → BattleView (art.js) → Canvas
                                      └── 输入与快照 → Tape (replay.js) → Player
```

| 修改目标 | 入口 | 容易漏掉的检查 |
| --- | --- | --- |
| 移动、击中、冲刺、掉落 | [engine.js](engine.js) | 角色与指针坐标先换算到 1600 × 900 的逻辑画布。碰撞使用战斗坐标，抖动和特写只影响显示。 |
| 神赐、共鸣、选牌 | [blessings.js](blessings.js)、[engine.js](engine.js)、[rules-en.js](rules-en.js) | 同时核对选牌、图鉴、战绩和两种语言。新增一次战斗随机抽取就可能改变旧种子的后续结果。 |
| 敌人和英雄动作 | [dev/bronze/](dev/bronze/)、[bronze-gl.js](bronze-gl.js)、[cast.js](cast.js)、[motion.js](motion.js) | 检查八方转身、武器与手的连接、落脚点、挥击越界、软件渲染和兼容图集。 |
| 光效与危险区 | [art.js](art.js)、[omens.js](omens.js)、[fetter.js](fetter.js)、[impacts.js](impacts.js) | 预警底色贴地，近身重叠时还要看得见上层标记。关闭震屏和减少动效后也要保留避险信息。 |
| 存档、卡面、邀请 | [main.js](main.js)、[records.js](records.js)、[language.js](language.js) | 测试禁用本地存储、重复导出、手机窄屏、结算后切换设备。 |
| 影片与回看 | [highlights.js](highlights.js)、[movie.js](movie.js)、[dev/cuts.cjs](dev/cuts.cjs) | 游戏内即时回放和预告片分别有自己的时钟。剪片后还要重新生成 [字幕](watch/captions.js)。 |

### 战斗状态和重现

五殿从 `ready` 等待第一步操作。进入 `fight` 后，清场到 `clear`。战利品与选牌用 `choose`，岔路用 `route`。下一殿回到 `ready`。百斩在五个击杀节点暂停选牌，回到同一场战斗。终局是 `won` 或 `dead`。暂停、图鉴、设备切换由界面管理。

挑战码以 `J` 或 `X` 区分五殿和百斩，接着是武器、契印、狱火级别、七位 36 进制种子。`+` 后是可选的目标分。今日试炼按本地日历选种子。代码只携带起点和目标，双方可以走不同路线。战绩没有服务端认证。

[replay.js](replay.js) 另存近期的时间步、按键、瞄准点和快照。`structuredClone` 一次复制整张对象图，保留命中集合和实体间的共享引用。恢复时重建 `random`、`crits`、`draws`、`pack` 四个随机序列。重新播放会重算每个原始输入，输出帧率可以不同。改动战斗规则时，先用 [三冠回归](tests/crowns.test.cjs) 和 [回放测试](tests/replay.test.cjs) 确认差异，再更新目标。

### 角色与素材

[warrior.cpp](dev/bronze/warrior.cpp) 以 `params()` 接收姿态参数，`anchors()` 返回关节和边界信息。`begin()` 开始一批，`queue()` 为每个角色生成三角形，`stream()` 提供顶点缓冲。WebGL 2 绘制整批角色，Canvas 负责排序与合成。无图形加速时，兼容设备可用 WebAssembly 的 `render()`。不支持这条路径时，使用预绘图集。

`bronze.js` 是编译产物。改 C++ 后运行 `node dev/bronze/build.cjs`，再运行 `node build.cjs`。前者需要支持 wasm32、SIMD 和 bulk memory 的 Clang 及 wasm-ld，可指定 `CXX` 与 `WASM_LD`。可传临时输出路径以便比较，编译器版本不同可能产生不同字节。

[assets.js](assets.js) 负责素材加载和失败重试。在线模式延后加载后续神殿、部分首领、结局和备用图集。离线入口由 [build.cjs](build.cjs) 一次内嵌运行所需资源及许可。音频使用已打包的 [bank.js](audio/bank.js)，不依赖原始录音。

## From input to pixels

The source tree runs without a server or a package manager. [index.html](index.html) loads classic scripts in dependency order. [main.js](main.js) maps the pointer, keys, touch and [gamepad](pad.js) to commands in a 1600 × 900 world. [engine.js](engine.js) owns collision, timing, upgrades and score. Menus, sound and visual effects respond to its events. Keep camera motion and cosmetic randomness out of simulation.

- **Runs.** `ready → fight → clear → choose → route` is the common gate cycle. The sprint drafts at kill milestones and resumes the same room. A run ends in `won` or `dead`. A challenge code carries the mode, gear, Heat, seed and optional target. The Daily Trial follows the local calendar. These are friendly local scores.
- **Replay.** [Tape](replay.js) keeps a rolling window of structured snapshots, inputs and time steps. It restores four random streams and preserves object identity inside each snapshot. Playback applies every recorded step before sampling the next output frame. [Highlights](highlights.js) handles device capabilities and encoding. The scripted promo film uses [a separate edit list](dev/cuts.cjs).
- **Rendering.** The [C++ renderer](dev/bronze/warrior.cpp) accepts pose parameters and exposes anchors and a shared triangle stream. [WebGL 2](bronze-gl.js) renders a batch. [BattleView](art.js) composites the scene, telegraphs, actors and effects. Software rasterization and sprite sheets cover fallback paths. Rebuild `bronze.js` after C++ changes with `node dev/bronze/build.cjs`. Point `CXX` and `WASM_LD` at Clang with wasm32 SIMD and a compatible linker.
- **Delivery.** [The loader](assets.js) defers later rooms, endings and some fallback artwork on the web. `node build.cjs` embeds the same modules and all required assets in one offline HTML file, including the license and notice. No accounts or remote APIs are needed.

See [Contributing](CONTRIBUTING.md) for build and Chrome commands. Regression suites cover [input playback](tests/replay.test.cjs), [gameplay across languages](tests/rules-en.test.cjs), [crown runs](tests/crowns.test.cjs) and [packaging](tests/bundle.test.cjs).
