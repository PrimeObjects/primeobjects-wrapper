# Shared design

[Web app rules](CLAUDE.md#2-one-design) · [Shared pages](SHARED-PAGES.md)

## Record forms

Read [Shared UI decisions](../../wrightery/components/UI.md) in the components checkout
(`vendor/components/UI.md` from an app). **New** on a list creates the record through the API before
opening its editor. **Create** inside a form can collect fields in a dialog and create on confirmation.
The guide also covers button sizes, audio controls and editing shared agents.

Use the shared [list navigation](../../wrightery/components/UI.md#returning-to-a-list) for record links.
Back shows the original list with its search, layout and scroll position intact. Reopening the same record
shows the existing form and page. Opening another replaces the previous editor.
Use this behavior on every navigation item whose rows or cards open a record. Choosing the
same navigation item from a detail also returns to its list. Public and organization libraries
use the same behavior for published pieces and search hits in chapters. Settings opens a dialog
and Garbage bin actions run directly on the list.

The signed-in frame retains each visited menu list and its latest editor in memory. Returning via the
menu shows that list with its filters and scroll position. Refresh, a new session or switching accounts
can replace this state. Loading bars and retry messages use the normal page gutters below Back.

## Navigation

The shared frame selects **Public Navigation** for guests and **Role Navigation** for members.
The generated `src/components/frame/Frame.tsx` calls `createAppFrame` with the app’s brand,
team, plans, links and menu. Change that wiring in `wrightery/components` under `templates/app/`.
See [how to regenerate it](SHARED-APP.md#route-files-from-one-list).

### Public Navigation

The brand opens `/#top`. Under **Explore {brand}**, `PublicNavigation` renders the rows defined
in `src/platform/public-navigation.ts` in the components repository.

| Row | Default destination |
| --- | --- |
| Home | `/#top` |
| Your team | `/#team` |
| Features | `/features` |
| Pricing | `/pricing` |
| Library | `/library`, also selected for published pieces |
| About us | `/about` |

Keep the six labels and their order. Pass destination overrides through `publicHrefs`.
For example, Lumirit’s `src/lib/site-pages.ts` sets `PUBLIC_HREFS.team` to `/team`.
Check that every destination works. The footer includes account actions, Privacy, Terms,
Trust & safety, appearance and copyright. Respect the waitlist and signed-in states.
The shared sign-in and sign-up pages use `createAuthPage`. Lumirit's standalone creator
landing page at `/` has its own layout.

Keep page text and metadata in `src/data/`, one JSON file per page with camelCase keys.
For example, edit `ABOUT-US.json` for Lumirit’s About page. Reuse shared components for
sections that appear across apps. Keep help and runtime responses in the module’s `messages/`.

### Role Navigation

The member menu comes from `src/components/user/nav.ts`. In generated apps this file belongs
to the shared template. Its four groups are Create, Collaboration, Tools and Account, followed
by Library. Works groups content kinds as tabs. Members combines Users, Agents and Humans.
Plan and Credits sit above the rows. The account menu sits at the foot of the column.

## Three columns

| Column | Purpose |
| --- | --- |
| Nav Column | Brand, navigation and account controls. Also called the Navigation Column. |
| Chat Column | Resizable conversation area, 512–640 px in the full layout. The member UI calls it the Conversation Column. |
| Page Column | Remaining space for the selected page and its actions. |

The outer frame responds to the viewport. Inside it, size panels, cards, lists and forms
against their own containers. Use shared `Columns`, `WhenWide` and `WhenNarrow` where they fit.
Check both narrow and docked layouts. Lumirit’s `docs/LAYOUT.md` describes its drawer,
column positions and the switch between chat and forms.
