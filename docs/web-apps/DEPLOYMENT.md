# Web app deployment

Reviewed against the workspace documents and release workflows on 2026-12-28.
The hosting observations below come from the December 25–28 records. Verify the running
revision and environment before relying on a deployment. Gary decides production releases
and settings. Update this guide when a deployment is added, moved or retired.

## Where services run

| Service | Host | Release or verification |
| --- | --- | --- |
| Lumirit | Vercel project `lumirit-web-app`, canonical domain `lumirit.com` | Initial release via CLI. The repository workflow deploys updates to `production` only. Keep Azure `app-ea-lumirit-2026` available for rollback until authenticated actions have been verified. |
| Pennkin | Vercel project `pennkin-web-app` | Integrate on `main`. Pull requests receive previews. Release by merging into `production`. |
| Wrightery web app | Vercel planned | The last workspace inventory recorded no production deployment for the new web app. |
| Premium API | Azure Container Apps, East US 2 | `app-ea-premium-dev` in `rg-ea-dev` and `app-ea-premium-prod` in `rg-ea-prod`. Check `GET /api/version` in the intended environment. |
| Legacy Platform | Azure `app-ea-platform-2026` | Frozen while remaining features move to Community. The old host still serves some app requests. |
| Cosmos DB and Storage | Azure, East US 2 | Separate dev and production resources. Web apps use the API. |
| Wrightery Task Worker and LLM Sandbox | boat.dev, France | Separate dev and production services on the `worker` and `llm` sandboxes. |

See [Studio’s architecture decision](https://github.com/wrightery/wrightery-studio/blob/main/engineering/DEPLOYMENT.md)
for the hosting design and [the original deployment inventory](https://github.com/wrightery/wrightery-web-apps/blob/ca3469022c43455744b298175eda43ed7082a968/DEPLOYMENT.md)
for dated revisions, rollback images, DNS checks, resource sizes and cost estimates.
The December 25 planning figures were $20/month for the Vercel team, about $13/month for
Premium production compute and about $10/month per boat.dev sandbox. Check billing before budgeting.

## Vercel releases

Follow the app’s release guide for the target branch, required settings and checks.

- [Lumirit release guide](https://github.com/lumirit/lumirit-web-app/blob/main/docs/DEPLOY-VERCEL.md).
  The workflow has no pull request deployment. Check the app organization and creator team before
  building the directory. Keep the Library domain and canonical links intact. Check Clerk on the
  production domain, waitlist settings, email, authenticated chat and the required Premium API version.
  Member audio requires `@wrightery/api` 0.43.0 or later.
- [Pennkin release guide](https://github.com/Pennkin/pennkin-web-app/blob/main/docs/DEPLOY-VERCEL.md).
  Manual workflow runs release only from `production`. Other branches build previews.

Both workflows check out `wrightery/wrightery-components` into `vendor/components` at the revision in
`vendor/components.ref` before the frozen pnpm install. Keep that revision and `pnpm-lock.yaml` in sync.
The workflows use `COMPONENTS_DEPLOY_KEY`, `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.
Keep values in secret stores. Match `WRIGHTERY_API_ORIGIN`, Clerk, organization and team settings to the
target environment. Check upload size and function duration limits before routing large media through the app.

## API

Premium packages the shared Community API. Its [deployment guide](https://github.com/wrightery/wrightery-premium/blob/main/README.md)
covers `ops/deploy-azure.sh`, its `--print` preview, environment selection and build verification.
The recorded configuration scales dev to zero and keeps at least one production replica running.
Check HTTP and live dictation (`/api/v1/dictation/live`) after an API release. Keep settings in the
host’s secret store. Check the private registry pull credential before its recorded December 2027 renewal.

## Background work

Use the Wrightery Task Worker on the boat.dev `worker` sandbox for new background jobs. Reuse its
queue, task packs and execution lanes. RAG is one workload. Separate deployments are for jobs with
different runtime or isolation needs. The web API authorizes a request, enqueues the job and returns
its ID. Serve status with short requests.

| Sandbox | Services in the December inventory | Deployment script in the service repository |
| --- | --- | --- |
| `worker` | `wrightery-worker-dev`, `wrightery-worker-prod`, shared browser and Studio lab | `run-deploy-sandbox.sh` |
| `llm` | LLM Sandbox dev and prod, Knowledge Refinery and audio | `run-deploy.sh` |

The former Azure worker `app-ea-rag-prod` was stopped. The old registry still held rollback images.
Retirement of these resources requires a separate decision.

## Local development

| Service | Default port | Start |
| --- | --- | --- |
| Legacy Platform, where required | 3006 | Run separately in its own checkout |
| Premium API | 3102 | `./run-dev.sh` in Premium |
| Wrightery, Pennkin, Lumirit | 3010, 3014, 3018 respectively | `./run-dev.sh` in the selected web app |
| Lumirit compiled local preview | 3019 | `./run-prod.sh` in Lumirit, or `./run-prod.sh --no-build` to reuse a compiled build with the same development services |

Read `devApis` in the app’s `package.json` for its dependencies. Start those APIs separately.
The app launcher checks them and manages only its own process. Use development credentials and
verify the [app owner and organization](APP-USERS.md) for the selected environment.
