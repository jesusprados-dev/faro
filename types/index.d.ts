export type Plan = { title: string; items: string[]; done: number }

// `top`: la herramienta que más devolvió en ese mensaje (tokens estimados como caracteres / 4).
export type Turn = { label: string; added: number; top?: { tool: string; tokens: number } }

export type Limit = { kind: string; percent: number; resetsAt?: string }

// Una lectura del uso de la sesión de 5 h, para calcular su ritmo.
export type Sample = { t: number; pct: number; resetsAt?: string }

export type Snapshot = {
  tokens?: number
  window: number
  percent?: number
  compactAt?: number
  categories: { name: string; tokens: number }[]
  mcpTokens: number
  limits: Limit[]
  cost?: number
  cacheWarm?: boolean
  cacheExpiresAt?: number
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
      ritmo: Sample[]
    }
  }
}
