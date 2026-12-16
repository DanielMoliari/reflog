import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger'
import type { FastifyReply } from 'fastify'
import { Res } from '@nestjs/common'
import { PublicProfileService } from '../../application/services/public-profile.service'
import { renderProfileCard, renderNotFoundCard } from './card.svg'

@ApiTags('card')
@Controller('card')
export class CardController {
  constructor(private readonly publicProfileService: PublicProfileService) {}

  @Get(':username')
  @ApiOperation({
    summary: 'Embeddable SVG profile card',
    description:
      'Returns an SVG image suitable for embedding in a GitHub README via ![](https://reflog-dev.duckdns.org/api/v1/card/{username}). Cached by CDN for 1 hour.',
  })
  @ApiParam({ name: 'username', description: 'reflog public username' })
  @ApiQuery({ name: 'theme', required: false, enum: ['light', 'dark'] })
  @ApiProduces('image/svg+xml')
  async getCard(
    @Param('username') username: string,
    @Query('theme') themeParam: string | undefined,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const profile = await this.publicProfileService.getPublicProfile(username)

    const theme = themeParam === 'dark' ? 'dark' : 'light'
    const svg = profile ? renderProfileCard(profile, theme) : renderNotFoundCard(username, theme)

    await reply
      .status(200)
      .headers({
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(svg)
  }
}
