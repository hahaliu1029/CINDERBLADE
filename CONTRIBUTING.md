# 参与《烬狱之刃》 · Contributing to CINDERBLADE

[报告异常 · Report a bug](https://github.com/hahaliu1029/CINDERBLADE/issues/new?template=bug.yml) · [提个建议 · Suggest an idea](https://github.com/hahaliu1029/CINDERBLADE/issues/new?template=idea.yml)

欢迎用中文或英文描述你玩到的那一刻。挑战码能还原开局条件。要复现后面的情况，还需要说明走了哪条路、选了什么神赐、按了哪些键。公开截图前请遮住通知、账号和本机路径。

Chinese and English are both welcome. A challenge code restores the starting conditions. Include the route, boons and inputs that led to the problem. Crop out notifications, account names and local paths before sharing.

## 本地运行 · Run locally

用 Chrome 打开 `index.html` 调试分文件版。修改源码后，在仓库根目录用 Node.js 22+ 重新生成 `烬狱之刃.html`。测试会逐字节比对离线版。无需安装 npm 依赖。

Open `index.html` in Chrome while editing. From the repository root, use Node.js 22+ to rebuild the standalone game. Tests compare the output byte for byte. No npm install is needed.

若改了 `dev/bronze/` 的 C++ 渲染代码，先运行 `node dev/bronze/build.cjs`，更新内嵌 WebAssembly 的 `bronze.js`。可用 `CXX` 和 `WASM_LD` 指定支持 wasm32 的 clang++ 和 wasm-ld 的路径。

For C++ renderer changes in `dev/bronze/`, first run `node dev/bronze/build.cjs` to regenerate `bronze.js` with embedded WebAssembly. Set `CXX` and `WASM_LD` to the paths of a wasm32-capable clang++ and wasm-ld if needed.

```sh
node build.cjs
node --test tests/*.test.cjs
```

## 浏览器检查 · Chrome checks

脚本通过 Chrome DevTools Protocol (CDP) 直接控制临时配置的 Google Chrome。第一条命令省略文件名，默认打开 `index.html`。第二条检查离线版能否只读取一个文件。第三条检查导出的对战书。

The runner drives Google Chrome directly over CDP with a temporary profile. Omit the filename for `index.html`. The next two commands check the single-file build and exported challenge invitations.

```sh
node tests/chrome.cjs smoke
node tests/chrome.cjs smoke 烬狱之刃.html
node tests/chrome.cjs invite 烬狱之刃.html
```

默认路径按 macOS 设置。其他环境请把 `CHROME_BIN` 指向 Chrome 可执行文件，把 `SHOTS_DIR` 指向可写的截图目录。

Paths default to macOS. Elsewhere, set `CHROME_BIN` to the Chrome executable and `SHOTS_DIR` to a writable screenshot directory.

## 提交前 · Before opening a pull request

- **战斗与回放 · Combat and replay** — 在 `tests/` 补一条回归测试。固定种子、输入与时间步，确认回放的结局和得分一致。特效不要消耗战斗随机数。

  Add a regression test with the same seed, inputs and time steps. Check that replay preserves the outcome and score. Keep visual effects off the gameplay random streams.

- **操作与动效 · Controls and motion** — 检查键盘焦点、按钮名称和关闭震屏后的攻击预警。开启系统的减少动态效果再试一次。可把上面的 `smoke` 换成 `keyboard`、`touch` 或 `pad`。后两项模拟触屏和手柄输入，真机结果请单独写明。

  Check keyboard focus, accessible button names and attack cues with shake off and reduced motion enabled. Swap `smoke` for `keyboard`, `touch` or `pad` as needed. Touch and gamepad checks simulate input. Report hardware tests separately.

- **素材 · Assets** — 写明作者或生成工具、来源和授权，确认可以随项目再分发。音频运行时使用 `audio/bank.js`。原始生成音频和插件附带文件留在本地。

  Document the creator or generation tool, source and license. Verify redistribution rights. The game uses `audio/bank.js`. Keep raw generated audio and plugin files local.
