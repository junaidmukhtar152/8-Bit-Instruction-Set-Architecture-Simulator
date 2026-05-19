# 8ISA Simulator 🎉🚀

> A small, educational 8-bit ISA simulator for learning CPU design and assembly programming. Built with plain JavaScript and a minimal web UI. 🧠💻

## Features ✨

- ✅ Interactive browser-based UI (no build step)
- 🛠️ Modular code: `app.js`, `assembler.js`, `cpu.js`, `ui.js`
- 📦 Simple assembler + CPU execution loop
- 🔍 Step-through execution, breakpoints, and state inspection
- 🐞 Helpful debug output and error messages

## Demo 🎬

Open `index.html` in your browser (double-click or serve with a local server) to try the simulator. 🌐🪟

## Files 📁

- `index.html` — main page and UI shell
- `styles.css` — presentation and layout 🎨
- `app.js` — app bootstrap and wiring
- `ui.js` — UI helpers and DOM integration 🧩
- `assembler.js` — text → machine code assembler 🧾
- `cpu.js` — CPU core and execution logic ⚙️

## Getting Started 🏁

1. Clone or download the project ✅
2. Open `index.html` in a browser or run a local server (recommended) 🧭

### Run with Python (Quick) 🐍

```bash
python -m http.server 8000
# then open http://localhost:8000 in your browser
```

### Run with Node `http-server` (optional) 📦

```bash
npm install -g http-server
http-server -c-1 .
# then open the printed URL in your browser
```

## Usage 🧑‍💻

- Paste or write assembly code in the editor pane ✍️
- Use the assembler to convert to machine code 🧾
- Load code into the simulator and press `Run`, `Step`, or `Reset` ▶️⏸️🔁
- Inspect registers, flags, and memory in the side panels 🔬📈

## Common Commands & Tips 💡

- Step through instructions with `Step` to learn how each opcode affects state 🐢
- Use `Reset` to clear registers and memory 🔁
- Check console for assembler errors and stack traces 🧯

## Troubleshooting 🛠️

- If UI doesn't show up, open DevTools (F12) and check for JS errors 🪲
- If assembly fails, look for syntax hints in the assembler's error output 📝

## Contributing 🤝

Contributions welcome! Fork the repo, make changes, and open a PR. Suggested small tasks:

- Add new instructions to `cpu.js` ➕
- Improve assembler error messages in `assembler.js` 🛠️
- Add persistent state (localStorage) for programs 💾

## License & Credits 🏷️

This project is for learning and demo purposes. Use and adapt freely — attribution appreciated. ❤️

## Contact & Support 📣

If you find bugs or want features, open an issue or reach out. Happy hacking! 🔧🔥

---

Made with ❤️ and lots of emojis 😄👍
