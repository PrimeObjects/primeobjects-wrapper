# Instructions for web app work

Read [the web app rules](CLAUDE.md) and the app’s own instructions before making changes. If they disagree, stop and ask Gary.
Before working with a Wrightery user or organization ID, read `~/.claude/app-ids.md` and check the [app and environment](APP-USERS.md).

- [Stream every conversation response end to end](CLAUDE.md#mandatory-conversation-streaming). Exceptions require Gary’s explicit prior approval.
- Review [shared components](CLAUDE.md#1-shared-components) before writing UI. Search by behavior and name, inspect the inventory, exports, source, real uses and nested controls. Reuse or extend the closest shared component. Explain any proposed exception and wait for Gary’s explicit approval before implementing it.
- **Hard rule for forms.** Labelled actions use a small shared `Button` with an outline or solid fill visible before hover. Never use `ghost` or plain text. Remove and delete actions use a red outline.
- For list and form changes, read [the shared UI decisions](SHARED-DESIGN.md#record-forms). Check the entry point before deciding when to create a record.
- Use [the shared credential API](CLAUDE.md#one-api-for-stored-credentials-gary-2026-12-21) for every provider.
- Check [which files are generated](SHARED-APP.md#route-files-from-one-list) before editing a route or wrapper.
- Update the relevant guides and app documentation in the same change. The [workspace index](../../README.md#web-apps) lists the guides.
