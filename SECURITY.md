# 安全反馈 · Security

## 需要私下报告的问题

请先在[最新正式版](https://github.com/hahaliu1029/CINDERBLADE/releases/latest)或 `main` 确认版本。涉及个人数据、文件来源或意外执行代码的问题请私下反馈。若仓库的 [Security 页面](https://github.com/hahaliu1029/CINDERBLADE/security)显示 **Report a vulnerability**，请使用[私密报告功能](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately)。若没有该按钮，请只开一条标题为「请求私密联系方式」的普通议题，等维护者提供渠道。请勿在公开评论里附上细节、私人文件或账号信息。

私信中请注明游戏版本、系统、浏览器、受影响的入口和观察到的后果。普通操作问题、错字或画面错误可直接使用[缺陷模板](https://github.com/hahaliu1029/CINDERBLADE/issues/new?template=bug.yml)。

## 下载和分享

- 在线版、离线版和对战书都含可执行的网页脚本。与陌生玩家约战时，优先复制纯文本挑战码，在自己的游戏里按 `T` 输入。
- 官方离线版附带 `SHA256SUMS`。在下载目录运行 `shasum -a 256 CINDERBLADE.html`，与[同一版本](https://github.com/hahaliu1029/CINDERBLADE/releases)的清单比对。自行生成的对战书会写入开局参数，文件内容不同。
- 游戏把历史成绩和偏好保存在当前浏览器。分享前请先看一遍战绩图或短片。网页托管服务处理静态文件请求，游戏不向服务器提交战斗记录。

## Private reports

Check the [latest release](https://github.com/hahaliu1029/CINDERBLADE/releases/latest) or `main`. For unintended code execution, exposure of personal data or a suspected distribution problem, look for **Report a vulnerability** under [Security](https://github.com/hahaliu1029/CINDERBLADE/security). Use [GitHub’s private reporting flow](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) if available. Otherwise, open a blank issue titled “Request for a private contact channel” and wait for a maintainer. Keep details and personal files out of public issues.

Include the game version, OS, browser, affected entry point and observed impact in the private report. Use the [bug form](https://github.com/hahaliu1029/CINDERBLADE/issues/new?template=bug.yml) for routine game issues.

## Downloads and sharing

HTML invitations contain executable scripts. When in doubt, exchange a plain challenge code and enter it with `T` in your own copy. Check `shasum -a 256 CINDERBLADE.html` against `SHA256SUMS` from the same release. Exported HTML invitations differ because they include the run parameters. Review clips and scorecards before sharing. The game stores records locally. The web host handles static file requests. The game sends no combat history to a server.
