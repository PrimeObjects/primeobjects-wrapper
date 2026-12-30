# App users and organization ownership

Each app has an App Organization in each environment. Its owner, identified by `ownedBy`,
is the App User for app-owned writes. An email address can identify several accounts.
Use the correct environment, organization ID and user ID together.

## Check before a read, write or sync

1. Read `~/.claude/app-ids.md` first. Select the row for the app and environment.
2. Compare the organization and acting user with `docs/APP-ORGANIZATION.md` in that app.
   In Lumirit, check the creator organization and the shared team and role filters as well.
3. Verify the ownership of the target records. Older Lumirit development records can still
   belong to PrimeObjects. Changing the app configuration leaves those records in place.
4. Distinguish a Clerk sign-in from the app’s user ID. Verify the provider, instance and linked
   account before changing a sign-in. Never use the matching email as proof of ownership.

| App | Ownership notes from the December 2026 records |
| --- | --- |
| Wrightery | Its App Organization is named PrimeObjects in both environments. |
| Pennkin | Its owner has separate Wrightery and Pennkin sign-ins. Select the environment first. |
| Lumirit | Both Lumirit sign-ins were linked to their respective App Organization owners on December 28. The retired development account’s work and credits remain in its original workspace. |

The [original account register](https://github.com/wrightery/wrightery-web-apps/blob/ca3469022c43455744b298175eda43ed7082a968/APP-USERS.md)
preserves the historical sign-in IDs and account notes. Verify current values in the app’s records.
When ownership changes, update the app document and local ID map together. Keep API keys out of both.

See [Guest AI and member billing](SHARED-APP.md#guest-ai-and-member-billing) for payer selection.
