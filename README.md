<img src=".claude-plugin/icon.png" alt="Faro icon" width="96" height="96">

# Faro

**A task list and a context meter for Claude Code, right above the prompt.**

[Español](README.es.md)

![Faro's detail: context by category, plan usage, tokens per message with the tool that used them, and what to do now](docs/detail.png)

Faro is a Claude Code mod. While Claude works, a band above the prompt shows the steps of the task at hand with a progress bar, so you can see where it is without scrolling the transcript. A status dot tells you when the context or your usage plan needs attention. **Details** opens what the session is spending:

- **Context:** tokens in use, split by category (system, tools, MCP, skills, memory, messages), and when it will compact.
- **Plan:** your 5-hour session and weekly usage, with the time each one resets, and what the session would cost at API prices.
- **Tokens per message:** what each of your latest messages added (as many as fit without scrolling, up to six) and **where it went**: the tool that returned the most (`Read 31k`, `Bash 12k`), with a `×3` mark on a message that cost far more than the rest.
- **What to do now:** at most two short actions, the most urgent first, each with a concrete figure. For example: *when your prompt cache expires* (after that, the next message rereads the whole context without the discount), when your 5-hour session will run out at the current pace, or how many messages are left before the warning.

It draws with Claude Code's own elements and theme colors, so it follows your light or dark theme. It works in the VS Code extension, in the Code tab of Claude Desktop on Windows and macOS, and in the terminal.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install faro --marketplace jesusprados-dev/faro
```

Answer `y` to add the marketplace, then pick a scope (user is the usual one).

From a shell:

```
claude plugin install faro --marketplace jesusprados-dev/faro
```

In Claude Desktop, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `jesusprados-dev/faro`, then **Add plugin**.

## Options

You set these when you install Faro, and can change them later in `/config`:

| Option | Default | What it does |
|---|---|---|
| `language` | `es` | Language of the band and the detail: `es` (Spanish) or `en` (English). |
| `warnTokens` | `350000` | Context tokens from which the status dot turns amber. |
| `alertTokens` | `600000` | Context tokens from which it turns red. |
| `sessionTitle` | on | Names each new session after its folder, so windows and the session list are easy to tell apart. Resumed sessions keep their name. |

The warnings are yours to tune: they are not Claude Code's limits. They only show in the band and never reach the conversation.

## How it works

![The band: the task with its progress bar and its steps, and the amber dot warning that the context passed 350k](docs/band.png)

- Faro registers one tool, `progreso`. Claude calls it to open the task list (`plan`, `titulo`) and to mark steps as done (`hechas`).
- If Claude starts using tools without opening the list, Faro adds a one-line note to the result that only the model sees, asking it to use the list. It does this at most once per response and never blocks anything. This reminder is what keeps the list showing up, so it is always on.
- When a response ends, a list left halfway is marked complete. When you send a new message, it is cleared. So the band never hangs on an old task.
- `/faro` opens and closes the detail, like the **Details** button.
- With `sessionTitle` on, a new session takes its folder's name when it starts (and again with your first message, in case Claude Code loaded Faro a moment later). Resumed sessions, `/clear` and compactions keep the name they have.
- To tell where a message's tokens went, Faro measures the size of each tool result (characters ÷ 4, an estimate). It only reads them: it never changes what Claude sees, and nothing leaves your machine.
- Everything else (context, usage, cost, prompt cache) is read locally from the session: it costs no tokens.

## Cost

- The `progreso` tool: about 150–200 tokens of fixed context per session, cached.
- About 100 tokens per call, and up to about 70 for a reminder, at most one per response.

## Development

```
claude plugin validate .
claude plugin test .
```

The tests draw the band on the `vscode`, `desktop` and `terminal` surfaces, with and without session data. `plugin validate` does not catch errors that only happen while drawing; the tests do.

Tested with Claude Code 2.1.347.

## License

[MIT](LICENSE)
