/** A folha compartilhável existe em duas impressões: papel (claro) e tinta (escuro). */
export type SheetTheme = 'light' | 'dark'

export function parseSheetTheme(value: string | string[] | null | undefined): SheetTheme {
  return value === 'dark' ? 'dark' : 'light'
}

/** `?theme=dark` só aparece quando é preciso: o endereço claro continua limpo. */
export function themeQuery(theme: SheetTheme): string {
  return theme === 'dark' ? '?theme=dark' : ''
}
