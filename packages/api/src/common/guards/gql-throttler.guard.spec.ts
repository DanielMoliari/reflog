import 'reflect-metadata'
import { describe, it, expect, vi } from 'vitest'
import { Reflector } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerStorageService, type ThrottlerModuleOptions } from '@nestjs/throttler'
import { GqlExecutionContext } from '@nestjs/graphql'
import { GqlThrottlerGuard } from './gql-throttler.guard'

class Handler {
  resolve() {
    return null
  }
}

function makeContext(gqlCtx: unknown, type: string = 'graphql') {
  return {
    getType: () => type,
    getClass: () => Handler,
    getHandler: () => Handler.prototype.resolve,
    getArgs: () => [undefined, {}, gqlCtx, {}],
    getArgByIndex: (i: number) => [undefined, {}, gqlCtx, {}][i],
    switchToHttp: () => ({ getRequest: () => undefined, getResponse: () => undefined }),
  } as never
}

async function build(options: ThrottlerModuleOptions) {
  const storage = new ThrottlerStorageService()
  const guard = new GqlThrottlerGuard(options, storage, new Reflector())
  await guard.onModuleInit()
  return guard
}

describe('GqlThrottlerGuard', () => {
  it('the stock ThrottlerGuard breaks in GraphQL (regression reference)', async () => {
    const storage = new ThrottlerStorageService()
    const stock = new ThrottlerGuard([{ name: 'short', ttl: 1000, limit: 5 }], storage, new Reflector())
    await stock.onModuleInit()
    await expect(stock.canActivate(makeContext({ request: { ip: '1.1.1.1', headers: {} } }))).rejects.toThrow(/ip/)
  })

  it('takes the request from the GraphQL context and counts per IP', async () => {
    const guard = await build([{ name: 'short', ttl: 1000, limit: 2 }])
    const header = vi.fn()
    const ctxA = { request: { ip: '10.0.0.1', headers: {} }, reply: { header } }
    const ctxB = { request: { ip: '10.0.0.2', headers: {} }, reply: { header } }

    expect(await guard.canActivate(makeContext(ctxA))).toBe(true)
    expect(await guard.canActivate(makeContext(ctxA))).toBe(true)
    await expect(guard.canActivate(makeContext(ctxA))).rejects.toThrow()
    // another visitor is not affected
    expect(await guard.canActivate(makeContext(ctxB))).toBe(true)
    expect(header).toHaveBeenCalled()
  })

  it('works when the context has no reply', async () => {
    const guard = await build([{ name: 'short', ttl: 1000, limit: 5 }])
    expect(await guard.canActivate(makeContext({ req: { ip: '10.0.0.3', headers: {} } }))).toBe(true)
  })

  it('keeps HTTP behavior for non-GraphQL contexts', async () => {
    const guard = await build([{ name: 'short', ttl: 1000, limit: 5 }])
    const spy = vi.spyOn(GqlExecutionContext, 'create')
    const req = { ip: '10.0.0.4', headers: {} }
    const res = { header: vi.fn() }
    const ctx = {
      ...(makeContext({}, 'http') as object),
      switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    } as never
    expect(await guard.canActivate(ctx)).toBe(true)
    expect(spy).not.toHaveBeenCalled()
  })
})
