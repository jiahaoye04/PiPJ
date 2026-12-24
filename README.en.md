<div align="center">

<img src="extension/icons/128.png" width="128" height="128" alt="PiPJ logo: a TV set">

# PiPJ

**The video you're watching, in an always-on-top floating window, with proper controls.**

[Castellano](README.md) · English

`v2.2.0` · Brave · Chrome · Edge · Opera · Vivaldi

</div>

---

> **New in 2.2.0 “Sin cortes” (Uncut)**: the video is always shown whole, the window takes the shape of each video, and there is a keyboard cheat sheet (`H`). Full list in the [CHANGELOG](CHANGELOG.md) (Spanish).

PiPJ moves the video out of the tab into a small window that stays above everything while you work. You can move it, resize it, hide it with a shortcut and control it without going back to the browser.

It is the evolution of **PiPControl**: it keeps its global shortcuts (hide, volume, ±5 s, play/pause, sizes) and adds its own controls inside the window.

## Features

**In the floating window**
- Play/pause, ±5 s, volume, mute and speed (0.25x – 3x).
- Progress bar with current and total time; click or drag to seek.
- Controls hide on their own and come back when you move the mouse.
- Mouse wheel for volume and a button to go back to the tab.
- **Adjustable black filter** (10–90%) so the content is hard to make out from a distance, with optional blur. Remembers level and state.
- **Adapts to each video**: if the next one is vertical, the window turns vertical (with the helper).
- **Keyboard cheat sheet** next to the video, with your own shortcuts.
- Follows the page when it switches players between videos.
- Remembers the last size, and keeps speed and volume from one video to the next.

**From any program** (with the helper installed)

| Shortcut | Action |
|---|---|
| `Ctrl+Alt+P` | Hide / show the window |
| `Ctrl+Alt+↑` / `↓` | Video volume up / down |
| `Ctrl+Alt+←` / `→` | Back / forward 5 s |
| `Ctrl+Alt+Space` | Play / pause |
| `Ctrl+Alt+1` / `2` / `3` | The window's long side takes 25% / 33% / 50% of the screen width |
| `Ctrl+Alt+PgDn` / `PgUp` | Black filter: darker / lighter |
| `Ctrl+Alt+0` | Black filter: on / off |

When hidden, the video keeps playing. If you'd rather pause it and resume on show, enable it in the options.

**Keyboard inside the window**

| Key | Action |
|---|---|
| `Space` / `K` | Play / pause |
| `←` `→` / `J` `L` | −5 s / +5 s |
| `↑` `↓` | Volume |
| `M` | Mute |
| `+` / `-` | Speed ±0.25x |
| `0` | Normal speed (1x) |
| `D` / `S` | Black filter: darker / lighter |
| `F` | Black filter: on / off |
| `H` / `?` | Show or hide the cheat sheet |
| `Alt+P` | Close and return the video to the page |

## Installation

### 1. Extension
1. Open `brave://extensions` (or `chrome://extensions`, `edge://extensions`).
2. Turn on **Developer mode**.
3. **Load unpacked** → choose the `extension` folder.

The floating window already works at this point.

### 2. Helper (global shortcuts and hiding)
1. Run `instalar.bat` (double click, no admin rights needed).
2. Open the PiPJ options (right click on the icon → **Options**) and press **Reintentar conexión**. It should say *Conectado*.

No need to start it yourself: the browser launches and closes it. Requirements: Windows 10/11 and Python 3.8 or later. Standard library only.

> Don't move the folder after installing. If you do, run `instalar.bat` again.

### Updating

1. Replace the files with the new ones **in the same folder**.
2. In `brave://extensions`, press PiPJ's reload button.
3. Reload the video's tab.

There is no need to run `instalar.bat` again: the browser relaunches the helper, already on the new version. The options page shows both versions.

## Usage

1. On the video's tab press `Alt+P` or click the PiPJ icon.
2. Place the window by dragging its title bar and resize it from the edges.
3. To close it: `Alt+P` again, the ↗ button in the window or its ✕. The video goes back to its place on the page.

## Options

Right click on the icon → **Options**. You can:
- Change any shortcut: click the box and press the combination (Backspace disables it).
- Enable *Pause on hide*.
- Add blur to the black filter (0–10 px; 0 = darken only).
- Set the seek step, volume step, the three quick sizes and how long the controls take to hide.
- See the helper status and whether a global shortcut is taken by another program.

## Window shape and size

- The video is **always shown whole**. If the window doesn't match its shape, it is centred with black bars.
- When the video changes, the window takes its aspect ratio. It keeps the area of the last size you chose, by hand or with `Ctrl+Alt+1/2/3`, and the corner nearest to the monitor's corner stays put. It never leaves the screen.
- It waits a little over half a second before changing, and if the window is hidden it adjusts without showing up.
- The helper does this, because the browser only allows resizing right after a click or key press in the window. Without it, you get the black bars.

## Keyboard cheat sheet

`H`, `?` or the **?** button in the bar. It opens to the right of the video or, if there is no room on the monitor, to the left; the video doesn't move. Without the helper and with no room on the right, it opens over the video. It shows the shortcuts you have in Options: disabled ones are left out, and those that don't work are dimmed with the reason. The interface is in Spanish.

## Black filter

A black layer above the video and below the controls. Up close you can still watch; from a distance it's hard to tell what it is.

- **◐ button** in the bar: click to turn it on or off; scroll over it for darker or lighter.
- Goes from 10% to 90% in 10% steps. Raising it while off turns it on at 10%; lowering it below 10% turns it off.
- The next window opens with the same state and level.
- For more privacy, set a blur in Options: it only applies while the filter is on.

## Known limitations

- **It has to be opened from the tab.** The browser requires a real gesture on the page, so `Ctrl+Alt+P` hides and shows the window but can't open it the first time.
- **If the site reloads the whole page** between videos, the browser closes the window and won't let it reopen without a click or key press on the page.
- **Site subtitles:** those drawn by the page outside the video, such as YouTube's, don't show in the window.
- **Minimum width:** the browser won't make the window narrower than about 240 px. A very small vertical video comes out slightly larger.
- **Ads:** those that use the same player show in the window, just as on the page.
- **Videos embedded from another domain** (a YouTube video inside another site): they open in the browser's native PiP, with its basic controls and no black filter. The hide, volume, seek and play/pause global shortcuts still work.
- **Netflix** doesn't allow seeking by touching the video directly: ±5 s may raise an error there.
- **Live streams:** the progress bar only shows when there is room to rewind.
- **Firefox:** lacks the required API. The extension loads, but tells you to use Firefox's own picture-in-picture button.
- **Two browsers with PiPJ at the same time:** the first one to start gets the global shortcuts. The other's options show which ones are taken.

## Uninstall

1. Run `desinstalar.bat`.
2. Remove the extension from `brave://extensions`.

## Layout

```
PiPJ/
├─ extension/            Extension (Manifest V3, dependency-free JS)
│  ├─ manifest.json
│  ├─ defaults.js        Defaults, actions and keys
│  ├─ background.js      Helper connection and routing
│  ├─ content.js         Floating window and controls
│  ├─ options.html/.js   Options page
│  └─ icons/
├─ host/
│  ├─ pipj_host.py       Helper (global shortcuts, hide, size and position)
│  └─ com.jiahao.pipj.json
├─ tests/                Tests (not needed to use PiPJ)
├─ docs/                 Technical notes (Spanish)
├─ instalar.bat          Install
├─ desinstalar.bat       Uninstall
├─ CHANGELOG.md
└─ README.md / README.en.md
```

If something doesn't respond, check `host/pipj_host.log`.
