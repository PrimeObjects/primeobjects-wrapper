// Read-only development worker check. Run from the multi-repository workspace.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const res = await fetch('http://127.0.0.1:3011/readyz', {redirect:'manual', signal:AbortSignal.timeout(5000)})
if (!res.ok) throw Error('Worker readiness returned HTTP '+res.status)
const {live,ready,types,worker,devLeaseActive}=await res.json()
const manifest=JSON.parse(await readFile(resolve(root,'wrightery/premium/package.json'),'utf8'))
if (!devLeaseActive || !worker?.instanceId || !types.includes('http.video.render')) {
  throw Error('Shared development requires a guarded Wrightery Task Worker with video support. Check wrightery/worker/run-dev.sh.')
}
if (!worker.apiVersion || manifest.dependencies['@wrightery/api'] !== 'file:vendor/wrightery-api-'+worker.apiVersion+'.tgz') {
  throw Error('Worker '+worker.instanceId+' runs API '+worker.apiVersion+' and differs from Premium. Rebuild with wrightery/worker/run-dev.sh.')
}
if (!live || !ready) throw Error('The development worker is unready.')
console.log('OK   Wrightery Task Worker', worker.instanceId, 'API', worker.apiVersion)
