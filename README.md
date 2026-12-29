# Harpoon

English · [Türkçe](README.tr.md)

A split-screen 3D racing game for one to four people that runs in your browser.

<p align="center"><a href="https://erenoghuz.github.io/harpoon/"><img src="docs/play.png" width="240" alt="Play Harpoon in your browser"></a><br>You need a keyboard or a controller.</p>

<p align="center"><img src="docs/oyun.webp" width="800" alt="Two-player race on the canyon track: cars smash into each other ahead, then the blue car jumps a gap while the red one falls in"></p>

A friend and I wanted to play a two-player racing game, but we couldn't find one online that was easy to just open and play. So I made this one.

You race two laps, and the first one home wins. On the way you can hook a rival with your harpoon and drag them back, drive through question-mark boxes to pick up weapons, or push someone into a gap. Cars dent, lose parts and finally fall apart, and a wrecked car is back on the track a moment later.

If you get hooked, brake right away and the rope snaps. If two players hook each other at the same moment, it turns into a tug of war, and whoever taps the gas faster wins.

![Four-player split screen on the coast track](docs/dort-kisi.jpg)

There are three tracks: a city at night, a coast road and a canyon with gaps to jump. Each has its own music, shortcuts and a side road. Orange arrows point to a shortcut closed by a roadwork barrier. You can smash through it, but it slows you down.

![The three tracks: Eight Junction, Coast Road and Canyon Jump](docs/haritalar.jpg)

You can turn bots on or off. If you play alone without them, you race the ghost of your own best run.

## Download

To play without an internet connection, get `harpoon.html` from the [latest release](../../releases/latest) and double-click it. It opens in your browser. There is nothing to install.

It has been tried in Microsoft Edge on Windows 11. Other up-to-date browsers with 3D (WebGL) support should run it too, but they haven't been tested.

The game is in English and Turkish. It starts in Turkish if your browser is set to Turkish, and in English otherwise. You can switch with **TR** and **EN** in the top right corner of the menu.

## Controls

Every player picks their own controls in the menu. To use a controller, plug it in, press any button on it and then choose **Controller 1** under your player name.

| | WASD | Arrow keys | Controller |
|---|---|---|---|
| Drive | W A S D | ▲ ◀ ▼ ▶ | Left stick, A or right trigger for gas, B or left trigger for brake |
| Use weapon | E | K | X |
| Use weapon backwards | Q | J | LB |
| Harpoon | Space | L | Y |

Space or Enter starts the race, Esc goes back to the menu, R restarts. M turns the sound off, N the music.

Some things worth knowing:

- Tap the gas twice and hold it to push the engine harder. If it overheats, it stalls.
- Brake while turning to drift. A long drift gives you a boost.
- Hit the gas just before the countdown ends for a rocket start.

![The menu, with the four cars and their stats](docs/menu-en.jpg)

The four cars have the same total of points, spread differently. The Leo 26 is the fastest and breaks most easily, the Ponto corners best, the Kilo V6 takes the most damage, and the Siesta sits in between.

## Good to know

**Your records**, ghost runs, control choices and language are kept in your browser. Clearing the browser's data deletes them. The game doesn't send anything anywhere.

**Your own music:** put a file called `muzik.mp3` next to `harpoon.html` and the game plays that instead of its own tracks.

**The cars** and their names are made up. The game has no connection to any car maker.

## Changing the game

The game's code is in the [src](src) folder, split into files by topic: the cars are in `modeller.js`, the tracks in `haritalar.js`, the driving in `fizik.js` and the look of the menu in `stil.css`. The cars, tracks, sounds and music are all made in code. The comments in the code are in Turkish.

[harpoon.html](harpoon.html) is all of these files put together, so don't edit it by hand. Change a file in `src` with a text editor, run this in the project folder, then refresh the page:

```
node derle.mjs
```

You need [Node.js](https://nodejs.org) for this, and nothing else to install.

`node test/test.mjs` plays the game by itself in Chrome for a few minutes and checks that it still works the way it did. If you changed the gameplay on purpose, it's normal for the test to fail.

## How it was made

The idea and the decisions are mine. I made the code and this page together with Claude, Anthropic's AI. I also tested it myself.

## License

[MIT](LICENSE). Use it, change it, share it. Just keep the license text with it. The game includes [three.js](https://threejs.org), which is also under the MIT license; its notice is inside `harpoon.html`.
