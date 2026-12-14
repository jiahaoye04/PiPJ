<div align="center">

# PiPJ

**The video you're watching, in an always-on-top floating window, with proper controls.**

[Castellano](README.md) · English

`v2.0.0` · Brave · Chrome · Edge · Opera · Vivaldi

</div>

---

PiPJ moves the video out of the tab into a small window that stays above everything while you work. You can move it, resize it, hide it with a shortcut and control it without going back to the browser.

It is the evolution of **PiPControl**: it keeps its global shortcuts (hide, volume, ±5 s, play/pause, sizes) and adds its own controls inside the window.

## Features

**In the floating window**
- Play/pause, ±5 s, volume, mute and speed (0.25x – 3x).
- Progress bar with current and total time; click or drag to seek.
- Controls hide on their own and come back when you move the mouse.
- Mouse wheel for volume and a button to go back to the tab.
- Remembers the last size.

**From any program** (with the helper installed)

| Shortcut | Action |
|---|---|
| `Ctrl+Alt+P` | Hide / show the window |
| `Ctrl+Alt+↑` / `↓` | Video volume up / down |
| `Ctrl+Alt+←` / `→` | Back / forward 5 s |
| `Ctrl+Alt+Space` | Play / pause |
| `Ctrl+Alt+1` / `2` / `3` | Size 25% / 33% / 50% of the screen width |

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

## Usage

1. On the video's tab press `Alt+P` or click the PiPJ icon.
2. Place the window by dragging its title bar and resize it from the edges.
3. To close it: `Alt+P` again, the ↗ button in the window or its ✕. The video goes back to its place on the page.

## Options

Right click on the icon → **Options**. You can:
- Change any shortcut: click the box and press the combination (Backspace disables it).
- Enable *Pause on hide*.
- Set the seek step, volume step, the three quick sizes and how long the controls take to hide.
- See the helper status and whether a global shortcut is taken by another program.

## Known limitations

- **It has to be opened from the tab.** The browser requires a real gesture on the page, so `Ctrl+Alt+P` hides and shows the window but can't open it the first time.
- **Videos embedded from another domain** (a YouTube video inside another site): they open in the browser's native PiP, with its basic controls. Global shortcuts still work.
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
│  ├─ defaults.js        Defaults and shortcut parser
│  ├─ background.js      Helper connection and routing
│  ├─ content.js         Floating window and controls
│  ├─ options.html/.js   Options page
│  └─ icons/
├─ host/
│  ├─ pipj_host.py       Helper (global shortcuts, hide, sizes)
│  └─ com.jiahao.pipj.json
├─ instalar.bat          Install
├─ desinstalar.bat       Uninstall
├─ CHANGELOG.md
└─ README.md / README.en.md
```

If something doesn't respond, check `host/pipj_host.log`.
