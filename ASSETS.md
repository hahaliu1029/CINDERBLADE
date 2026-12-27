# 制作与授权 · Credits and assets

[中文说明](#制作记录) · [English](#production-notes) · [Apache License 2.0](LICENSE) · [NOTICE](NOTICE)

## 制作记录

《烬狱之刃》由 CINDERBLADE 项目贡献者制作，借助 Codex 编写和检查程序，并使用生成式工具制作美术和音频。发布者为 [hahaliu1029](https://github.com/hahaliu1029)。项目按 [Apache License 2.0](LICENSE) 发布。对于随项目提供的程序、说明、图像、音频和视频，贡献者在其有权授权的范围内适用同一许可。再分发时请按第 4 节保留许可证和适用的署名，标明改动，参见 [NOTICE](NOTICE)。

| 随项目提供的内容 | 制作方法与源文件 |
| --- | --- |
| [神殿、立绘、图标、动作图集、标题字](art/) | 使用 OpenAI 图像生成工具为本作制作 38 张 WebP。[制作记录](dev/illustration-prompts.md) 保留了提示词及部分迭代。人物立绘和实战模型分开制作。 |
| [角色网格与动作](dev/bronze/) | 用 C++ 构造网格、姿态和兵器轨迹，编译为 [内嵌 WebAssembly](bronze.js)。[WebGL 程序](bronze-gl.js) 绘制主角和敌人。[绘制代码](art.js) 还包含兼容模式的图集裁切与锚点。 |
| [场景动效](ambience.js)与[打击特效](impacts.js) | Canvas 绘制火星、流光、裂隙、刀光与命中反馈。预警、锁链、角色和飞行物分层合成。 |
| [音频库](audio/bank.js) | OpenAI Sound 为本作生成两首器乐曲和六组音效。经剪辑、组合、压缩和游戏内混音，形成两首循环配乐和 34 个音效。详见[音频制作记录](dev/audio-notes.md)。 |
| [预告片](watch/intro.mp4)、[封面及截图](docs/media/)与发行版影片 | 本作的 Chrome 实机画面、脚本输入、原创片头和原声。影片有剪辑，计分依据战斗时间。[制作与验证](dev/验证与录制.md) 说明录制、字幕、混音及检查方法。 |

画面文字使用系统字体。仓库未附带字体文件、生成服务的原始会话或原始 WAV。游戏的完整运行资源已包含在源码中，构建和运行无需账户、模型服务或 API 密钥。用于动作研究的馆藏资料和其他游戏仅在文档中链接，没有打包这些作品的图片、角色、录音或代码。

生成内容可能与其他输出相似。项目不承诺独占权，也不对各司法辖区的著作权认定作保证。有关工具可参阅 [OpenAI 使用条款](https://openai.com/policies/terms-of-use/) 和 [Sound 使用说明](https://help.openai.com/en/articles/20001764-generating-sound-in-chatgpt-and-codex)。使用的编译器、浏览器和 FFmpeg 都是外部制作工具，各自的许可保持不变。

## Production notes

CINDERBLADE is a project by the CINDERBLADE contributors, published by [hahaliu1029](https://github.com/hahaliu1029). Codex assisted with programming and testing. The project uses the [Apache License 2.0](LICENSE). Contributors offer the included code, documentation, illustrations, audio and films under that license to the extent they hold the relevant rights. When distributing a copy, follow Section 4, include the license, retain applicable notices and identify modified files. See [NOTICE](NOTICE).

- **Art.** The [38 WebP assets](art/) were created for the game with OpenAI image generation. The [prompt log](dev/illustration-prompts.md) includes design iterations. [C++ source](dev/bronze/) generates the meshes and poses. The [WebGL renderer](bronze-gl.js) and [Canvas compositor](art.js) handle lighting, effects and sprite fallback.
- **Sound.** OpenAI Sound generated two instrumental cues and six effects sessions. [Editing and mixing](dev/audio-notes.md) produced two loops and 34 cues. The [playable bank](audio/bank.js) is included. Raw WAV files and service metadata are excluded.
- **Film.** The trailers use scripted inputs in Chrome, the game’s own artwork and audio, original title plates and edited gameplay. Combat time excludes draft menus. The [production guide](dev/验证与录制.md) covers recording and verification.
- **Tools and references.** Text uses local system fonts. No fonts, external game assets, recordings or museum images are bundled. The compiler, browser and FFmpeg are separate tools. Running or packaging the game requires no AI service, credentials or model access.

Generated material may resemble other output. The project makes no claim of exclusivity or guarantee of copyright eligibility. See the [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/) and [Sound documentation](https://help.openai.com/en/articles/20001764-generating-sound-in-chatgpt-and-codex).
