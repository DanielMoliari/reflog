import { ExecutionContext, Injectable } from '@nestjs/common'
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql'
import { ThrottlerGuard } from '@nestjs/throttler'

type HeaderSink = { header: (name: string, value: unknown) => unknown }

/**
 * ThrottlerGuard that also works in GraphQL resolvers.
 *
 * The stock guard reads `req`/`res` from `context.switchToHttp()`, which in a
 * GraphQL resolver are the resolver's `root`/`args` (so `req` is undefined and
 * `getTracker` throws "Cannot read properties of undefined (reading 'ip')").
 * Here the request comes from the GraphQL context built in `AppModule`.
 */
@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  protected override getRequestResponse(context: ExecutionContext): {
    req: Record<string, unknown>
    res: Record<string, unknown>
  } {
    if (context.getType<GqlContextType>() !== 'graphql') return super.getRequestResponse(context)

    const gqlCtx = GqlExecutionContext.create(context).getContext<{
      request?: Record<string, unknown>
      req?: Record<string, unknown>
      reply?: HeaderSink
    }>()
    const req = gqlCtx.request ?? gqlCtx.req ?? { headers: {} }
    // Throttler writes X-RateLimit-* headers through `res.header(...)`; fall back to a no-op.
    const res = (gqlCtx.reply ?? { header: () => undefined }) as unknown as Record<string, unknown>
    return { req, res }
  }
}
