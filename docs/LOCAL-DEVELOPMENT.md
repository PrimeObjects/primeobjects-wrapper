# Local Lumirit development

From the PrimeObjects checkout on this Mac, run the following before starting a second copy of anything.

~~~sh
cd ~/PrimeObjects
node scripts/check-lumirit-local.mjs
~~~

The check reads local paths and HTTP responses. It verifies that the public homepage loads, anonymous callers get a 401 from the Members API, both API services respond, and the Wrightery Task Worker reports ready with its core tasks registered. It exits with a nonzero status on failure. It does not sign in, enqueue jobs, or print credentials.

## Start missing services

Use the existing development settings, Node.js, pnpm and Docker Desktop. Run each line in a separate terminal, in order. Wait for each API to be ready before starting the web app. The worker runs in the background.

~~~sh
cd ~/PrimeObjects/wrightery/platform && LOCALHOST_3018=lumirit.com ./run-dev.sh
cd ~/PrimeObjects/wrightery/premium && ./run-dev.sh
cd ~/PrimeObjects/wrightery/worker && ./run-dev.sh
cd ~/PrimeObjects/lumirit/web-app && ./run-dev.sh
~~~

| Service | Local check | Purpose |
| --- | --- | --- |
| Platform (temporary) | [3006](http://localhost:3006/api/version) | Public Library, platform requests and worker callbacks |
| Premium | [3102](http://127.0.0.1:3102/api/version) | Lumirit development API |
| Wrightery Task Worker | [3011](http://127.0.0.1:3011/readyz) | Processes queued work including RAG |
| Lumirit | [3018](http://localhost:3018/) | Creator web app |

Run the check again. Sign in with a development account at [Members](http://localhost:3018/members) and confirm the list loads. Open [Works](http://localhost:3018/home) and reopen a private draft. A development account and its production counterpart can belong to different workspaces.

For worker logs, run ./run-dev.sh --logs in wrightery/worker. Use ./run-dev.sh --stop there to stop it. Use --no-build only to reuse an unchanged local worker image. The container reaches Platform through host.docker.internal on port 3006. Run just one consumer instance for this development setup. Keep long tasks in the worker. A healthy worker alone does not enable paid video rendering. Check the video job configuration, API compatibility and credit budget before a provider test.

## Compiled Lumirit preview

From the Lumirit web app checkout, run `./run-prod.sh` and open [Works on port 3019](http://localhost:3019/home). The script builds the app with optimizations and serves it on localhost with the same development APIs, credentials and worker. It can run alongside the hot-reloading 3018 server. Stop with Ctrl+C and use `./run-prod.sh --no-build` to reuse that build. Rebuild after changes. The workspace health check continues to check the development server on 3018.

## Retiring Platform

The current startup sequence includes the legacy Platform while we migrate its remaining responsibilities. Build new features in the maintained services. Moving the checkout outside this workspace and shutting down the service are separate steps.

- **Move the checkout out.** Update the API development settings paths, Platform vendor links, video backup and publishing tools, startup commands and local check script. Verify the new paths with a clean restart. Keep private configuration out of Git.
- **Retire the service.** Replace the web app’s Platform requests, the APIs’ member chat origin and the worker’s callbacks. With Platform stopped, verify the public Library and article URLs, sign-in, member lists, chat, draft creation and reopening, and a queued development task. Remove the port 3006 requirement when these checks pass.

## Layout and configuration

- **lumirit/** contains web-app, mobile-app, agents, articles, books, videos, contexts, skills, gtm, research and metadata.json. Local video review files go in videos/_renders/ and stay out of Git.
- **wrightery/** contains community, premium, components, studio, web-app, worker, rag, vector-store, sandbox-llm, contexts, skills and the audio, media-transcript, knowledge-refinery and social-search capability repositories.
- Each repository keeps its own Git history and private configuration. Both API checkouts use the relative WRIGHTERY_DEV_SETTINGS path ../platform/apps/control-plane/.env.development.local. Lumirit runs against Premium. The separate Community service and Wrightery site are optional for this workflow.
- Use ~/PrimeObjects for new work. The moved entries under ~/Repos/wrightery and ~/Repos/lumirit and the old ~/Repos/web-apps/wrightery-web-app path remain compatibility links on this Mac. Keep those links while scripts still reference them. Older duplicate checkouts and Pennkin were excluded.
