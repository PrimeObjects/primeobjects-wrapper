# PrimeObjects

Each product and shared library has its own Git repository. This wrapper holds the documentation that spans those repositories.

## Workspace scope

Keep this workspace focused on products, services, tools and content we intend to ship and maintain. Keep superseded checkouts, migration sources and archives outside `~/PrimeObjects`. A local dependency alone does not justify moving a legacy repository here.

The existing `wrightery/platform` checkout is a temporary exception. [Track its remaining dependencies and removal](docs/LOCAL-DEVELOPMENT.md#retiring-platform).

[Start and check Lumirit locally](docs/LOCAL-DEVELOPMENT.md)

[Video production, previews and cost checks · 视频制作路线与验收](lumirit/web-app/docs/creator-reference/VIDEO-WORKFLOWS.zh-CN.md)

## Web apps

| To find | Read |
| --- | --- |
| Instructions for coding agents | [Start here](docs/web-apps/AGENTS.md) · [Web app rules](docs/web-apps/CLAUDE.md) |
| App settings, generated files and billing | [Shared app](docs/web-apps/SHARED-APP.md) |
| Navigation, columns and responsive layout | [Shared design](docs/web-apps/SHARED-DESIGN.md) |
| How to add a page, with the Library as an example | [Shared pages](docs/web-apps/SHARED-PAGES.md) |
| Hosting, releases and local ports | [Deployment](docs/web-apps/DEPLOYMENT.md) |
| App ownership and environment checks | [App users](docs/web-apps/APP-USERS.md) |

In this workspace, Lumirit’s web app is in `lumirit/web-app`. The shared library is in `wrightery/components`,
the API repositories are in `wrightery/community` and `wrightery/premium`, and the architecture decisions are in
`wrightery/studio`. The web app rules apply to web app work. Other projects keep their own instructions.

These guides were reviewed on 2026-12-28 against the local checkouts. The
[original web-apps revision](https://github.com/wrightery/wrightery-web-apps/tree/ca3469022c43455744b298175eda43ed7082a968)
preserves the earlier migration plans and dated operational records.
