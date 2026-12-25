import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { run } from '../../skills/opc-launcher/scripts/preflight.mjs'

const env = { WEAVEFOX_MANAGEMENT_KEY:'management-test', WEAVEFOX_API_KEY:'service-test' }
const option = { skuId:'test', price:'6.00', currency:'CNY', billingMode:'ONE_TIME' }
const product = { productName:'教程', outProductId:'course', capabilityStatus:'ENABLED',
  billingMode:'ONE_TIME', chargingOptions:[option] }
let dir, config
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'opc-helper-'))
  config = join(dir, 'launch.config.json')
  await writeFile(config, JSON.stringify({
    hostings:[{provider:'weavefox-pages', config:{publicId:'example-app'}}], backends:[]
  }))
})
afterAll(() => rm(dir, {recursive:true, force:true}))

const inventory = (request, credentials = env) =>
  run(['products','--name','教程','--config',config], credentials, request)

describe('VibePay discovery for voluntary support', () => {
  it('uses the bound app and only the management credential for one read', async () => {
    const request = vi.fn(async () => Response.json({data:{products:[product]}}))
    const result = await inventory(request)
    expect(result.status).toBe('one_time_candidate')
    expect(request).toHaveBeenCalledOnce()
    const [url, init] = request.mock.calls[0]
    expect(url.href).toBe('https://www.weavefox.cn/api/open/v1/cloud/vibe-pay/products?publicId=example-app')
    expect(init.method ?? 'GET').toBe('GET')
    expect(init.headers.Authorization).toBe('Bearer management-test')
    expect(init.redirect).toBe('error')
    const diagnostic = await run(['check','--config',config],env)
    for (const key of Object.values(env)) expect(JSON.stringify([result,diagnostic])).not.toContain(key)
  })

  it('does not use a service key for inventory', async () => {
    const request = vi.fn()
    expect((await inventory(request,{WEAVEFOX_API_KEY:'service-test'})).status).toBe('authorization_required')
    expect(request).not.toHaveBeenCalled()
  })

  it.each([
    [[], 'no_match'],
    [[{...product,productName:'其他商品'}], 'no_match'],
    [[product,{...product,outProductId:'other'}], 'ambiguous'],
    [[{...product,capabilityStatus:'PENDING'}], 'setup_required'],
    [[{...product,chargingOptions:[]}], 'review_tiers'],
    [[{...product,billingMode:'QUANTITY'}], 'review_tiers'],
    [[{...product,chargingOptions:[{...option,price:'0.00'}]}], 'review_tiers']
  ])('classifies inventory %j as %s', async (products,status) => {
    const result = await inventory(async () => Response.json({products}))
    expect(result.status).toBe(status)
    if (status === 'no_match') expect(result.url).toBe('https://www.weavefox.cn/vibe-pay/mine')
  })

  it('distinguishes an inaccessible inventory from a missing product', async () => {
    const denied = await inventory(async () => new Response('',{status:403}))
    expect(denied.status).toBe('access_denied')
    const failed = await inventory(async () => Response.json({code:409,data:{products:[]}}))
    expect(failed.status).toBe('query_failed')
  })
})

describe('read-only release state', () => {
  it.each([[0,false,'release_unconfirmed'],[1,false,'release_unconfirmed'],[1,true,'current_release']])(
    'distinguishes uploaded versions from confirmed releases (%i, %s)', async (isPublished, isCurrentRelease, expected) => {
      const request = vi.fn(async url => {
        const data = url.pathname.endsWith('/versions') ?
          {versions:[{version:'v1',isCurrentRelease}]} : {list:[{publicId:'example-app',isPublished}]}
        return Response.json({code:0,data})
      })
      const result = await run(['status','--config',config],env,request)
      expect(result.status).toBe(expected)
      expect(request.mock.calls.map(([url]) => url.pathname)).toEqual([
        '/api/open/v1/apps','/api/open/v1/apps/example-app/versions'
      ])
    })
  it('honors a nonzero API error code even on HTTP 2xx', async () => {
    const response = Response.json({code:409,message:'Conflict'},{status:201})
    const result = await run(['status','--config',config],env,async () => response)
    expect(result).toEqual({status:'query_failed',http:201,code:409})
  })
})

describe('anonymous site probe', () => {
  it.each([
    [404,'教程','unverified'], [302,'教程','unverified'],
    [200,'WeaveFox 登录','unverified'], [200,'教程','page_matched']
  ])('checks HTTP %i and the expected content', async (status, text, expected) => {
    const request = vi.fn(async () => new Response(text,{status,headers:{'content-type':'text/html'}}))
    const result = await run(['live','--config',config,'--expect','教程'],env,request)
    expect(result.status).toBe(expected)
    const [url, init] = request.mock.calls[0]
    expect(url).toBe('https://example-app.app.weavefox.cn/')
    expect(init.redirect).toBe('manual')
    expect(init.headers).toBeUndefined()
  })
})
