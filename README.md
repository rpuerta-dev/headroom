# ✦ Headroom

**See how much room you have left in Claude Code, right above the prompt.**

Headroom is a Claude Code mod that adds three live gauges above the prompt: how full the context window is, how much of your 5-hour limit you have used (and by which model), and your weekly limit. It warns you before you hit a wall.

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![Claude Code mod](https://img.shields.io/badge/Claude%20Code-mod-D97757.svg)
![No network calls](https://img.shields.io/badge/network-none-16A660.svg)

```text
🧠 Context 90k · Healthy · 45% of 200k · auto-compact at 160k
███████████████████████░░░░░░░░░░░░░░░░┃ 160k
⚡ 5-hour usage 42% · resets in 2h 0m  ● Opus 5.5 30%  ● Sonnet 5.5 10%  ● Claude Desktop 2%
█████████████████░░░░░░░░░░░░░░░░░░░░░░░  42%
📅 Weekly usage 18% · resets in 3d 4h
███████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  18%
```

Prefer something quieter? The compact layout fits it all on one line:

```text
🧠 90k Healthy  ·  ⚡ 42% in 2h 0m  ·  📅 18% week
```

In the terminal the bars are drawn with characters; in the desktop app they are thin colored tracks, with a label for each model when you hover over its part of the bar.

## Features

- **Context gauge by tokens, not percent.** Colors go from Clean to Chaotic, with advice on when to `/compact` or `/clear`, and a `┃` marker where auto-compaction will run.
- **5-hour usage, split by model.** Each model family has its own color (Opus, Sonnet, Haiku, Fable), so you can see what is eating your limit. Usage from outside this session shows up as *Claude Desktop*.
- **Weekly usage**, when your plan has a weekly limit.
- **Alerts.** A pop-up when 5-hour or weekly usage passes 80% (once per window), and when the context turns Crowded.
- **A settings pane.** Open it with `/headroom` or the **✦ Headroom** button in the prompt footer. Every choice is remembered across sessions.

## Install

At the prompt of a Claude Code terminal session:

```text
/plugin install headroom --marketplace rpuerta-dev/headroom
```

Or from a shell:

```bash
claude plugin install headroom --marketplace rpuerta-dev/headroom
```

Answer `y` to add the marketplace, then pick a scope (user scope is the usual choice). The mod is active right away, and the gauges fill in with Claude's next response.

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `rpuerta-dev/headroom`, then **Add plugin**.

> **Note:** The usage rows need a Claude subscription. With an API key, Claude Code gets no rate-limit readings, so only the context gauge has data to show.

## Settings

Open the pane with `/headroom` or the **✦ Headroom** footer button.

| Setting | What it does |
| --- | --- |
| **Usage bar** | Turns every gauge on or off at once. |
| **Context** | The context gauge. |
| **5-hour usage** | The 5-hour gauge, colored by model. |
| **Weekly usage** | The 7-day gauge. It only appears once Claude Code reports a weekly limit. |
| **Alerts** | Pop-ups at 80% usage and when the context turns Crowded. |
| **Layout** | *Full*: a bar for each gauge. *Compact*: one line of text. |
| **Context limits** | How early the context zones start: *Tighter* (×0.5), *Standard*, or *Looser* (×2). |

## The context zones

Headroom measures the context in **tokens** because quality drops with how much the model has to read, not with how big its window is. 400k tokens is 40% of a 1M window, but well past the point where people on a 200k window notice Claude forgetting earlier decisions (around 100k to 130k).

| Zone | Starts at (Standard) | Advice |
| --- | --- | --- |
| 🟢 Clean | 0 | |
| 🟢 Healthy | 50k | |
| 🟡 Filling | 100k | `/compact` at a good stopping point |
| 🟠 Crowded | 140k | `/compact` now · `/clear` if the task is done |
| 🔴 Chaotic | 200k | `/clear` and start fresh, or `/compact` |

Close to auto-compaction the zone goes up no matter the token count: within 15% of it the context counts as at least Crowded, and within 5% as Chaotic. The bar is full at the Chaotic line, or at the auto-compaction point if that comes first.

These limits are rules of thumb taken from people's reports, not figures Anthropic publishes. If they don't match how you work, change them with **Context limits**.

## How the 5-hour split works

Claude Code only reports the window's **total** percent. Headroom works out who used it:

1. **Weighing tokens.** Each model request's tokens are weighted by the ratios of Claude's API prices: input ×1, output ×5, cache writes ×1.25, cache reads ×0.05.
2. **Splitting each rise.** When the percent goes up during steady use, the rise is split between the models this session called, by their weighted tokens.
3. **Learning rates.** Those same rises teach Headroom how many points of the limit a token of each model costs, as a moving average.
4. **Spotting usage elsewhere.** After a pause of more than 5 minutes, this session only gets as much of a rise as its learned rates explain. The rest is shown as **Claude Desktop**, which stands for any usage outside this session: the desktop app, claude.ai, or another terminal. A rise with no request from this session behind it goes there too.
5. **The starting point.** Whatever the window already held the first time Headroom saw it is shown as **Before this bar**.

The split is saved, so it survives `/clear` and restarts. It is an **estimate**: Anthropic does not say exactly how the limit counts tokens.

## Privacy

Headroom makes no network calls. It reads the token counts and rate-limit percentages Claude Code already has, and keeps its settings and the 5-hour split in Claude Code's local plugin store.

## Project structure

```text
headroom/
├── .claude-plugin/
│   ├── plugin.json          the mod's manifest
│   └── marketplace.json     makes this repository installable with /plugin
├── hooks/
│   ├── hooks.json           points Claude Code at register.tsx
│   ├── register.tsx         entry point: connects Claude Code's events to the handlers
│   ├── state.ts             session state, saved settings and store keys
│   ├── theme.ts             every color and glyph
│   ├── core/                pure logic, no engine calls
│   │   ├── context.ts       context zones, bar scale and cells
│   │   ├── ledger.ts        the 5-hour split between models
│   │   ├── models.ts        model labels, colors and bar segments
│   │   └── format.ts        how tokens, percents and times read
│   ├── tracking/            reacts to Claude Code's readings
│   │   ├── context.ts       context size, auto-compaction point, Crowded alert
│   │   ├── usage.ts         5-hour and weekly readings, model requests
│   │   └── alerts.ts        the pop-ups
│   └── ui/                  what gets drawn
│       ├── band.tsx         the gauges above the prompt
│       ├── bar.tsx          one bar, for the terminal or the desktop app
│       ├── menu.tsx         the settings pane
│       └── footer-button.tsx
├── tests/                   run with `claude plugin test .`
└── types/index.d.ts         the state Headroom declares to Claude Code
```

## Development

```bash
claude --plugin-dir .        # run Claude Code with the mod loaded from this folder; saving a file reloads it
claude plugin validate .     # check the manifest, the hooks and the state contract
claude plugin test .         # run the tests in tests/
```

The first time Claude Code loads the mod from this folder, it writes its API types to `.claude-plugin/types/` (ignored by git). `tsconfig.json` extends them, so after that your editor and `npx tsc -p .` type-check the code.

A few rules from Claude Code's module loader shape the code:

- `read` and `update` only accept a state atom declared in the same file, so **all session state goes through `hooks/state.ts`**.
- `$` (the engine) can only be passed to a **`function` declaration** in another file, not to an arrow function.
- Event matchers in `register.tsx` use **literal strings**, so `claude plugin validate` can read them.

Built and tested against Claude Code 2.1.351.

## Contributing

Bug reports, ideas and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
