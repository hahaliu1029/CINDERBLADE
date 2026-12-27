# CINDERBLADE

[中文](README.md)　·　[**Play now**](https://hahaliu1029.github.io/CINDERBLADE/?lang=en)　·　[**Watch the 51-second trailer**](https://hahaliu1029.github.io/CINDERBLADE/watch/?lang=en)　·　[**Download the offline game**](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE.html)　·　[Player’s guide](docs/guide.en.md)

[![Watch the trailer. A warrior in a scarlet crest faces the King of the Eclipse.](docs/media/cover.webp)](https://hahaliu1029.github.io/CINDERBLADE/watch/?lang=en)

**At the third gate, the hound hunts you. At the fourth, he hunts for you.**

A single-player, top-down action roguelite. Dash through chains to counterattack. Defeat Ironfang to free him, then take the three-headed hound to the Sun Throne. Play in English or Chinese with a keyboard and mouse, touch controls or a standard gamepad.

## Pick your first fight

[Play in Chrome](https://hahaliu1029.github.io/CINDERBLADE/?lang=en) or download [CINDERBLADE.html](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE.html) and open it locally. If the offline edition starts in Chinese, select **EN** before battle. The clock waits for your first move or attack. The offline edition fits in one file.

| Try this | How to start |
| --- | --- |
| Free Ironfang | Press `3` for the Tide Axe. Visit Gold Vault, then defeat Ironfang in Chain Pit. Take him into Blood Arena and steer your returning axe through the pack. |
| Race the film | [Beat 12,731 with the Sunbow](https://hahaliu1029.github.io/CINDERBLADE/?lang=en#run=X100-000000T+12731). Each draft tells you how far ahead or behind the film you are. |
| Challenge a friend | [Daily Trial](https://hahaliu1029.github.io/CINDERBLADE/?lang=en#daily) rotates the weapon and seed each day. Copy your score code. Your friend can enter it with `T` and choose their own path. |
| Earn all three crowns | [Take on 12,954](https://hahaliu1029.github.io/CINDERBLADE/?lang=en#run=X100-000000T+12954). Finish in 44.69s or less, hit a 134 combo and take zero damage. [See the build](docs/guide.en.md#win-all-three-crowns). |

Move with `WASD`, hold `J` to auto-aim, dash with `Space`, use `E` for your Special and `Q` at full Fury for your Ultimate. Left and right clicks aim your attacks manually. Before battle, switch weapons with `1`, `2` or `3` and toggle 100 Kills with `B`. Press `H` for help or `Esc` to pause. [All controls and gamepad bindings](docs/guide.en.md#controls)

## Inside a run

| Cut the chain | Free Ironfang |
| :---: | :---: |
| ![Dashing through a chain to counterattack](docs/media/sever.webp) | ![Ironfang is freed from his shackles](docs/media/ironfang.webp) |
| **Hellfire Sword · Firewheel** | **Sun Throne · Break the shield** |
| ![A spinning Hellfire Sword cuts a path through the pack](docs/media/firewheel.webp) | ![Breaking Soul Altars to strip the king’s shield](docs/media/throne.webp) |

- **The Five Gates.** Three forks make eight routes. Guard flames to gain health, hunt a golden scarab for a bounty, smash cores to reforge a weapon or fight for a companion. Clear the throne to unlock higher Heat, up to level 9.
- **Three weapons, three pacts, 21 boons and five bonds.** Take two different boons from the same family to change your attacks. Wager health at a fork for an extra pick. Consecutive bets grow more expensive.
- **100 Kills in 60 seconds.** Stop to draft at 8, 22, 40, 62 and 82 kills. Watch for lightning that strikes the same spot twice, then three times. Replay the final ten seconds after a run and export a portrait clip on supported devices.

Records, codex entries and preferences stay in the browser. Refreshing ends a fight. A run code sets the starting conditions. Scores are calculated locally for friendly competition. Share a link from the web edition or export a self-contained HTML duel from the offline edition. Open files only from sources you trust.

## Films and downloads

[Watch with chapters](https://hahaliu1029.github.io/CINDERBLADE/watch/?lang=en) · [Trailer, 1080p60](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE-Trailer.mp4) · [Portrait sprint, 1080×1920](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE-100.mp4) · [Film scorecard](https://github.com/hahaliu1029/CINDERBLADE/releases/latest/download/CINDERBLADE-Poster.png) · [Latest release and checksums](https://github.com/hahaliu1029/CINDERBLADE/releases/latest)

Both films use scripted inputs in Chrome and the game’s actual results. Edits, draft menus, slow motion and hit stops change the duration on screen.

## Run from source

Open `index.html` to play the development version. Build the offline edition with Node.js 22 or later. There are no npm dependencies.

```sh
node build.cjs
node --test tests/*.test.cjs
node tests/chrome.cjs smoke 烬狱之刃.html
```

The last command launches a disposable Chrome profile. Set `CHROME_BIN` outside macOS. The compiled `bronze.js` ships in the repository. If you change the mesh renderer, run `node dev/bronze/build.cjs` with a wasm32-capable Clang and wasm-ld, then rebuild the offline file.

- [Architecture](ARCHITECTURE.md) · [Combat engine](engine.js) · [Character models](dev/bronze/) · [Renderer](art.js) · [Replay](replay.js)
- [Design research (中文)](dev/同类游戏调研.md) · [Frame comparisons (中文)](dev/美术复查.md) · [Art and audio](ASSETS.md)
- [Testing and recording (中文)](dev/验证与录制.md) · [Three-crown tests](tests/crowns.test.cjs) · [Changelog](CHANGELOG.md)
- [Contribute](CONTRIBUTING.md) · [Report an issue](https://github.com/hahaliu1029/CINDERBLADE/issues/new/choose) · [Security](SECURITY.md)

## License

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [credits and asset licensing](ASSETS.md).
