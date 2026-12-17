# Contributing to Headroom

Thanks for helping out! Bug reports, ideas and pull requests are all welcome.

By taking part you agree to follow the [code of conduct](CODE_OF_CONDUCT.md). To report a security problem, follow the [security policy](SECURITY.md) instead of opening an issue.

## Reporting bugs and asking for features

Open an [issue](https://github.com/rpuerta-dev/headroom/issues/new/choose) and pick a template. For bugs, the most useful details are:

- your Claude Code version (`claude --version`),
- where you saw it: terminal, desktop app or IDE,
- what you expected, and what happened instead.

## Working on the code

You need [Claude Code](https://github.com/anthropics/claude-code) installed. There is nothing else to install: no `npm install`, no build step.

```bash
git clone https://github.com/rpuerta-dev/headroom.git
cd headroom
claude --plugin-dir .        # Claude Code with the mod loaded from this folder; saving a file reloads it
```

Before opening a pull request, run:

```bash
claude plugin validate .     # the manifest, hooks and state contract
claude plugin test .         # every test in tests/
```

Once Claude Code has loaded the mod from this folder, it writes its API types to `.claude-plugin/types/`, and `npx tsc -p .` type-checks the code.

### Where things go

The [project structure](README.md#project-structure) in the README maps every file. In short:

- **`hooks/core/`** is pure logic with no engine calls. Most fixes and features start here, with a unit test.
- **`hooks/tracking/`** reacts to Claude Code's readings.
- **`hooks/ui/`** draws. Test drawing on both the `terminal` and `desktop` surfaces.
- **`hooks/state.ts`** is the only file that reads or writes session state (see [the loader's rules](README.md#development)).

### Style

- Name things for what they mean (`contextZone`, `isUsageBarOn`), and give exported functions a short doc comment.
- Prefer small, readable functions over clever ones.
- Do not rename the store or state keys in `hooks/state.ts`: existing installs keep their data under them.

## Pull requests

- Keep each pull request to one change, and describe what it changes and why.
- Add or update tests for what you change.
- Update the README when the behavior or the settings change.
