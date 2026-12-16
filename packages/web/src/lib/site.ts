/** Endereço público do reflog: fonte única para links, cartões e metadados. */
export const SITE_URL = (process.env['NEXT_PUBLIC_APP_URL'] ?? 'https://reflog-dev.duckdns.org').replace(/\/$/, '')

/** O mesmo endereço sem protocolo, para imprimir em texto. */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '')

export const SUPPORT_URL = 'https://github.com/DanielMoliari/reflog/issues'
