<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/logo-dark.svg">
    <img src="docs/media/logo.svg" alt="RecreateAAA" width="132">
  </picture>
</p>

<h1 align="center">RecreateAAA</h1>

<p align="center">
  <b>Turn a gameplay video into a playable browser game, with your coding agent.</b>
</p>

<p align="center">
  <b>English</b> · <a href="README_zh.md">中文</a>
</p>

<p align="center">
  <a href="#install"><b>Install</b></a> ·
  <a href="#showcase">Showcase</a> ·
  <a href="#why-recreateaaa">Why RecreateAAA</a> ·
  <a href="#recording-2-game">Recording 2 Game</a> ·
  <a href="#use">Use</a> ·
  <a href="#citation">Citation</a> ·
  <a href="https://recreate-aaa.github.io/">Website</a> ·
  <a href="https://recreate-aaa.github.io/games/elden/">▶ Play Elden Ring</a>
</p>

<p align="center">
  <a href="docs/media/recreateaaa-promo.mp4"><img src="docs/media/promo.gif" alt="Original vs. recreation, replayed with the same controller input: Elden Ring, GTA VI, NieR:Automata, Assassin's Creed Odyssey" width="820"></a>
  <br>
  <sub>Original on the left, recreation on the right, driven by the same controller input. Click for the full film with sound.</sub>
</p>

## Install

Tell your coding agent (Claude Code, Codex, Cursor, Gemini CLI, …):

```text
Install RecreateAAA by following https://raw.githubusercontent.com/Recreate-AAA/Recreate-AAA/main/INSTALL.md
```

Then, in any folder: `recreate this gameplay video as a game: <link>`. With Claude Code or Codex, start it in the
RecreateAAA folder with `CLAUDE.md` as its system prompt first:

```sh
claude --system-prompt-file ".\CLAUDE.md"                        # Claude Code
codex -c model_instructions_file="$HOME/RecreateAAA/CLAUDE.md"   # Codex
```

<sub>The agent checks the machine, clones RecreateAAA to `~/RecreateAAA`, runs setup and installs the
`recording-to-game` skill for every coding agent on it.</sub>

## Showcase

| Game | Original | Recreation |
|:--|:-:|:-:|
| **Elden Ring**<br><sub>Radahn, the DLC's final boss.</sub><br>[▶ Play it](https://recreate-aaa.github.io/games/elden/) | <img src="https://recreate-aaa.github.io/media/figures/elden-original.webp" alt="Elden Ring, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/elden-recreation.webp" alt="Elden Ring, recreation" width="300"> |
| **GTA VI**<br><sub>A getaway shootout, police on its tail.</sub> | <img src="https://recreate-aaa.github.io/media/figures/gta-original.webp" alt="GTA VI, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/gta-recreation.webp" alt="GTA VI, recreation" width="300"> |
| **NieR:Automata**<br><sub>2B and 9S against the Amusement Park Goliath Tank.</sub><br>[▶ Play it](https://recreate-aaa.github.io/games/nier/) | <img src="https://recreate-aaa.github.io/media/figures/nier-original.webp" alt="NieR:Automata, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/nier-recreation.webp" alt="NieR:Automata, recreation" width="300"> |
| **Assassin's Creed Odyssey**<br><sub>Scouting with the eagle Ikaros, then climbing on foot.</sub> | <img src="https://recreate-aaa.github.io/media/figures/odyssey-original.webp" alt="Assassin's Creed Odyssey, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/odyssey-recreation.webp" alt="Assassin's Creed Odyssey, recreation" width="300"> |
| **Black Myth: Wukong**<br><sub>The fight with Kang-Jin Loong on the ice.</sub><br>[▶ Play it](https://recreate-aaa.github.io/games/wukong/) | <img src="https://recreate-aaa.github.io/media/figures/wukong-original.webp" alt="Black Myth: Wukong, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/wukong-recreation.webp" alt="Black Myth: Wukong, recreation" width="300"> |
| **Sekiro**<br><sub>From the Dilapidated Temple out to the Ashina Outskirts.</sub> | <img src="https://recreate-aaa.github.io/media/figures/sekiro-original.webp" alt="Sekiro, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/sekiro-recreation.webp" alt="Sekiro, recreation" width="300"> |
| **Street Fighter 6**<br><sub>Same keys, same Hadoken.</sub> | <img src="https://recreate-aaa.github.io/media/figures/hero-sf6-original.webp" alt="Street Fighter 6, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/hero-sf6-recreation.webp" alt="Street Fighter 6, recreation" width="300"> |
| **Cyberpunk 2077**<br><sub>Same inputs for 6 minutes.</sub> | <img src="https://recreate-aaa.github.io/media/figures/cyberpunk-original.webp" alt="Cyberpunk 2077, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/cyberpunk-recreation.webp" alt="Cyberpunk 2077, recreation" width="300"> |
| **Celeste**<br><sub>Chapter 1, rebuilt in 2 h 21 min.</sub> | <img src="https://recreate-aaa.github.io/media/figures/hero-celeste-original.webp" alt="Celeste, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/hero-celeste-recreation.webp" alt="Celeste, recreation" width="300"> |
| **Plants vs. Zombies**<br><sub>Pool level 3-7: the same plantings at the same moments.</sub> | <img src="https://recreate-aaa.github.io/media/figures/pvz-original.webp" alt="Plants vs. Zombies, original" width="300"> | <img src="https://recreate-aaa.github.io/media/figures/pvz-recreation.webp" alt="Plants vs. Zombies, recreation" width="300"> |

## Why RecreateAAA

| | World models<br><sub>Genie 3, Matrix-Game</sub> | Prompt-to-game agents<br><sub>OpenGame, single-prompt builds</sub> | **RecreateAAA** |
|:--|:-:|:-:|:-:|
| Recreates the game you show it | — | — | ✅ |
| AAA visuals | ✅ | — | ✅ |
| A real game: code, rules and state you keep | — | ✅ | ✅ |
| Driven by the original's own controller input | — | — | ✅ |
| Replayed beside the original, round after round, until it matches | — | — | ✅ |
| Runs in a browser tab, no GPU server | — | ✅ | ✅ |
| Open source | some | ✅ | ✅ |

World models generate frames. Prompt-to-game agents generate a guess. RecreateAAA recreates the game you show it,
and proves it by replaying the original's own input. **Same input. Same game.**

## Recording 2 Game

The method behind RecreateAAA: a gameplay recording goes in, a game that replays like it comes out.

<p align="center">
  <img src="docs/media/workflow.gif" alt="The workflow: the original game's video and inputs go to the Video Agent and the controller; Agent Build edits the game; Replay runs it with the same inputs; Compare sets it against the original and sends a fix list back, until it passes and the game artifact comes out" width="820">
</p>

1. **Original game.** The footage, and its recorded inputs when it has them.
2. **Video Agent.** Writes the contract: frame sampling, wiki search.
3. **Agent Build.** Edits the game: rule probes, Tripo assets, scene rebuild, colour grading.
4. **Replay.** Runs the game with the same inputs as the footage.
5. **Compare.** Sets it against the original; what does not match goes back to Agent Build as a fix list.
6. **Game artifact.** When it passes: a playable web game.

Your own coding agent does every step, with the pipeline's instructions and tools; nothing starts another agent.
A physically based render kit is on by default; Wiki research, Tripo 3D models and a Gaussian-splat reconstruction
of the place are options.
