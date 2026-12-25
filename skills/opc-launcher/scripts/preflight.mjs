import { readFile, stat } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

const usage = 'node preflight.mjs <check|products|status|live> [--config launch.config.json] [products: --name "商品全名"] [live: --expect "页面独有文本"]'
const base = 'https://www.weavefox.cn/api/open/v1'
const consoleUrl = 'https://www.weavefox.cn/vibe-pay/mine'

function setupUrl(value) {
  if (!URL.canParse(value)) return consoleUrl
  const url = new URL(value)
  return url.origin === 'https://www.weavefox.cn' && !url.username && !url.password ? url.href : consoleUrl
}

async function readBinding(file) {
  let raw
  try {
    raw = await readFile(file ?? 'launch.config.json', 'utf8')
  } catch (err) {
    if (!file && err.code === 'ENOENT') return { binding: 'missing' }
    throw new Error('无法读取指定的项目绑定。')
  }
  let binding
  try { binding = JSON.parse(raw) } catch { throw new Error('项目绑定不是有效 JSON。') }
  if (!Array.isArray(binding?.hostings) || !Array.isArray(binding?.backends)) {
    throw new Error('项目绑定缺少 hostings 或 backends 数组。')
  }
  const pages = binding.hostings.filter(h => h?.provider === 'weavefox-pages')
  const publicId = pages[0]?.config?.publicId
  if (pages.length > 1) throw new Error('存在多个 Pages 绑定，请先确认目标应用。')
  if (pages.length && (typeof publicId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(publicId))) {
    throw new Error('Pages 应用标识无效。')
  }
  return { binding: 'present', publicId }
}

async function managementKey(env) {
  const direct = env.WEAVEFOX_MANAGEMENT_KEY?.trim()
  if (direct) return direct
  const file = env.WEAVEFOX_MANAGEMENT_KEY_FILE
  if (!file) return ''
  const info = await stat(file).catch(() => null)
  if (!info?.isFile() || (process.platform !== 'win32' && (info.mode & 0o077))) {
    throw new Error('管理密钥文件必须存在且仅允许当前用户访问。')
  }
  return (await readFile(file, 'utf8')).trim()
}

async function get(path, key, request) {
  if (!key) return { status:'authorization_required', url:'https://www.weavefox.cn/vault/open/api-keys' }
  const response = await request(new URL(base + path), {
    headers:{ Authorization:'Bearer ' + key }, redirect:'error', signal:AbortSignal.timeout(30000)
  })
  const result = await response.json().catch(() => null)
  const code = result?.code ?? 0
  if (!response.ok || code !== 0) {
    const denied = [401,403].includes(response.status) || [401,403].includes(code)
    return {status:denied ? 'access_denied' : 'query_failed', http:response.status, code}
  }
  return {data:result?.data ?? result}
}

async function release(publicId, key, request) {
  if (!publicId) return {status:'hosting_not_bound'}
  const apps = await get('/apps?publicId=' + publicId, key, request)
  if (apps.status) return apps
  if (!Array.isArray(apps.data?.list)) return {status:'invalid_response'}
  const app = apps.data.list.find(a => a.publicId === publicId)
  if (!app) return {status:'app_not_found'}
  const result = await get('/apps/' + publicId + '/versions', key, request)
  if (result.status) return result
  if (!Array.isArray(result.data?.versions)) return {status:'invalid_response'}
  const versions = result.data.versions
  const current = versions.find(v => v.isCurrentRelease === true || v.isCurrentRelease === 1)
  return {
    status:app.isPublished === 1 && current?.version ? 'current_release' : 'release_unconfirmed',
    publicId, isPublished:app.isPublished, current:current?.version ?? null,
    versions:versions.map(v => v.version), hasMore:result.data.hasMore
  }
}

async function inventory(publicId, name, key, request) {
  const result = await get('/cloud/vibe-pay/products' + (publicId ? '?publicId=' + publicId : ''), key, request)
  if (result.status) return result
  const products = result.data?.products
  if (!Array.isArray(products) ||
      products.some(p => !p?.productName || !p.outProductId || !p.capabilityStatus)) {
    return { status:'invalid_response' }
  }
  const matches = products.filter(p => !name || p.productName === name).map(p => {
    const { productName, outProductId, billingMode, capabilityStatus, reasonMessage } = p
    const tiers = (p.chargingOptions ?? []).map(({skuId,displayName,price,currency,billingMode}) =>
      ({skuId,displayName,price,currency,billingMode}))
    return { productName, outProductId, billingMode, capabilityStatus, reasonMessage, tiers }
  })
  if (!matches.length) return { status:'no_match', url:consoleUrl }
  if (!name) return { status:'inventory', products:matches }
  if (matches.length > 1) return { status:'ambiguous', products:matches }
  const p = matches[0]
  const validTier = p.tiers.some(t => t.skuId && t.billingMode === 'ONE_TIME' &&
    t.currency === 'CNY' && /^\d+(\.\d{1,2})?$/.test(t.price) && Number(t.price) > 0)
  const status = p.capabilityStatus !== 'ENABLED' ? 'setup_required' :
    p.billingMode === 'ONE_TIME' && validTier ? 'one_time_candidate' : 'review_tiers'
  if (status === 'one_time_candidate') return { status, products:matches }
  const source = products.find(item => item.outProductId === p.outProductId)
  return { status, products:matches, url:setupUrl(source.configurationUrl) }
}

export async function run(args, env = process.env, request = fetch) {
  const {values, positionals} = parseArgs({args, allowPositionals:true, options:{
    config:{type:'string'}, name:{type:'string'}, expect:{type:'string'}, help:{type:'boolean'}
  }})
  if (values.help) return {usage}
  const [command] = positionals
  if (positionals.length !== 1 || !['check','products','status','live'].includes(command) ||
      (values.name !== undefined && (command !== 'products' || !values.name.trim())) ||
      (values.expect !== undefined && command !== 'live')) throw new Error(usage)
  const binding = await readBinding(values.config)
  const {publicId} = binding
  if (command === 'check') return {
    ...binding, managementConfigured:!!(env.WEAVEFOX_MANAGEMENT_KEY?.trim() || env.WEAVEFOX_MANAGEMENT_KEY_FILE),
    serviceConfigured:!!(env.WEAVEFOX_API_KEY?.trim() || env.WEAVEFOX_API_KEY_FILE)
  }
  if (command === 'products') {
    return { scope:publicId ?? 'workspace', ...await inventory(publicId, values.name, await managementKey(env), request) }
  }
  if (command === 'status') return release(publicId, await managementKey(env), request)
  if (!publicId || !values.expect?.trim()) throw new Error('检查公网访问需要 Pages 绑定和 --expect 页面独有文本。')
  const url = 'https://' + publicId + '.app.weavefox.cn/'
  const response = await request(url, { redirect:'manual', signal:AbortSignal.timeout(30000) })
  const matched = response.status === 200 && response.headers.get('content-type')?.includes('text/html') &&
    (await response.text()).includes(values.expect)
  return { url, http:response.status, status:matched ? 'page_matched' : 'unverified' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await run(process.argv.slice(2))
    console.log(JSON.stringify(result, null, 2))
    if (result.status && !['page_matched','inventory','one_time_candidate','current_release'].includes(result.status)) process.exitCode = 1
  } catch (error) {
    const reason = error.name === 'Error' && !error.code ? error.message :
      error.cause?.code || error.code || error.name
    console.error(JSON.stringify({status:'check_failed', reason}))
    process.exitCode = 2
  }
}
