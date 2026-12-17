# Security policy

## Supported versions

Only the latest release of Headroom gets security fixes. Update with:

```bash
claude plugin update headroom@headroom
```

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

Report it privately through GitHub instead:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Describe the problem, the Claude Code version you used, and how to reproduce it.

Only the maintainer can see the report. You will get an answer in the advisory thread, and credit in the fix if you want it. This is a small project maintained on a best-effort basis, so thank you for your patience.

## What Headroom touches

To help you judge what counts as a vulnerability, here is what the mod does and does not do:

- It **makes no network calls**.
- It **reads** only what Claude Code already reports: token counts, the context window size, rate-limit percentages and reset times, and model ids.
- It **stores** its settings and the 5-hour split in Claude Code's local plugin store, on your machine.
- It **does not** hook tool calls or permission checks, and does not read your files, prompts or responses.

Anything that makes Headroom do more than this (send data out, read or change other data, interfere with tool calls or permissions) is a security issue, and worth reporting.
