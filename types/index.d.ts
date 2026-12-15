export type Plan = { title: string; items: string[]; done: number }

export type Turn = { label: string; added: number }

export type Limit = { kind: string; percent: number; resetsAt?: string }

export type Snapshot = {
  tokens?: number
  window: number
  percent?: number
  compactAt?: number
  categories: { name: string; tokens: number }[]
  mcpTokens: number
  limits: Limit[]
}

declare module 'claude-code' {
  interface PluginState {
    'faro': {
      plan: Plan | null
      turns: Turn[]
      lastTokens: number | null
      label: string
      isOpen: boolean
      snapshot: Snapshot | null
    }
  }
}
