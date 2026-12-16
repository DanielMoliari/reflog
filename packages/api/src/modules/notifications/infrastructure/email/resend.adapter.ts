import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Resend } from 'resend'
import type { DigestSummaryData, INotificationService } from '../../ports/notification.port'

@Injectable()
export class ResendAdapter implements INotificationService {
  private readonly logger = new Logger(ResendAdapter.name)
  private readonly fromAddress: string
  private _resend: Resend | null = null

  constructor(private readonly configService: ConfigService) {
    this.fromAddress = configService.get<string>('EMAIL_FROM', 'digest@reflog.dev')
  }

  // Lazy init — Resend only matters when we actually try to send. Lets the API boot without RESEND_API_KEY in dev.
  private get resend(): Resend | null {
    if (this._resend) return this._resend
    const apiKey = this.configService.get<string>('RESEND_API_KEY')
    if (!apiKey) return null
    this._resend = new Resend(apiKey)
    return this._resend
  }

  async sendWeeklyDigest(
    _userId: string,
    email: string,
    weekStart: Date,
    summary: DigestSummaryData,
  ): Promise<void> {
    const weekLabel = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

    if (!this.resend) {
      this.logger.warn(`RESEND_API_KEY not set — skipping digest email to ${email}`)
      return
    }

    try {
      await this.resend.emails.send({
        from: this.fromAddress,
        to: email,
        subject: `Your reflog week in review: ${weekLabel}`,
        html: this.buildDigestHtml(weekLabel, summary),
      })
      this.logger.log(`Weekly digest sent to ${email}`)
    } catch (err: unknown) {
      this.logger.error(`Failed to send digest to ${email}`, err)
    }
  }

  async sendStreakAlert(_userId: string, email: string, streakLength: number): Promise<void> {
    if (!this.resend) {
      this.logger.warn(`RESEND_API_KEY not set — skipping streak alert to ${email}`)
      return
    }

    try {
      await this.resend.emails.send({
        from: this.fromAddress,
        to: email,
        subject: `Your ${streakLength}-day streak just ended`,
        html: emailShell(`
          <h1 style="${H1}">${streakLength} days, on the record.</h1>
          <p style="${TEXT}">Your coding streak just ended, but it stays in your log. Start a new one today.</p>
          <a href="${appUrl()}/dashboard" style="color:#ff5a26;font-weight:700;font-size:15px;">Open your dashboard</a>
        `),
      })
    } catch (err: unknown) {
      this.logger.error(`Failed to send streak alert to ${email}`, err)
    }
  }

  async sendWelcomeEmail(_userId: string, email: string, displayName: string): Promise<void> {
    if (!this.resend) {
      this.logger.warn(`RESEND_API_KEY not set — skipping welcome email to ${email}`)
      return
    }
    try {
      await this.resend.emails.send({
        from: this.fromAddress,
        to: email,
        subject: `Welcome to reflog, ${displayName}`,
        html: this.buildWelcomeHtml(displayName),
      })
      this.logger.log(`Welcome email sent to ${email}`)
    } catch (err: unknown) {
      this.logger.error(`Failed to send welcome email to ${email}`, err)
    }
  }

  private buildWelcomeHtml(displayName: string): string {
    return emailShell(`
      <h1 style="${H1}">Welcome, ${esc(displayName)}.</h1>
      <p style="${TEXT}">
        reflog keeps the record of your coding life: commit streaks, pull requests, code review patterns and language trends, always up to date.
      </p>
      <div style="${BOX}">
        <p style="${LABEL}">Get started in 3 steps</p>
        <ol style="margin:0;padding-left:18px;color:#ddd5bf;font-size:15px;line-height:2;">
          <li>Open your dashboard and go to <strong>Repos</strong></li>
          <li>Click <strong>Track</strong> on any repository you want to follow</li>
          <li>Share your public profile, in light or dark</li>
        </ol>
      </div>
      <a href="${appUrl()}/dashboard" style="display:inline-block;background:#ff5a26;color:#15130e;font-weight:700;font-size:15px;text-decoration:none;padding:13px 26px;border-radius:8px;">Open your dashboard</a>
      <p style="margin:32px 0 0;color:#8a836f;font-size:12px;line-height:1.6;">
        You are receiving this because you signed up for reflog. If this was not you, you can safely ignore this email.
      </p>
    `)
  }

  private buildDigestHtml(weekLabel: string, s: DigestSummaryData): string {
    const row = (label: string, value: string, hot = false) => `
      <div style="${BOX}margin-bottom:12px;">
        <p style="${LABEL}margin-bottom:4px;">${label}</p>
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:1.1;color:${hot ? '#ff5a26' : '#f7f2e6'};">${value}</div>
      </div>`
    return emailShell(`
      <h1 style="${H1}">Week of ${esc(weekLabel)}</h1>
      <p style="${TEXT}">Your week, on the record.</p>
      ${row('Commits', String(s.totalCommits), true)}
      ${row('PRs merged', String(s.totalPrsMerged))}
      ${row('Active days', `${s.activeDays}/7`)}
      ${s.topRepository ? `<p style="${TEXT}margin-top:20px;">Top repo: <strong style="color:#f7f2e6;">${esc(s.topRepository)}</strong></p>` : ''}
    `)
  }
}

// ── peças dos e-mails (mesma identidade do app; só estilos inline, por causa dos clientes de e-mail) ──

const H1 = "font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.15;font-weight:500;margin:0 0 10px;color:#f7f2e6;"
const TEXT = 'color:#c3bba5;margin:0 0 24px;font-size:15px;line-height:1.65;'
const BOX = 'background:#1a1813;border:1px solid #2d2a22;border-radius:10px;padding:18px 20px;margin-bottom:28px;'
const LABEL = 'font-size:12px;color:#a39c87;text-transform:uppercase;letter-spacing:.08em;margin:0 0 10px;'

function appUrl(): string {
  return (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? 'https://reflog-dev.duckdns.org').replace(/\/$/, '')
}

function esc(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function emailShell(body: string): string {
  return `
    <div style="font-family:Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;background:#12110e;color:#efe8d6;padding:32px;border-radius:14px;">
      <p style="margin:0 0 28px;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#efe8d6;">
        <img src="${appUrl()}/icon-192.png" width="32" height="32" alt="" style="vertical-align:middle;margin-right:10px;border-radius:7px;" />reflog
      </p>
      ${body}
    </div>
  `
}
