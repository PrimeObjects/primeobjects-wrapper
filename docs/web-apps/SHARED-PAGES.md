# Shared pages

Keep the Next.js route in the app. Put reusable page bodies, controls and behavior in
`@wrightery/components`. Pass app-specific data, metadata helpers and callbacks to the shared
implementation. The [shared app guide](SHARED-APP.md#route-files-from-one-list) explains which
route and wrapper files come from templates.

## Example using the Library

A guest and a signed-in reader can open the same `/library` URL. The proxy selects the member
route for a signed-in reader so the workspace remains visible. Both routes render the same page.

| File | Responsibility |
| --- | --- |
| `src/app/(guest)/library/page.tsx` | Exports the guest route, metadata and request-time rendering policy |
| `src/app/(user)/m/library/page.tsx` | Places the Library in the member layout |
| `src/components/page/LibraryPage.tsx` | Supplies the app settings, published site and metadata helper |
| Components `src/app/pages.tsx` | `createLibraryPage` builds the metadata and passes `AppPageColumn` and the lead to the shared page |
| Components `src/publish/site.tsx` | Renders the shared Library content, wall and toolbar |

The first three files come from `templates/app/` in generated apps. The wrapper’s key line is

```tsx
export const { LibraryPage, LIBRARY_METADATA } = createLibraryPage(APP, { site, metadata: pageMetadata });
```

## Review checklist

1. Search the [shared components](CLAUDE.md#1-shared-components) by behavior and name. Check the
   inventory, exports, source, nested controls, tests and real uses. Follow Gary’s approval rules
   for new UI, shared features and exceptions.
2. Inspect `app-files.json`. Edit the template for generic route changes, the library for shared
   behavior, or the app’s own settings and data for differences. Keep secrets on the server.
3. Test both guest and member routes, including metadata, access rules, empty states and narrow
   layouts. For the Library, see `src/publish/site.test.tsx` in the components repo.
4. Preview generated changes with `pnpm app:routes --check`, regenerate affected apps and inspect
   their diffs. Refresh the installed components with `pnpm install` and restart the dev server.
