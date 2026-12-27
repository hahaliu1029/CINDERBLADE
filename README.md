# 烬狱之刃 · CINDERBLADE

[English](README.en.md)　·　[**立即开战**](https://hahaliu1029.github.io/CINDERBLADE/)　·　[**看 51 秒实战预告**](https://hahaliu1029.github.io/CINDERBLADE/watch/)　·　[**下载离线版**](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE.html)　·　[玩法指南](docs/玩法指南.md)

[![烬狱之刃。戴红缨盔的战士与蚀日之王对峙，点击观看带中英文字幕的实战预告。](docs/media/cover.webp)](https://hahaliu1029.github.io/CINDERBLADE/watch/)

**第三殿，它扑过来要撕碎你。第四殿，它扑向你的敌人。**

一款可以在浏览器里玩的俯视角动作肉鸽。迎着红链冲刺，借力反击。击败三首冥犬铸牙，解开它的枷锁，带它杀上蚀日王座。支持中文和英文、键鼠、触屏与标准布局手柄。单人游玩，无需注册。

## 先打一局

打开[网页版](https://hahaliu1029.github.io/CINDERBLADE/)，或下载 [CINDERBLADE.html](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE.html) 后用 Chrome 打开。离线游玩只需这一个文件。移动或出招才开始计时。

| 想试什么 | 从哪里开始 |
| --- | --- |
| 解救冥犬 | 按 `3` 拿回潮斧，先去金砂宝库，再到断链深渊击败铸牙。带它闯血誓斗场，边走位边把回程飞斧拉过敌群。 |
| 直接跟影片比一局 | [逐日弓百斩 · 12,731 分](https://hahaliu1029.github.io/CINDERBLADE/#run=X100-000000T+12731)。每次选牌都能看到自己比影片快或慢多少。 |
| 和朋友比成绩 | [今日试炼](https://hahaliu1029.github.io/CINDERBLADE/#daily) 每天更换兵器和种子。结算时复制挑战码，对方按 `T` 就能用同一套开局应战。 |
| 追求三冠 | [挑战 12,954 分](https://hahaliu1029.github.io/CINDERBLADE/#run=X100-000000T+12954)。在 44.69 秒内完成百斩，打出至少 134 连击，全程无伤。[看选牌路线](docs/玩法指南.md#一局拿三冠)。 |

**键鼠**　`WASD` 移动，按住 `J` 自动迎敌，空格冲刺，`E` 绝技，满怒 `Q` 奥义。鼠标左右键可定向攻击和施放绝技。开战前 `1` / `2` / `3` 换兵器，`B` 切换百斩，`H` 查看操作，`Esc` 暂停。触屏建议横握。[完整键位与手柄对照](docs/玩法指南.md#操作)

## 一局里会发生什么

| 斩断红链 | 收服铸牙 |
| :---: | :---: |
| ![冲刺穿过红链、飞斧回旋反击](docs/media/sever.webp) | ![铸牙解除枷锁，成为并肩作战的伙伴](docs/media/ironfang.webp) |
| **狱火剑 · 轮舞** | **蚀日王座 · 破盾** |
| ![狱火剑在敌阵中环斩](docs/media/firewheel.webp) | ![摧毁护魂祭坛，破除蚀日之王的护盾](docs/media/throne.webp) |

- **五殿试炼**有三道岔路、八种走法。守魂火换生命，追金甲虫赚赏金，去锻炉重铸兵器，或到深渊带回铸牙。过关后可继续挑战狱火，最高 9 级。
- **三把兵器、三种契印、21 项神赐、五组共鸣**。凑齐同组两种神赐能改变出招。想多拿一张，可以在岔路献出生命。连续押注会涨价。
- **60 秒百斩**在 8、22、40、62、82 斩时暂停选牌。重铸兵器、召唤铸牙、闪过连劈的紫雷。结算后可回看最后约 10 秒，设备支持时可保存竖屏短片。

成绩、图鉴和偏好保存在当前浏览器。刷新会结束本局。挑战码复用开局条件，成绩由本机计算，适合朋友间比试。网页版可以复制挑战链接，离线版能生成内含完整游戏的对战书。分享前请自行确认文件来源。

## 影片与发行文件

[在线播放与章节跳转](https://hahaliu1029.github.io/CINDERBLADE/watch/)　·　[横屏实战预告，1080p60](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE-Trailer.mp4)　·　[竖屏百斩，1080×1920](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE-100.mp4)　·　[影片战绩图](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE-Poster.png)　·　[版本与校验值](https://github.com/hahaliu1029/CINDERBLADE/releases/latest)

两支影片由脚本在 Chrome 中操作游戏后剪辑。选牌、慢镜和剪辑会改变观看时长。影片里的分数取自实际结算。

## 从源码运行

在项目根目录打开 `index.html` 可以直接调试。构建离线版需 Node.js 22 或更高版本，无需安装 npm 包。

```sh
node build.cjs
node --test tests/*.test.cjs
node tests/chrome.cjs smoke 烬狱之刃.html
```

最后一条命令会启动独立的本地 Chrome 测试配置。默认路径适用于 macOS，其他环境可通过 `CHROME_BIN` 指定可执行文件。已包含预编译的 `bronze.js`。只有修改角色渲染器时才需用支持 wasm32 的 Clang 和 wasm-ld 执行 `node dev/bronze/build.cjs`，再重新打包。

| 想了解 | 从这里读起 |
| --- | --- |
| 战斗、角色与回放 | [代码导览](ARCHITECTURE.md) · [规则](engine.js) · [角色网格](dev/bronze/) · [渲染](art.js) · [回放](replay.js) |
| 设计与制作 | [五款同类游戏调研](dev/同类游戏调研.md) · [实画对比与动作复查](dev/美术复查.md) · [美术和音频来源](ASSETS.md) |
| 测试和录制 | [验证与录制](dev/验证与录制.md) · [三冠复现](tests/crowns.test.cjs) · [更新记录](CHANGELOG.md) |
| 参与项目 | [贡献说明](CONTRIBUTING.md) · [报告问题](https://github.com/hahaliu1029/CINDERBLADE/issues/new/choose) · [安全反馈](SECURITY.md) |

## 许可

项目使用 [Apache License 2.0](LICENSE)。详见 [NOTICE](NOTICE) 和 [素材制作与授权范围](ASSETS.md)。
