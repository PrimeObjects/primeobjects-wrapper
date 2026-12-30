// Read-only local probes. No cookies, API keys, environment dumps or redirects.
import { realpath, access, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)))
async function check(name, work) {
  try {
    await work()
    console.log('OK   ' + name)
  } catch (error) {
    console.error('FAIL ' + name + ' — ' + (error.cause?.code || error.message))
    process.exitCode = 1
  }
}
async function probe(url, validate, status = 200) {
  const res = await fetch(url, {redirect:'manual', signal:AbortSignal.timeout(30000)})
  if (res.status !== status) throw Error('HTTP ' + res.status)
  if (!await validate(res)) throw Error('unexpected response')
}
await check('Workspace paths and shared dependencies', async () => {
  for (const path of [
    'lumirit/web-app','lumirit/agents','lumirit/videos','lumirit/mobile-app','lumirit/contexts',
    'lumirit/skills','lumirit/gtm','lumirit/research','lumirit/metadata.json','lumirit/articles','lumirit/books',
    ...['worker','platform','web-app','components','community','premium','studio','rag','vector-store',
    'sandbox-llm','skills','contexts','capability-audio','capability-media-transcript',
    'capability-knowledge-refinery','capability-social-search'].map(n=>'wrightery/'+n)
  ]) {
    const target=resolve(root,path)
    if(await realpath(target)!==target) throw Error('unexpected link at '+path)
  }
  for (const [path,dep] of [['lumirit/web-app','components'],['wrightery/platform','components'],
    ['wrightery/platform','vector-store'],['wrightery/web-app','components']]) {
    if(await realpath(resolve(root,path,'vendor',dep))!==resolve(root,'wrightery',dep)) throw Error(path+' cannot resolve '+dep)
  }
  for (const file of ['lumirit/web-app','wrightery/premium','wrightery/platform/apps/control-plane','wrightery/worker']) {
    await access(resolve(root,file,'.env.development.local'))
  }
})
const hasVersion = async res => Boolean((await res.json()).version)
await Promise.all([
  check('Platform 3006',()=>probe('http://localhost:3006/api/version',hasVersion)),
  check('Premium API 3102',()=>probe('http://127.0.0.1:3102/api/version',hasVersion)),
  check('Wrightery Task Worker 3011 and job registration',()=>probe('http://127.0.0.1:3011/readyz',async res=>{
    const {live,ready,types,worker,devLeaseActive}=await res.json()
    const manifest=JSON.parse(await readFile(resolve(root,'wrightery/premium/package.json'),'utf8'))
    if (!devLeaseActive || !worker?.instanceId || !types.includes('http.video.render')) {
      throw Error('Shared development requires a guarded Wrightery Task Worker with video support. Check wrightery/worker/run-dev.sh.')
    }
    if (!worker.apiVersion || manifest.dependencies['@wrightery/api'] !== 'file:vendor/wrightery-api-'+worker.apiVersion+'.tgz') {
      throw Error('Worker '+worker.instanceId+' runs API '+worker.apiVersion+' and differs from Premium. Rebuild with wrightery/worker/run-dev.sh.')
    }
    if (!types.includes('http.social.topic')) {
      throw Error('Find ideas requires http.social.topic. Check SOCIAL_CRAWL_API_KEY and the HTTP pack in the development worker, then reload it.')
    }
    return live && ready && ['system.echo.run','platform.agent.run','rag.document.index'].every(t=>types.includes(t))
  })),
  check('Lumirit 3018',()=>probe('http://localhost:3018/',async res=>(await res.text()).includes('Lumirit'))),
  check('Members API requires login',()=>probe('http://localhost:3018/api/members',()=>true,401))
])
