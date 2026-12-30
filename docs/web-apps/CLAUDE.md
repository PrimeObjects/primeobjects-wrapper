# Web app rules

These rules cover Lumirit, Pennkin and Wrightery web app work. Each app has its own Git repository and adds
its own instructions. If the two sets of instructions disagree, stop and ask Gary.

The apps share their components and feature modules. Each supplies its brand, settings, content and any
app-specific features. See [Shared app](SHARED-APP.md), [Shared design](SHARED-DESIGN.md) and
[Shared pages](SHARED-PAGES.md).

## Mandatory conversation streaming

**Every generated response displayed in a conversation thread must stream end to end.** This covers every
conversation URL, API route, proxy, button, command, follow-up, retry and fallback, in team and individual chats.
Forward and render readable content as it arrives. A spinner, progress updates alone or animating an already
completed answer do not qualify. Verify that the first text is visible while the final chunk is still withheld.

**Any exception requires Gary’s explicit prior approval.** Explain the affected path, why streaming is
impractical and what the user would see. Wait for approval before implementing or retaining the exception.
Provider limitations, caching and structured output never grant an automatic exception.

## 1. Shared components

The shared UI lives in [wrightery-components](https://github.com/wrightery/wrightery-components)
(`@wrightery/components`). Locally, `vendor/components` links to the checkout. Use `WRIGHTERY_COMPONENTS_DIR`
if the launcher needs its location. The app installs `file:./vendor/components`.

- **When the components repo changes, run `pnpm install` in the app** (it installs a copy of `file:` packages, and a new
  file is not in the copy until it does). Then restart the dev server.
- **Never invent UI: review the shared components first** (hard rule, Gary, 2026-12-18). Before you use or build any
  UI, review what the library already has, and use it:
  - `INVENTORY.md` in the components repo lists everything and its status;
  - `packages/ui` is the reviewed, Tailwind-based set (Page, PageHeader, Card, List, ExpandableItem, Table, Tabs, Dialog,
    forms, Select, Toolbar, Badge, EmptyState, TextAction, Columns, AppShell, ...);
  - the feature modules are under `packages/` (`authoring`, `dashboard`, `form-cards`, ...) and the older shared code
    under `src/` (`platform`, `chat`, `billing`, `brand`, `user-profile`, ...);
  - `pnpm gallery` there (http://localhost:3040) shows each component live.

  Search by behavior and name. Inspect source, exports and real usages, including the controls inside composite
  components. For API keys, check `SecretField` and `OrganizationApiKeyField` and their reveal and copy options.
  Reuse the closest shared component or extend it in the library. Putting a duplicate in the shared repo or
  wrapping a generic input does not satisfy this rule.
- **Approval before exceptions** (Gary, 2026-12-21). Only propose a non-shared component or bypass an existing
  shared control for a compelling reason. Before writing it, tell Gary which components you checked, why reuse
  and extension cannot meet the need, and what you propose. **Ask for and wait for Gary’s explicit approval.**
  This includes inline implementations and one-off wrappers.
- **Never build a base component in an app** (Button, Input, Select, Card, List, Table, Dialog, Tabs, Badge, EmptyState,
  form layouts, page header, nav...). If the library lacks one, the answer is to add it to the library, not to the app.
- **Then ask: could another app use it?** If it could (or you are not sure), **stop and ask Gary** "can this be
  shared?". On a yes it is built in the components repo (a part goes in `packages/ui`; a feature in its own feature
  module there) and the app only imports it. Even a truly app-specific component requires the approval above
  and must use shared parts with no look of its own.
- **Shared features, not only shared parts** (Gary, 2026-12-11): also the basic functions every app needs belong in the
  library as feature modules: agents management, chat, account, team, billing, publish, sources... even when an app shows
  them to admins only. What differs per app is injected (API client, labels, routes), never forked. Adding a feature to
  an app is one nav entry and a one-line route file that re-exports the module's page.
- **Fix or add shared UI in the components repo, not in the app**, so every app gets it.
- **Code repeated across the apps: tell Gary** (Gary, 2026-12-14). When you notice the same or nearly the same code in
  more than one of `wrightery-web-app`, `lumirit-web-app` and `pennkin-web-app`, whether UI (a component, a hook, styles)
  or backend (an API route, a server helper, a platform call), tell Gary: which files, in which apps. It should become one
  shared component or module in the components repo that each app imports. Point it out even when it is not part of the
  task at hand; Gary decides when it moves.
- **Share whole pages and app wiring.** Keep the route thin and put the shared body in the library.
  Use the [page guide](SHARED-PAGES.md) and [generated files](SHARED-APP.md#route-files-from-one-list).
  Keep the app’s settings in `src/app-settings.ts`. See [record ownership](SHARED-APP.md#three-layers-of-shared-records)
  before assuming that a shared feature uses the same records in different apps.
- **Mockups never touch the components repo** (hard rule, Gary, 2026-11-16): mockup UI (`src/app/(mockup)`,
  `src/components/mockup/...`) uses the shared components as they are; anything more is built in the mockup's own files.
- Components the library holds follow its own rules (props naming, `data` prop, reviewed against a checklist): see
  `INVENTORY.md` ("Review checklist", "Props naming convention", "Composite design rules").

## One API for stored credentials (Gary, 2026-12-21)

Use `SecretField` from `@wrightery/components/ui` and `readSecret`, `saveSecret`, `deleteSecret`, `revealSecret`
from `@wrightery/components/secrets`. The eye and copy button use the same explicit reveal operation.
The app route is `/api/me/secrets/[kind]` and the Platform member route is `/api/v1/me/secrets/[kind]`.
**Do not create another key API, route, profile query parameter, password input or reveal handler for a provider.**
Check ownership and permissions before decryption. Use the existing encrypted store and shared client types.
Normal reads and saves return safe metadata only. Keep plaintext out of logs, caches and browser storage.
Record editors keep their atomic saves and use the shared reveal operation.

The legacy implementation is documented in Platform `docs/SECRETS.md` and `apps/control-plane/lib/server/handlers/secrets.ts`.
The old Platform is frozen. Follow section 4 for a change that requires API work.

## 2. One design

- **Shared buttons and record forms** (Gary, 2026-12-28). Read [Shared UI decisions](SHARED-DESIGN.md#record-forms)
  before changing list creation or form actions. Use `HeaderButton` for toolbar actions such as Context, Publish
  and Delete. In form bodies use the shared `Button` from `@wrightery/components/ui` at the `sm` size of Record
  and Upload audio. **Hard rule.** Every labelled form action needs a visible outline or solid fill before
  hover or focus. Never use `ghost` or plain text. Remove and delete actions use `secondary` with `tone="danger"`.
  Keep sizing and appearance in the components repo so fixes apply across apps.

- **Review UI consistency in context.** Compare related controls side by side and check typography, alignment,
  padding, icon size and stroke weight, corner radius, and theme colors. The Snapshot menu uses the Work type
  selector's typography and the shared header icon size. Check the rendered icons next to their labels. Editor
  and Form use the same return-to-list controls, and the drawer's opening and closing rails share
  their styling, with arrows that follow the direction of movement. Verify the details in both docked and narrow
  layouts when the change affects both.

- **A page is `Page` + `PageHeader` + Cards.** No page-level CSS module for look; a page's own file holds layout only.
- **Colours, sizes, corners and shadows only through the theme names** (`bg-panel`, `text-muted`, `rounded-control`,
  `h-control`, ...: each is a `--wrightery-*` token). No hex, no Tailwind palette colours, no `text-[13px]`. Light and dark
  are the tokens changing, never a `dark:` class. `pnpm ui:check` (in the components repo) fails on a raw value. A new look
  is a new named value in `packages/ui/src/ui.css`.
- **Font sizes in rem, never px, so the text follows the screen** (Gary, 2026-12-18). On a desktop the shared stylesheet
  (`src/styles.css` in the components repo) scales the root size with the window's width: 14px in a window 1280px wide or
  narrower, 16px from 1920px up. Touch screens stay at 16px, because iPhone Safari zooms on a field under 16px. Only rem
  follows: `font-size: 13px`, an inline `fontSize: 12` or `text-[13px]` stays put, so it is a bug in the components repo
  and in every app (write `0.8125rem`). `pnpm ui:check` fails on one in the components repo. The guest landing pages and
  emails are the exceptions.
- **Responsive: the outer frame follows the page, everything inside follows its parent** (Gary, 2026-12-12).
  - **In one line: answers to the PAGE's size -> `md:`, `lg:` (and `@media`); answers to its PARENT's size -> `@md:`, `@xl:`,
    `@3xl:` (with `@container` on the parent).** The container sizes run `@xs`, `@sm`, `@md`, `@lg`, `@xl`, `@2xl`, `@3xl`,
    `@4xl`, `@5xl`...; `@3xl` is 48rem of the parent.
  - The few big outer containers that really depend on how large the page is (the app frame, the screen's columns, the
    page wrapper) may use the viewport breakpoints (`md:`, `lg:`, `@media`), because the page's size is exactly what they
    answer to.
  - **Every local or small container inside them must answer to the size of its own parent, never to the page**: a card,
    a list, a panel, a form, a pair of columns inside a page. It cannot know where it will be placed (beside a nav column,
    in a drawer, full width), so a page-size breakpoint on it is wrong. Use Tailwind container queries: `@container` on the
    parent and `@xl:`, `@3xl:`, `@4xl:`... on the parts, so the same part lays itself out right wherever it sits.
  - If you are unsure which kind a container is: it is local, so use the container query.
  - The shared pieces for the usual case are in `packages/ui`: `Columns` (two thirds main and one third side from `@3xl`,
    48rem of the container, else one column), `WhenWide` and `WhenNarrow` (a part shown only in a wide or only in a narrow
    container), for example Current results and Saved results as two columns when there is room and as tabs when there is
    not. Need another responsive layout? Add it to the library.
- **Sign-in and sign-up are pages, never a drawer** (Gary, 2026-12-23). Not a drawer, not the Chat Column, in every
  app: the page is the shared `AuthPage` (`@wrightery/components/platform/guest-parts`) with the shared `AuthForm`
  (`.../platform/auth`) as its `form`. When the Page Column has room for both, the form (as wide as Clerk's card) is on
  the left with a line on its right, and the welcome is on the right; when it hasn't, the form stands alone in the
  middle of the page and the welcome is left out.
- **Lists, rows and empty states say the same thing everywhere.** Lists are rows between hairlines in a flush Card, with
  `RowActions` (Edit, Delete; the rest in a menu). An empty state is an icon, one heading, one sentence and **one**
  action. Status is a Badge, its colour through `tone` only. Colour is restrained: neutrals and the brand; green, amber
  and red only for state.
- **A list loads at its bottom, page by page from the database** (Gary, 2026-12-15). Every list is the shared `List` /
  `ColumnList` / `Table` (`packages/ui`), and loading the rest is part of it: when the end of the list scrolls near view,
  the next page loads by itself, with placeholder rows in the list's shape while it does and Try again if it fails
  (`packages/ui/src/list/ListEnd.tsx`). Never `Show all N`, `Show less` or a `Show more` button; `View all →` is only a
  link to a page of its own. **The pages must come from the database**: the platform list API takes a page size and a
  cursor (`?limit=&after=` → `{ …, next }`), reads that page in the database, and the next request goes on from the
  cursor (page 1, then page 2). Never read every record and cut pages out of it in the app or the platform; a list API
  that can't page yet gets cursor paging on the platform first (see `GET /api/v1/works`). Make the first page long (50 rows).
- **One home for each fact and each control on screen** (Gary): never the same thing in two places; records reference
  each other by id and never copy fields.
- **Costs keep three decimals** (Gary): `$0.308` matches 308 credits; never round a cost to two decimals (a balance may be
  rounded: 1.04M credits is about $1,040).
- **Names, so we always mean the same thing.** *Member UI* is everything a person sees after sign-in (the `(user)` area),
  *Guest UI* everything before it (the `(guest)` area). The screen's columns are the **Nav Column** (left), **Chat Column**
  (centre, 512 to 640px) and **Page Column** (the rest). See [Shared design](SHARED-DESIGN.md) and update Lumirit’s `docs/LAYOUT.md` when a column changes.
- **Brand assets** are the same in every app: `public/brand/` named by role (`mark.svg`, `mark-512.png`,
  `mark-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`, `social-1024.png`), written in one file only
  (`src/lib/brand.ts`, a `BRAND` of data) and used through `@wrightery/components/brand`
  (`brandMetadata`, `brandManifestIcons`, `brandPublisherLogo`, `brandRedirects`). No `app/icon.*` or `favicon.ico` files.

## 3. Names: camelCase, in JSON and in code (hard rule)

Everything we name is **camelCase**, without exception inside our own code:

- **JSON**: every key of every JSON we control: API request bodies and answers, config and seed files (`context.json`,
  `metadata.json`), data files, fixtures, props serialized to JSON, JSON we ask a model to
  write. `perPlatform`, `publishedAt`, `organizationId`, never `per_platform`, `PublishedAt` or `PUBLISHED_AT`.
- **Variables and code**: variables, constants, function and method names, object keys, parameters, props, hooks, record
  fields (`createdAt`, `partitionKey`). Components, classes and types are PascalCase, as the language has it.
- **Values that name something in our own JSON are camelCase too**: a preset (`investingToday`), a kind, a status, an enum
  word, so that no key or value in our data needs a second spelling.
- The only exceptions: **environment variable names** (`PLATFORM_BASE_URL`, the operating system's convention), and a
  shape **an external party defines**: a provider's own wire format and parameters (SocialCrawl's `relevant_to`,
  `published_at` on its rows) keep their casing, and are renamed to camelCase the moment they enter our code or leave it
  in our JSON.
- Check it in review: a `snake_case` key or variable in our code is a bug unless it is one of the two exceptions above.

## 4. How an app talks to the platform and stores things

- **The Platform is being retired: an app calls Community or Premium** (Gary, 2026-12-25). Every app is either open
  source and calls the Community API, or premium and calls the Premium API, through `WRIGHTERY_API_ORIGIN`
  (`API_ORIGIN` in `src/lib/server/member.ts`). Premium installs Community's code, so it has everything Community has.
  Lumirit, Pennkin and Wrightery Web App are all premium: they call the Premium API.
  Nothing new calls the old Platform. For a feature that still lives there, first move it to Community,
  then change it there and switch the app to `API_ORIGIN`. See Wrightery Studio’s `_migration/` plans.
- **API only, never the database** (Gary, 2026-11-13). Use the current environment’s App Organization and Clerk
  instance. See [Deployment](DEPLOYMENT.md) for local API ports. Keep production credentials and data out of local development.
- **Background work.** The Platform API authorizes and enqueues long jobs, returns the job ID promptly and serves
  status through short requests. Run consumers, schedules and processing on the [Wrightery Task Worker](DEPLOYMENT.md#background-work).
- **The apps share one design and one source for a feature** (Gary, 2026-11-18; Lumirit's `docs/ALIGN-WITH-PENNKIN.md`):
  where one app gets a feature from the platform through `@wrightery/components`, every app does. An app keeping its own
  database code for the same feature is a gap to close. Keep app-specific content in its app.
- **Who pays for AI** (Gary, 2026-12-26). A signed-in member pays for their models, searches and paid tools,
  including calls to agents shared by an App Organization. A failed member lookup, key refusal or insufficient
  balance must never switch the payer to the app.
  Follow [Guest AI and member billing](SHARED-APP.md#guest-ai-and-member-billing) for every new app.
  Guest AI is off by default. When enabled, charge the configured App User (`actingUserId`)
  in that app's organization for the current environment. Never infer the payer from the organization key's
  creator, the agent owner or a browser-supplied ID. Require sign-in for features without guest access.
  Keep paid results per member. Only public data read for everyone may be shared. See `~/.claude/app-ids.md`.
- **Accounts, plans and credits, chats, profile, friends and invitations are shared modules** wired by a small file per
  app (`src/lib/server/...`), never re-implemented: `@wrightery/components/platform/members` (accounts),
  `@wrightery/components/billing` (plans, credits, Stripe), `@wrightery/components/chat` and `.../chat/server` (chats,
  friends, invitations), `.../user-profile/server` (profile). Keep the apps alike where they overlap (the `/api/me` shape, the Plan and Credits rows).
- **No browser storage without Gary's yes** (hard rule): never decide on your own to keep data in localStorage,
  sessionStorage, IndexedDB, or a cookie used as a data store. Tell Gary what and why, and wait. The default is a platform
  record with the standard fields (entityName singular PascalCase, partitionKey = organizationId, createdAt / updatedAt /
  createdBy by the platform), and a large payload as a JSON file in private storage under `{organizationId}/...`. When you
  find an existing browser-storage use, point it out instead of extending it.
- **App users** (Gary, 2026-12-26). Before using a user or organization ID, read `~/.claude/app-ids.md`.
  Verify the app, owner and environment as described in [App users](APP-USERS.md). Always identify accounts by ID.
- **Members: Users, Agents and Humans are one list** (Gary, 2026-12-19, as on the platform): all three are
  `entityName: "Member"`, told apart by `entityType` (`User` signs in; `Human` doesn't, and takes part in a workflow by
  an emailed link, e.g. to approve; `Agent` is AI). Every app has ONE nav row, Members (`/members`, the shared
  `@wrightery/components/members`), never separate Agents / Users / Humans rows; each kind keeps its own page and form
  (`/users/{id}`, `/agents/{id}`, `/humans/{id}`), and `/agents` or `/users` open the list on that kind. Whatever an app
  shows of people or agents reads these records; it never keeps its own list of them.
- **Every write is made by a user** (Gary, 2026-12-26). Record the creator, owner and acting user on creation.
  Record the acting user on each change, following the API module’s audit fields (`updatedBy` or `modifiedBy`).
  A member key acts as the member. An App Organization key acts as its owner (`ownedBy`).
  Verify the [App User](APP-USERS.md) before running a script that writes app-owned records.
- **Only a record's owner changes it** (Gary, 2026-12-26): the user who made a record (`ownedBy`) is the only one who
  updates or deletes it, through the API or any UI. Sharing a record, or an app using it, gives no one else that right,
  and neither does being the organization's owner or an Admin (they still read what they read, invite and deactivate
  members, and make their own roles common). Using a record you may read (running, cloning, giving a role to your
  agents) is not changing it. The API says which on every record it returns (`editable` `1` / `-1`, `@wrightery/api`
  0.25.0), and the shared UI reads it (`isReadOnly` / `ownedByOthers`, `@wrightery/components/platform`): someone else's
  record opens read-only, with no Delete or Save. The organization's settings are its owner's.
- **Status** uses one `status` field. Keep string values such as `draft` and `published` where the app
  contract uses them. Follow the API’s [data conventions](https://github.com/wrightery/wrightery-studio/blob/main/engineering/DATA-CONVENTIONS.md)
  for numeric member and organization status. Keep `archivedAt` separate from status.
- **Prompts live in `prompts/`**, one Markdown file each; the code reads the file. Edit the file, never a copy in code.
- **Agent profiles.** Follow the app’s profile workflow. Pennkin keeps `instruction.md` with each profile.
  Lumirit manages creators through its App Organization and stores private backups in `lumirit-agents`.
  Editing a backup does not change the live profile. Keep secrets out of backups.
- **Help and messages live in `messages/`, next to `prompts/`** (Gary, 2026-12-16): every sentence we show a person
  other than a label. **Help** explains (what an outlier is, why to use a feature, how a cost is counted, a card's lead
  or rule line); **messages** react (errors and refusals such as "That isn’t one of your saved ideas.", notices,
  confirmations, empty states, progress lines). One JSON file per feature, camelCase keys, values in `{{blanks}}` as in
  prompts; the code reads the file and never keeps its own copy of a sentence, including the API routes' error
  messages. Shared modules keep theirs in the components repo (`packages/authoring/messages/`, the model:
  `ideas.json`, its README and `src/lib/messages.ts`); an app's own go in `<app>/messages/`. Button and field labels stay
  in code. Change a sentence in its file, never in code.
- **Keep English and Simplified Chinese Markdown in sync.** When you change an English `.md` file that has a
  `zh-CN` version, update the corresponding Chinese content in the same change.
- Production deployments and settings require Gary’s decision. See [Deployment](DEPLOYMENT.md).

## 5. The repos are independent

- Each app, and every other repo, can be checked out anywhere. **Do not write a path to where another repo happens to
  be** (no `/Users/...`, no `~/Repos/<other>/...`, no `../<other-repo>` in code, scripts, config or docs unless there is a
  reason): name the repo (its GitHub name), or take the location from an environment variable or an argument. Where a
  default location is really needed (a dev script finding shared components), it is only a default and an environment variable
  overrides it. Secrets are never in a repo; a seed names the environment variable that holds one.
- The PrimeObjects wrapper holds shared documentation. App and library checkouts remain independent repositories.
- Each `./run-dev.sh` locates the components checkout and delegates to its `scripts/run-web-app-dev.sh`.
  Keep setup, port confirmation and launch logic shared. The application selects its install policy and owns
  its port in `package.json` (Wrightery 3010, Pennkin 3014, Lumirit 3018). **Web apps manage only themselves.**
  Never start, stop or wait for Platform from a web app. Run Platform separately when needed (Gary, 2026-12-21).
  The app lists the API servers it calls (Platform, the Premium API) under `devApis` in `package.json`; the shared
  launcher checks that each one answers before anything else and stops with which one is down and how to start it
  (Gary, 2026-12-25). It still never starts them.

## 6. Docs move with the code (Gary, 2026-12-19)

Update [Deployment](DEPLOYMENT.md) when a service moves, appears or is retired. Update all affected app,
API and component docs, inventories, code comments and guides in the same change. Search for outdated names,
routes, menu items and claims about missing functionality. Fold completed plans into the relevant docs and
remove obsolete handoffs.

## 7. How this file grows (Gary, 2026-12-12)

The cross-application rules are collected here a little at a time. While you work in any app, if you notice something that
should hold in **every** app (a design pattern, a layout or responsive rule, a naming rule, a way a shared feature is
used, a pitfall that cost time): **ask Gary** what it is and why it should be global. Only on his yes, add it here in the
right section, with the date and "Gary". If the answer is no or "only this app", it stays in that app's own file. Never
add a cross-app rule here without his yes.
