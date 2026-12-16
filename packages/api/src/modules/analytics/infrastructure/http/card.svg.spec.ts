import { describe, expect, it } from 'vitest'
import { renderNotFoundCard, renderProfileCard } from './card.svg'

const profile = {
  username: 'ada',
  displayName: 'Ada <Lovelace>',
  activeDays: 12,
  totalCommits: 1500,
  currentStreak: 4,
  longestStreak: 9,
  topLanguages: [{ name: 'TypeScript', bytes: 10, percent: 100 }],
  recentActivity: [{ date: new Date(), count: 5, level: 4 }],
}

describe('README card', () => {
  it('prints ink on paper by default', () => {
    const svg = renderProfileCard(profile)
    expect(svg).toContain('rx="12" fill="#ece4cf"')
    expect(svg).toContain('1.5k COMMITS')
  })

  it('switches every palette colour in dark', () => {
    const svg = renderProfileCard(profile, 'dark')
    expect(svg).toContain('rx="12" fill="#12110e"')
    for (const lightOnly of ['#ece4cf', '#15130e', '#c93a0f']) expect(svg).not.toContain(lightOnly)
  })

  it('escapes names and prints the real address', () => {
    const svg = renderProfileCard(profile)
    expect(svg).toContain('Ada &lt;Lovelace&gt;')
    expect(svg).toContain('reflog-dev.duckdns.org</text>')
  })

  it('drops languages that would not fit', () => {
    const topLanguages = ['TypeScript', 'HTML', 'JavaScript'].map((name) => ({ name, bytes: 1, percent: 33 }))
    const svg = renderProfileCard({ ...profile, topLanguages })
    expect(svg).toContain('>TYPESCRIPT / HTML</text>')
  })

  it('has a dark version of the not-found card', () => {
    expect(renderNotFoundCard('nobody', 'dark')).toContain('fill="#12110e"')
  })
})
