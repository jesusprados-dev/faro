import { expect, test } from 'claude-code/testing'

// Las opciones que se eligen al instalar (`userConfig` en plugin.json).

const PROMPT = { wait: false, origin: { kind: 'composer' } } as const

test('en inglés, la banda y el detalle salen en inglés', { options: { language: 'en' } }, async ($, on) => {
  on('command.register', () => ({ value: { command: 'faro' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__faro__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'hello', ...PROMPT })
  await $.command.run({ command: 'faro' } as never)

  const out = JSON.stringify(
    await $.ui.render({ component: 'AbovePrompt', surface: 'vscode', props: { bodyColumns: 100, hasSurvey: false } } as never),
  )
  expect(out).toContain('TOKENS PER MESSAGE')
  expect(out).toContain('All good')
  expect(out).not.toContain('Todo bien')
})
