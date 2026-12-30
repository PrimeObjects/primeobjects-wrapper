# Shared web app architecture

Lumirit and Pennkin use shared application code from `@wrightery/components`. Both have an
`app-files.json` manifest. The Wrightery web app is also part of the shared design. Check its
own wiring before assuming a particular file is generated.

**Lumirit is the primary creator app.** It has its own App Organization, credentials, Creator Chat
Team and public Library. Its development and production environments have separate bindings.
Use its `docs/creator-reference/README.md`, `docs/APP-ORGANIZATION.md` and `README.md`.
A Lumirit checkout can run independently of Pennkin.

## What belongs where

| Change | Edit |
| --- | --- |
| App identity, domain, contact colors, description or help agent | App `src/app-settings.ts`, exported as `APP` |
| Brand, plans, billing catalog, team, invitations, guest copy, public routes | App-specific files in `src/lib/`, `src/data/` and the guest routes |
| Common route, wrapper, shared chat prompt or loader | Components `templates/app/` |
| Member identity, chat, billing, publishing or authoring server behavior | Components `src/app/server/`, imported per factory |
| Common frame, conversation column, proxy, layouts and pages | Components `src/app/`, including `createAppFrame`, `createConversationColumn`, `createAppProxy` and `createLibraryPage` |
| Private keys and environment-specific service addresses | Ignored environment files and deployment secret stores |

Use the [component library README](https://github.com/wrightery/wrightery-components/blob/main/README.md)
for the factory signatures and [Shared pages](SHARED-PAGES.md) for a complete route example.
Keep client factories that receive icons in client modules. Next.js reads route metadata and
the proxy configuration from the app’s files.

## Route files from one list

In an app with `app-files.json`, look up the file there before editing it. Generic files come
from the same relative path in the components repository’s `templates/app/` tree.
Code files also have a generated header.

1. Edit the template or shared module in the components checkout. Check that `vendor/components`
   resolves to the intended revision.
2. Run `pnpm app:routes --check` in each affected app. The check writes nothing and exits
   with status 1 when files would change.
3. Run `pnpm app:routes` and review the manifest and generated diff. The generator removes
   obsolete generated files unless locally edited. It skips handwritten files by default.
   `--adopt` can take over committed, unchanged handwritten copies.
4. Refresh the installed package with `pnpm install` after components changes, restart the
   app and test the affected routes. For releases, align `vendor/components.ref` and the lockfile.

The generator and its tests are `scripts/app-files.mjs` and `scripts/app-files.test.mjs` in
the components repository. Generated wrappers expect these app inputs.

| File | Exports |
| --- | --- |
| `src/app-settings.ts` | `APP` (with `description` and `helpCenter`) |
| `src/lib/brand.ts`, `src/lib/contact.ts` | `BRAND`; `CONTACT_EMAIL`, `WAITLIST_BCC` |
| `src/lib/billing.ts`, `src/lib/pricing.ts` | `BILLING`, `SUBSCRIBE_HREF` (its Stripe catalog); `PLANS` (the pricing cards) |
| `src/lib/team.ts` | `TEAM`, `CHAT_PEOPLE`, `CHAT_ROSTER`, `CHAT_STAGES`, `GUEST_TEAM`, `STAGE_TITLES`, `STARTER_TEAM`, `STARTER_TEAM_NAMES`, `AUTHORING_PEOPLE`, `WRITERS` |
| `src/lib/video-crew.json` | video crew data. Lumirit uses its directory build and uploaded portraits |
| `src/lib/opening.ts`, `src/lib/invite.ts` | `GUEST_HOST`, `GUEST_HOST_SENDER`, `GUEST_OPENING`; `INVITE_WORDING` |
| `src/lib/site-pages.ts` | `SITE_PAGES` (its guest pages, for the sitemap), `PUBLIC_HREFS`, `VISITOR_HOME_PATH` |
| `src/components/auth/AppAuthProvider.tsx` | `AppAuthProvider` (its sign-in colours) |
| `src/data/{PRIVACY,TERMS,TRUST-SAFETY,SIGN-IN,SIGN-UP}.json`, `src/app/globals.css`, `agents/source-miner.json` | its words, its colours, its Source Miner |

Lumirit runs `pnpm directory` to build public roster data from its own API and
`scripts/creator-routes.json`. Its development, build and typecheck hooks run this step.
Manage profiles in Lumirit’s App Organization. Private backups belong in `lumirit-agents`.

## Three layers of shared records

The shared design distinguishes three owners. This describes the intended sharing model.
Verify actual API support and each app’s settings before using a record across organizations.

| Layer | Owner and access |
| --- | --- |
| Platform | Wrightery’s App Organization owns records intended for read-only reuse across apps. |
| App | Each App Organization owns its own records. Members can use the subset shared with them. |
| Member | Members own their work and control changes to it. |

Shared code does not grant access to another app’s data. Check [App users](APP-USERS.md) before
a sync. Lumirit limits shared teams and roles using `WRIGHTERY_SHARED_TEAM_IDS` and
`WRIGHTERY_SHARED_ROLE_IDS`. Its investment teams and private casts are separate from the creator teams.

## Guest AI and member billing

**Design reference for all apps, 2026-12-26.** Guest AI is off by default. Lumirit requires sign-in
before the team answers. The rules below describe the opt-in experience to implement and verify before opening
a paid guest endpoint. Each app supplies its approved guest team, sign-up or waitlist destination and
spending limits. Keep the chat controls and request handling in shared components and enforce billing in the API.

| Decision | Guest preview, when enabled | Signed-in member |
| --- | --- | --- |
| Who pays | The current app's configured App User (`actingUserId`) | The member who made the request, even for a shared or delegated agent |
| Questions | Answer questions 1–4. On question 5, show the app's sign-up or waitlist prompt before calling any model | Apply normal account limits |
| Quick talk | Show it on and lock the switch. Limit the reply to two short sentences. Disable **Tell me more** | The member controls reply length |
| Responders | One responder from the approved guest team, selected by the server | Normal team selection |
| Resources | Only public guest content. No private sources, uploads, paid tools, web searches or sandbox subscriptions | Apply the member's permissions and routing settings |
| Caching | Reuse eligible public answers within the same app. Count a cached answer toward the four-question preview | Keep private results scoped to the member |

Count submitted questions, including follow-ups. Opening choices that do not ask the team a question
do not count. On the fifth submission, keep the question available and offer the next step. Do not
start a model call for selection, a reply or a digest. Joining a waitlist does not grant member access.

### Payment and routing

- Resolve the app and environment on the server. Use the configured App User for the allowance check,
  usage record and charge. Never infer the payer from the organization key creator, agent owner or request body.
- Only a confirmed signed-out visitor can enter the guest path. A failed member lookup, rejected key or
  insufficient member balance must never move a signed-in request onto the app's account.
- On Default Router, an eligible matching OpenAI or Anthropic key belongs to the payer. Guest use of an
  App User provider key requires explicit app configuration. Otherwise use App User credits through OpenRouter.
  A provider failure may fall back once before output or tool use, with the same payer and budget.
- Give each App Organization a separate guest allowance with hard per-request, daily and monthly caps.
  A large App User balance must never increase those caps. Reserve the maximum cost atomically before
  work starts, including any selection, tools, retries or follow-up processing. Settle actual usage and
  release the unused reservation. Count direct provider costs against the guest allowance even when the
  Platform credit charge is zero. Avoid charging the provider cost twice.

### Checks before enabling guest AI

- [ ] Verify the human challenge on the server. Use a short-lived server-issued guest session, one-time
  request authorization, per-IP rate limits and one in-flight request per guest. Enforce the question count
  on the server across tabs and retries. Browser history and the disabled switch are presentation only.
- [ ] Test direct API submissions that request full replies, extra agents, a different payer, private data
  or tools. Enforce the guest policy before any paid operation, independent of the UI.
- [ ] Verify four answers followed by the sign-up or waitlist prompt on the fifth attempt. Check that
  duplicate and simultaneous submissions cannot spend twice or exceed the remaining allowance.
- [ ] Test both direct provider billing and OpenRouter fallback. If a cap is exhausted or the payer,
  authorization or budget cannot be verified, stop guest generation. Confirm signed-in chat still works.
- [ ] Set and test an app-level off switch and an emergency switch across apps. Keep guest usage visible
  separately from the App User's other activity. Choose budget and IP limits for each app before launch.

## Help and docs

Keep a module’s manual with its code, for example `packages/authoring/docs/` in components.
Use `{{appName}}` for the product name. Each app combines the shared chapters and its own
pages through `assembleManual` and serves them at `/api/help` using `createHelpRoute`.
The account menu and contextual `HelpButton` open the shared `HelpDialog`. The app’s
`APP.helpCenter` identifies the help agent. Keep engineering docs with the implementation.

## Migration history

The [December implementation record](https://github.com/wrightery/wrightery-web-apps/blob/ca3469022c43455744b298175eda43ed7082a968/SHARED-APP.md)
explains the step numbers in older comments. Steps 2 and 3 introduced shared server and frame
factories, step 5 generated generic files, and step 8 brought Lumirit onto the templates.
Use the current app docs for organization settings and [deployment](DEPLOYMENT.md) for releases.
