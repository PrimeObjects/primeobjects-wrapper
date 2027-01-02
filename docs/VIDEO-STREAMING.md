# Video streaming: HLS on Azure storage with Bunny CDN

| | |
| --- | --- |
| Status | **Infrastructure ready (dev and prod); application code deferred** until publishing to the Lumirit social network exists. See [Status and plan](#status-and-plan-updated-2027-01-01). |
| Date | 2027-01-01 |
| Decision | Serve videos that are published to the Lumirit social network as HLS through Bunny CDN, with a private Azure storage container as the origin. |
| Applies to | Lumirit videos (rendered by Task Worker, served through the Lumirit web app). Dev first, production only when authorized. |
| Code it touches | [`wrightery/community`](../wrightery/community) (video API and render worker code), [`wrightery/worker`](../wrightery/worker) (Task Worker), [`wrightery/components`](../wrightery/components) (shared player and authoring code), [`lumirit/web-app`](../lumirit/web-app) (routes and settings) |

## 1. Summary

Today a finished video is one MP4 in a private Azure container, played through a 30-minute signed link. That works for a
few viewers and breaks down when a video gets popular: every byte leaves Azure at Azure's egress price, there is no
caching near the viewer, and there is no adaptive streaming.

The proposal:

1. When a video is published to the Lumirit social network, Task Worker cuts its MP4 into about 6-second HLS segments
   plus a playlist, without re-encoding, and stores them in a private Azure container.
2. A Bunny CDN pull zone sits in front of that container. Viewers fetch the playlist and segments from Bunny, which
   caches them near the viewer and pulls from Azure only on a cache miss.
3. A Lumirit API route decides who may watch (see [Access rules](#2-access-rules)) and, if allowed, returns a
   time-limited Bunny token URL. One token covers the whole video directory, so the player does not need a new token
   per segment.
4. The browser plays it with native HLS (Safari) or hls.js (everything else).

This gives the same "get a token once, then stream every segment" behavior as CloudFront signed cookies, at a lower
price, without moving the videos out of Azure.

## Status and plan (updated 2027-01-01)

**Done (infrastructure only, no application code):**

- Bunny pull zones `lumirit-dev` and `lumirit-prod`: token authentication, a private Azure origin through an Edge Rule,
  and CORS. Tested end to end on both (see [Spike result](#spike-result-dev-2027-01-01-the-design-works)).
- A private `stream` container in the dev and production storage accounts, with the revocable `bunny-read` policy.
- `BUNNY_STREAM_HOST` and `BUNNY_TOKEN_KEY` in the dev and production env files of the Lumirit web app.

**Decision (Gary):** HLS segments are made when a video is **published to the Lumirit social network**, not when it is
rendered.

- Today videos are published to social networks through **Buffer**, which takes the MP4. Nothing changes for Buffer.
- Publishing to the Lumirit social network **does not exist yet**. Gary will add it later. Until it does, none of the
  application work below has a trigger, so it is not started.
- Effects: only published videos use extra storage and exist on the CDN; there is **no backfill** of old videos; the
  owner's unpublished videos keep playing as an MP4 from Azure ([6.10](#610-editing-and-review-keep-using-the-mp4-straight-from-azure));
  unpublishing deletes the segments and purges the CDN path.

**To do when Lumirit publishing is built (in this order):**

1. The publish action itself (Gary) queues `http.video.stream`, and unpublish removes the files
   ([6.3](#63-segmenting-in-task-worker)).
2. The Task Worker segmenting task, with its compatibility tests.
3. The playback API and the guest route, including how a guest's publish check works (Q2).
4. The player in the shared components.
5. Remaining Bunny items (Q9), then a production release with its own authorization.

## 2. Access rules

There are exactly two kinds of viewer:

| Viewer | May watch |
| --- | --- |
| Signed-in Lumirit user | Their own videos, and any video that is published to the internet (by anyone). |
| Guest (not signed in) | Only videos published to the internet. |

"Published to the internet" means the work's publish audience is `internet`. A video published only to an
organization (`organization` audience) is **not** public, so it is treated as visible to its owner only (open question
[Q1](#11-open-questions-and-approvals)).

Refusals answer **404, not 403**, so a video id cannot be tested for existence. This matches the platform's own rule.

## 3. Requirements

- **Security.** A private video must never be fetchable without a token the server issued after an access check.
  Private and public videos live in the same storage account, so no access decision may depend on a guessable URL.
- **Cost.** Cheap at low volume, and it must stay cheap when one video gets many viewers. No fixed monthly cost beyond a
  small minimum.
- **Performance.** Segments cached close to the viewer, fast start, seek and resume, several quality levels later.
- **Simplicity.** Keep the videos in the Azure storage account we already run. Add as few moving parts as possible.
- **Worker rules.** Task Worker keeps nothing locally: work in a per-task temp directory, upload, then delete in a
  `finally` block. Nothing depends on a local file from an earlier run.
- **No browser storage.** The player and token flow keep nothing in localStorage, sessionStorage, IndexedDB or cookies
  as a data store. The token lives in the URL the API returns, in memory.

## 4. Background: how segment streaming works

A video is cut into short files (segments, usually 2 to 10 seconds) plus a small text file, the playlist, that lists the
segments in order. The player downloads the playlist, then the segments one after another, playing as it goes. Because
the pieces are plain HTTP files, any web server or CDN can serve and cache them. If there are several versions of the
video at different bitrates, the player switches between them as the network changes. This is adaptive bitrate
streaming (ABR).

| Format | Playlist | Segments | Notes |
| --- | --- | --- | --- |
| **HLS** (HTTP Live Streaming) | `.m3u8` | `.ts` (MPEG-TS) or `.m4s` (fragmented MP4) | Apple's format. Required by iOS and Safari, supported everywhere through hls.js. The de facto standard. |
| **MPEG-DASH** | `.mpd` | `.m4s` | Used by YouTube, Netflix and many Android and smart-TV players. Apple platforms do not play it natively. |
| **CMAF** | either | fragmented MP4 | One set of fragmented-MP4 segments that both HLS and DASH can reference, so files are not stored twice. |
| **LL-HLS / LL-DASH** | same | partial segments | Live streaming at 2 to 5 seconds of delay. Not needed for finished videos. |
| **WebRTC** | none | none | Sub-second, interactive (calls, live chat). Not for video on demand. |
| **MoQ** (Media over QUIC) | none | none | Emerging. Not mainstream yet. |
| **Progressive MP4** | none | one file, HTTP Range requests | What we do today. Browsers play while downloading, but there is no adaptive quality and no caching by segment. |

HLS and DASH are still the mainstream way to serve video on demand. We choose HLS because it plays on every device.

### Why a private storage container makes this harder

A playlist usually lists its segments by **relative path** (`seg-00001.ts`). Azure's signed links (SAS) carry their
permission in a query string (`?sig=...`), and a relative path does not inherit the query string. A player that fetched
`index.m3u8?sig=abc` will request `seg-00001.ts` with no signature and get a refusal. CloudFront avoids this with
signed **cookies**, which the browser attaches to every request by itself. Azure Blob Storage does not accept cookies
for access. Every solution in [Alternatives](#9-alternatives-considered) is a different answer to that one problem.

## 5. Current state

What the code does today (paths relative to this file):

- **Render.** Task Worker runs `http.video.render`. ffmpeg concatenates the shots into `final.mp4`
  ([`assemble`](../wrightery/community/packages/api/src/video-worker.ts)), then the file is uploaded to the private
  container at `{organization folder}/{jobId}.mp4` (`files.put` / `files.putVideo` in
  [`source-storage.ts`](../wrightery/community/packages/api/src/source-storage.ts)). Videos are capped at 10 minutes.
- **Playback.** The video `GET` handler returns `preview: await files.readUrl(path+ready.id+'.mp4', 1800)`, a read-only
  SAS link valid for 30 minutes
  ([`videos.ts`, line 775](../wrightery/community/packages/api/src/videos.ts#L775)).
- **Player.** The editor plays that MP4 link in a `<video>` element
  ([`useVideoWork.ts`](../wrightery/components/packages/authoring/src/components/user/useVideoWork.ts)).
- **Publish state.** A work's audience (`organization` or `internet`) is read through the platform's
  `GET /api/v1/works/{id}/publish` with the member's key
  ([`workAudience`, `workPublish`](../wrightery/components/packages/authoring/src/lib/server/works.ts)).
- **Storage.** One Azure storage account per environment (name ends in `dev` or `prod`), containers `public` and
  `private`, paths rooted at `{organizationId}/…`. Shared-key SAS generation is already in place.

## 6. Proposed design

### 6.1 Architecture

```text
 Publish to Lumirit (Task Worker)           Viewer
 ───────────────────────────────            ──────
 (final.mp4 already in Azure "private")     1. GET /api/videos/{id}/play
        │                                      │   (Lumirit API: access check, see §6.4)
        ▼ queue, when published                ▼
 http.video.stream                          { url: https://<zone>.b-cdn.net/<token>/{org}/{job}/hls/index.m3u8 }
   download final.mp4                          │
   ffmpeg -c copy → HLS                        ▼
   └─ segments + index.m3u8                 2. Player (hls.js / Safari) ──► Bunny CDN (edge cache)
        │                                                                    │ miss only
        ▼                                                                    ▼
   Azure container "stream"  ◄──────────────────────────── pull (origin credential held by Bunny)
```

Three things never leave the server: the storage account key, the Bunny token key, and the origin credential that
Bunny uses to read Azure.

### 6.2 Storage layout

| Item | Location |
| --- | --- |
| Rendered MP4 (unchanged) | `private` container, `{organizationId}/…/{jobId}.mp4` |
| HLS playlist and segments (new) | new container `stream`, `{organizationId}/…/{jobId}/hls/index.m3u8`, `seg-00001.ts`, … |

- A **separate container** is used because Bunny needs a credential it can hold long-term. Azure can only scope a SAS
  to one blob or a whole container (a directory-level SAS needs hierarchical namespace, see
  [alternative C](#9-alternatives-considered)). A container that holds only HLS output limits the damage if that
  credential leaks.
- The origin credential is a container-level read-only SAS bound to a **stored access policy**, so it can be revoked or
  rotated without changing any other access.
- Paths stay rooted at `{organizationId}/…`.
- **No new database field.** The playlist path follows from the job id. Existence is checked with a storage read.
- The render id is part of the path, so a re-render produces a new path. Segments and playlists are therefore immutable
  and can be cached for a year (`Cache-Control: public, max-age=31536000, immutable`).
- Content types: playlist `application/vnd.apple.mpegurl`, segments `video/mp2t`.

### 6.3 Segmenting in Task Worker

A new task, `http.video.stream`, with input `{ jobId }` only (identity, prices and paths come from the authorized work,
as with `http.video.render`).

- It is queued when a video is **published to the Lumirit social network** (audience `internet`). Publishing to social
  networks through Buffer does not queue it, because Buffer takes the MP4.
- **Unpublish** removes `{organizationId}/…/{jobId}/hls/` from `stream` and purges that path from the CDN cache, so
  segments do not stay online or stored after a video is taken down.
- Steps, all inside a per-task temp directory removed in `finally`:
  1. Download `{jobId}.mp4` from `private`.
  2. `ffmpeg -i final.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod -hls_flags independent_segments
     -hls_segment_type mpegts -hls_segment_filename 'seg-%05d.ts' index.m3u8`. `-c copy` means no re-encode, so it is
     fast and free of quality loss.
  3. Upload the playlist and segments to `stream`, with the content types and cache headers above.
  4. Record completion.
- Idempotent: if the playlist already exists, the task does nothing. A retry after a restart works without any local
  state.
- **Keyframes.** The render encodes with libx264 defaults, which place a keyframe about every 8 seconds at 30 fps.
  HLS can only cut at keyframes, so segments come out at about 8 seconds, not 6. That is fine for v1. If faster seeking
  or several quality levels are wanted later, the render should set the keyframe interval (for example `-g 60`), which
  is a change to the render step, not to this design.
- **Contract change.** Adding a task type follows the Task Worker rule: update the worker and its compatibility tests
  before enabling the new producer.
- **Only one quality level** in v1, the same encoding as the MP4.

### 6.4 Playback API

`GET /api/videos/{id}/play` (signed-in) and a guest counterpart outside the signed-in API.

```text
resolve the video work
if not found                                   → 404
audience = publish state of the work
if audience != "internet"                      → 404 (an owner's unpublished video plays as MP4, see §6.10)
if the HLS playlist does not exist yet         → 409 { status: "preparing" } (the page shows "Preparing video…" and retries)
return { url, expiresAt }
```

- `url` is a Bunny **directory token** URL: one token covering `{organizationId}/…/{jobId}/hls/`, valid for about
  4 hours (videos are capped at 10 minutes, so this is generous; it is configurable).
- The token is computed on the server from the Bunny token key, the directory path and the expiry. It is a local hash,
  not a network call.
- The publish state is read on every call, so unpublishing takes effect for new tokens immediately. Tokens already
  issued keep working until they expire (see [Security](#7-security-model)).
- Guests: the publish check must work **without a signed-in member** ([Q2](#11-open-questions-and-approvals)). The guest
  route is rate-limited.

### 6.5 Player

- Safari and iOS play the `.m3u8` natively. Other browsers use hls.js.
- The player is requested from the API each time a video is opened. The URL is kept in memory only.
- Before writing any UI, search `wrightery/components` for an existing player and extend it. A new component is
  proposed only with the reasons and waits for approval (shared components rule).
- hls.js fetches with XHR/fetch, so the CDN must send CORS headers for the Lumirit origins.

### 6.6 Bunny configuration (done in the Bunny dashboard)

- One **pull zone per environment** (dev, prod), each with its own Azure storage account as the origin.
- Origin: the `stream` container, read through the stored-access-policy SAS.
- Token Authentication on, with directory tokens enabled. The token key is stored only in the server environment.
- CORS: allow the Lumirit dev and production origins.
- Hotlink protection (referrer allow list) for the Lumirit domains, as an extra layer.
- Cache: honor the origin's `Cache-Control`; make sure the cache key does not vary by token.
- Optionally turn on Bunny's origin shield so many edge locations do not each pull from Azure.

#### Spike result (dev, 2027-01-01): the design works

Configured on the `lumirit-dev` pull zone and tested against a small HLS video stored under `spike/` in the dev
`stream` container:

- **Token authentication:** on, advanced (HMAC-SHA256) token, directory form. Signing, from Bunny's documentation and
  reference code: `token = "HS256-" + base64url(HMAC-SHA256(key, tokenPath + expires + "token_path=" + tokenPath))`,
  with `+` and `/` replaced by `-` and `_` and the `=` padding removed. The URL is
  `https://{host}/bcdn_token={token}&token_path={urlEncodedTokenPath}&expires={unixSeconds}{tokenPath}{file}`.
- **Reading the private container:** one Edge Rule, condition *Request URL matches `*`*, action **Override Origin
  URL**, value `https://{account}.blob.core.windows.net/stream{{path}}?{container SAS}`. The SAS is a read-only,
  container-level token bound to the stored access policy `bunny-read` (expires 2028-01-01). It lives only in Bunny's
  rule, not in our code or env files. Deleting the policy in Azure revokes it at once.
- **Results:** no token, a tampered token, an expired token and a token for another directory all answer 403. A valid
  token returns the playlist (200). A segment fetched by the relative name inside the playlist inherits the token and
  returns 200. A second request is a cache hit, and so is a request carrying a different token for the same file, so
  the cache key ignores the token. ffmpeg decoded the whole stream (video and audio) through the CDN. A direct,
  anonymous request to Azure for the same file returns 404.
- **CORS:** off by default for video files. In each pull zone, **Headers → Add CORS headers**, with `m3u8` and `ts`
  added to the extension list (the default list has fonts, CSS, JS and images only). Bunny then sends
  `Access-Control-Allow-Origin: *`. Files cached before the change keep their old headers until **Purge Cache**.
  Checked on dev and prod on 2027-01-01.
- Prod was set up and checked the same way (same seven checks, same Edge Rule with the prod account name).

### 6.7 Settings

| Setting | Where | Purpose |
| --- | --- | --- |
| `STORAGE_STREAM_CONTAINER` | server env | Name of the HLS container (default `stream`). |
| `BUNNY_STREAM_HOST` | server env | Pull zone hostname for this environment. |
| `BUNNY_TOKEN_KEY` | server env, never logged | Signs playback tokens. |
| `BUNNY_TOKEN_SECONDS` | server env | Token lifetime, default 14400. |

Dev and production use different values. Secrets are never printed or committed.

### 6.8 Existing videos and rollout

1. Only videos published to the Lumirit social network get HLS, so there is **no backfill** of existing videos.
   Videos already sent to social networks through Buffer keep using their MP4.
2. Build and test the worker task, the publish trigger and the playback API in dev.
3. A video whose HLS is still being made answers "preparing". There is no fallback branch in the code.
4. Production deploy needs separate authorization.

### 6.9 Testing

- Worker: unit test the ffmpeg arguments, the idempotence check, temp-directory cleanup on success and on failure, and
  the compatibility test for the new task contract.
- API: access matrix (owner, other signed-in user, guest) against each state (unpublished, `organization`, `internet`),
  all refusals answer 404, token path and expiry are correct, no secret in any response or log.
- End to end in dev: play a video on Chrome (hls.js) and Safari (native), seek, confirm a cache hit on the second play,
  confirm a direct Azure URL and a token-less Bunny URL both fail.

### 6.10 Editing and review keep using the MP4 straight from Azure

While a video is being made or edited, its owner plays the **latest MP4 directly from Azure**, exactly as today
(`preview` and `picture` links, [`videos.ts`](../wrightery/community/packages/api/src/videos.ts)). This code does not
change, and it is a permanent design, not a fallback.

- The render finishes with the MP4. HLS is made afterwards by a second task, so HLS is behind the render by the time
  that task waits in the queue and runs (seconds to a few minutes). The editor must not wait for it.
- There is no "CDN sync" delay to worry about. Bunny does not copy files ahead of time. It pulls a file from Azure the
  first time someone asks for it. A new render has a new job id and so a new path, which means the CDN can never serve
  a stale version of an edited video. The only lag is our own segmenting task.
- Editor previews are one viewer, short-lived and owner-only, so caching and adaptive quality add nothing there.

`/play` is for **viewing** surfaces: the library, a published video page, a shared link.

### 6.11 Audio, images and other shared files

Video comes first. The CDN plumbing (pull zone, token signer, delivery container) is generic, so other media can join
later without a redesign. None is added now.

| Media | Plan | Why |
| --- | --- | --- |
| Audio (m4a, mp3) | Later. One file through the same CDN and token signer, played with Range requests. No HLS needed. | About 9.6 MB per 10 minutes at 128 kbps. 1,000 plays is about 9.6 GB: about $0.84 on Azure egress against about $0.10 on Bunny. Worth doing once published audio has real traffic. |
| Images in the `public` container (avatars, logos, photos) | Later, as a separate pull zone with no token. | They are already readable by anyone with the URL, so a CDN in front is the cheapest win and needs no access logic. |
| Files published to the internet (PDFs, documents, exports) | Not now. | Low volume. Putting them behind the CDN needs either a credential over the whole `private` container, which we refuse, or copying each published file into the delivery container. |

Rule for anything added later: **what the CDN serves lives in a delivery container, never behind a credential that
covers `private`.** Publishing copies the file in (blob to blob), unpublishing deletes it and purges the CDN path, and
access goes through the same token API.

## 7. Security model

| Threat | Mitigation | Residual risk |
| --- | --- | --- |
| Guest requests an unpublished video | API returns 404. No token issued. | None. |
| Someone guesses a segment URL | Needs a valid token for that directory, and Azure is not reachable directly. | None. |
| A viewer shares their token URL | Token covers only that video and expires (default 4 h). Hotlink protection limits use on other sites. | The holder can watch that one video until expiry. Public videos are public anyway. |
| Video unpublished after tokens were issued | New tokens are refused at once. | Existing tokens keep working until expiry, and cached segments can stay at the edge. Purge the path from Bunny's cache on unpublish for an immediate takedown, or shorten the lifetime. |
| Bunny origin credential leaks | It is read-only, limited to the `stream` container, and tied to an access policy that can be revoked. | Only HLS output of published and private videos in that environment. Rotate via the policy. |
| Bunny token key leaks | Rotate the key in Bunny and in the server env. Old tokens stop working. | Until rotated, anyone can mint tokens. |
| Abuse of the guest route | Rate limiting, and only already-published videos are reachable. | Bandwidth cost of a public video, bounded by CDN price. |
| Segments are copied once downloaded | Not preventable for any streaming without DRM. | Accepted. AES-128 or DRM can be added later, see alternative E. |

## 8. Cost

Rough numbers for comparing options (the prices below were approximate when this was written; check current price
lists before relying on them).

- A video at 3 Mbps is about **1.35 GB per viewer-hour** (3 Mbps x 3,600 s / 8).
- **Azure egress directly:** about $0.087 per GB after the first 100 GB per month, so about **$0.12 per viewer-hour**.
  10,000 viewer-hours is about $1,200. The first 100 GB per month (about 74 viewer-hours) is free.
- **Bunny CDN** (read from bunny.net/pricing on 2027-01-01): pay as you go, no request fees, "$1 monthly minimum".
  Standard Network (119 locations): Europe and North America $0.01/GB, Asia and Oceania $0.03/GB, South America
  $0.045/GB, Middle East and Africa $0.06/GB. Volume Network (10 locations, one global rate): $0.005/GB for the first
  500 TB. In Europe and North America that is about **$0.0135 per viewer-hour** (10,000 viewer-hours is about $135);
  in Asia and Oceania about $0.04. The page states no free tier after the 14-day trial (the trial gives $20 of credit).
  It does not state any charge for origin shield or token authentication, and it offers monthly bandwidth limits
  ("Overcharge Protection") that should be set as a spending cap.
- Azure still charges egress to Bunny on **cache misses**, but each segment is pulled once per cache location, not once
  per viewer. A popular video costs little more than an unpopular one.
- Storage: HLS doubles the stored size of a video (MP4 plus segments). At Azure Blob prices for a few-minute video this
  is cents per month.
- ffmpeg `-c copy` segmenting is seconds of worker time per video.

Cost levers: larger segments (fewer requests), a cap on the top bitrate, H.264 for compatibility (AV1 and HEVC save
bandwidth but cost more to encode and play on fewer devices).

## 9. Alternatives considered

Each option answers the question: *how does a browser fetch many small files from a private store after one check?*

### A. Progressive MP4 with a SAS link (today)

One MP4, one signed link, browser plays with Range requests.

| Pros | Cons |
| --- | --- |
| Already built and working. | Every byte is Azure egress at full price. |
| One file, no segmenting. | No adaptive quality, no edge cache near the viewer. |
| The SAS link is self-contained, so no relative-path issue. | Slow start for long videos on weak networks. Hard to scale to many viewers. |

Verdict: fine for a handful of viewers. Kept for the editor and review previews, where there is one viewer and the
latest render must be playable at once ([6.10](#610-editing-and-review-keep-using-the-mp4-straight-from-azure)).

### B. HLS straight from Azure, playlist rewritten with a SAS on every segment

The API reads `index.m3u8`, replaces each segment name with an absolute SAS URL, and returns that playlist.

| Pros | Cons |
| --- | --- |
| No extra vendor. Works with the existing private container. | Every byte is still Azure egress. No CDN. |
| SAS generation is local hashing, so 300 segments cost milliseconds. | The API must rewrite the playlist for every play, so it is on the hot path. |
| Good security: per-segment expiry. | Playlist is not cacheable (it contains signatures). |

Verdict: the cheapest way to get HLS working, and the right fallback if the CDN is ever taken out. Considered first;
replaced by the CDN approach because it does not fix cost or distance.

### C. Directory-level SAS (needs hierarchical namespace)

Enable hierarchical namespace (ADLS Gen2) and sign one SAS that covers a directory.

| Pros | Cons |
| --- | --- |
| One token covers the whole video directory. | Needs hierarchical namespace on the account, which is an account-level change with trade-offs for existing data and tooling. |
| No per-segment signing. | The token is still a query string, so a relative path in the playlist still loses it. Either the playlist is rewritten or the player appends the token to each request. |
| | Still no CDN. |

Verdict: rejected. Bunny's directory token solves the relative-path problem without changing the storage account.

### D. Our own proxy: a cookie-checked endpoint that 302-redirects to a SAS

Playlist segments point at `/api/video/{id}/seg.ts`. The endpoint checks a session cookie and redirects to a short SAS.

| Pros | Cons |
| --- | --- |
| Real cookie auth, like CloudFront signed cookies. | One API request per segment (about 75 per viewer-minute at 8 s segments, 1,800 per viewer-hour at 2 s). |
| Centralized access checks. | The platform rule is that web containers handle short requests only. This puts a busy path on them. |
| | Still no CDN. |

Verdict: rejected. It adds load to the web app for no gain over a CDN token.

### E. AES-128 segment encryption (complement, not a replacement)

HLS can encrypt segments. The key is served by an endpoint that requires sign-in.

| Pros | Cons |
| --- | --- |
| Even if a segment URL leaks, the video cannot be played without the key. | Adds a key endpoint and key management. |
| Standard in HLS players. | The key, once given to a viewer, can be copied (it is not DRM). |

Verdict: not in v1. It can be layered on later if token sharing becomes a problem.

### F. Azure Front Door or Azure CDN

| Pros | Cons |
| --- | --- |
| Same cloud, private-link to storage is possible with Front Door Premium. | Outbound price is close to Azure egress, so little saving. |
| One bill. | To our knowledge there is no built-in signed-URL or signed-cookie check, so token logic would have to be built. (Not re-verified.) |
| | Azure CDN from Edgio was retired in 2025. |

Verdict: rejected. Not cheaper and it lacks the one feature we need.

### G. Azure Media Services

Retired on 2024-06-30. Not an option.

### H. AWS CloudFront with signed cookies

| Pros | Cons |
| --- | --- |
| Signed cookies do exactly "check once, stream everything". Familiar from earlier work. | Videos would have to live in S3, or CloudFront would pull from Azure across clouds. |
| Mature, global. | A second cloud to run, pay for and secure. Per-GB price is higher than Bunny. |

Verdict: rejected for now. It is the reference design for what we want, not the cheapest way to get it.

### I. Cloudflare in front of Azure (free or Pro plan), with a Worker or WAF token

| Pros | Cons |
| --- | --- |
| Free CDN tier, a Worker can add the origin credential and check a cookie, so real cookie auth is possible. | Cloudflare's terms limit serving large amounts of video through the plain CDN on self-serve plans unless using its storage or video products. This needs checking before any use. (Not re-verified.) |
| Very low bandwidth price with R2 (free egress). | Using R2 means copying videos out of Azure, which changes the "Azure is the store" rule. |
| | More custom code (Worker) to write and run. |

Verdict: not chosen. The terms risk and the extra code outweigh the savings. It remains the best fallback if Bunny
cannot read a private Azure container cleanly ([Q3](#11-open-questions-and-approvals)).

### J. Managed video platforms: Cloudflare Stream, Bunny Stream, Mux and similar

You upload a video; they transcode, store, protect and stream it.

| Pros | Cons |
| --- | --- |
| Least work: encoding ladder, players, tokens included. | Videos would be stored and owned by a third party, not in our storage account. |
| Good player and analytics. | Higher per-view price (for example Cloudflare Stream is about $1 per 1,000 minutes delivered, about $0.06 per viewer-hour). |
| | We already render and store our own files, so we would pay again for encoding we do not need. |

Verdict: rejected. We only need delivery, not encoding.

### K. Bunny CDN in front of Azure (chosen)

| Pros | Cons |
| --- | --- |
| Lowest per-GB price of the CDNs considered, no monthly commitment beyond a small minimum. | Another vendor account and bill. |
| Built-in token authentication with **directory tokens**, which solves the relative-path problem. | No permanent free tier. |
| Video delivery is its core business, so no terms issue. | Need to confirm how Bunny authenticates to a **private** Azure container (see Q3). |
| Videos stay in Azure. Swapping the CDN later means changing only the URL signer. | Security rests on token expiry, so unpublish is not instant without a cache purge. |

### Summary table

| Option | Security | Cost at scale | Performance | Effort | Keeps videos in Azure | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| A. Progressive MP4 + SAS | Good | High | Basic | None (exists) | Yes | Transition only |
| B. HLS + rewritten playlist | Good | High | Medium | Low | Yes | Fallback |
| C. Directory SAS (HNS) | Good | High | Medium | Medium | Yes | Rejected |
| D. Own proxy with cookie | Good | High | Medium | Medium | Yes | Rejected |
| E. AES-128 | Adds protection | n/a | n/a | Medium | Yes | Later, optional |
| F. Azure Front Door/CDN | Needs custom code | High | Good | Medium | Yes | Rejected |
| G. Azure Media Services | n/a | n/a | n/a | n/a | n/a | Retired |
| H. CloudFront signed cookies | Excellent | Medium | Excellent | High | No | Rejected for now |
| I. Cloudflare + Worker | Excellent | Low | Excellent | Medium-high | With caveats | Fallback if needed |
| J. Managed platforms | Excellent | Medium-high | Excellent | Low | No | Rejected |
| **K. Bunny CDN + Azure** | **Good** | **Low** | **Excellent** | **Medium** | **Yes** | **Chosen** |

## 10. Later options

- Several quality levels (an encoding ladder) for slow networks. This needs re-encoding and a keyframe setting in the
  render step.
- CMAF (fragmented MP4) segments, so HLS and DASH can share files.
- AES-128 encryption ([alternative E](#e-aes-128-segment-encryption-complement-not-a-replacement)).
- Purging the CDN cache automatically when a video is unpublished or deleted, and deleting a video's HLS files with the
  video.
- Bunny's per-video statistics, if viewer counts are wanted.

## 11. Open questions and approvals

| # | Question | Needed by |
| --- | --- | --- |
| Q1 | Is a video published only to an `organization` treated as owner-only? | Before the API is written. |
| Q2 | **How does a guest's publish check work?** `workAudience` needs a signed-in member account. A guest needs a read that answers only for works published to the internet and otherwise looks like "not found" (the platform has public-read paths for published content). If none exists for videos, a small platform-side read may be needed. That is a platform server change and needs approval. | Before the guest route is written. |
| Q3 | ~~Can Bunny read a private Azure container?~~ **Yes, answered 2027-01-01** by the dev spike: an Edge Rule with the action Override Origin URL adds a container SAS. See [Spike result](#spike-result-dev-2027-01-01-the-design-works). | Done (dev). Repeat on prod. |
| Q4 | ~~Directory token with relative playlist paths, and does the cache key ignore the token?~~ **Yes to both, answered 2027-01-01** by the same spike. | Done (dev). |
| Q8 | ~~CORS on the pull zones~~ **Done 2027-01-01** on dev and prod (Headers → Add CORS headers, with `m3u8` and `ts` added). | Done. |
| Q9 | Set the monthly bandwidth limit on both pull zones, and turn on Bunny Shield for prod after the first successful playback. | Before production traffic. |
| Q5 | Approve creating the `stream` container in the dev and production storage accounts. | Before dev provisioning. |
| Q6 | Approve the new `http.video.stream` task contract. | Before the worker change. |
| Q7 | Production deploy authorization. | Before production. |
| Q10 | Where does the publish-to-Lumirit action live, and what does it show while HLS is still being made ("preparing")? Gary is adding the action later. | Before the worker task is wired. |

**Verified by reading the code:** sections 5 and the behavior of the current render, storage and playback paths.
**Verified 2027-01-01 from bunny.net/pricing:** the Bunny CDN per-GB prices, the $1 monthly minimum, no request fees.
**Not yet verified:** Bunny origin shield and token authentication pricing (not stated on the pricing pages), Bunny
features in the documentation, Azure and Cloudflare price and terms details, the Front Door and Cloudflare statements
above. Those come from earlier research and must be checked in the spike and against current
price lists.

## 12. Decision log

| Date | Decision | By |
| --- | --- | --- |
| 2027-01-01 | Use HLS (not DASH) for video on demand. | Discussion |
| 2027-01-01 | Put a CDN in front from the start, rather than serving from Azure first and adding one later. | Gary |
| 2027-01-01 | Use Bunny CDN (bunny.net), CDN product only (not Bunny Stream or Bunny Storage). | Gary |
| 2027-01-01 | Two access types: signed-in user (own videos plus any internet-published video) and guest (internet-published only). | Gary |
| 2027-01-01 | The editor and review previews keep playing the latest MP4 straight from Azure. HLS through the CDN is for viewing surfaces only. | Gary |
| 2027-01-01 | Video first. Audio, public images and shared files are later, on the same CDN plumbing ([6.11](#611-audio-images-and-other-shared-files)). | Discussion |
| 2027-01-01 | HLS is made when a video is published to the Lumirit social network, not at render. Buffer keeps using the MP4. No backfill. The application work waits until that publish action exists (Gary will add it). | Gary |
| 2027-01-01 | Created the private `stream` container in the dev storage account (`steaspdatadev`). Production not created yet. | Gary |
| 2027-01-01 | Production Bunny setup: created the private `stream` container in `steaspdataprod`, the `bunny-read` access policy, and the Override Origin URL Edge Rule on `lumirit-prod`. The same seven checks pass. CORS and the bandwidth limit are still to be set on both pull zones. | Gary, Claude |
| 2027-01-01 | Dev spike passed: directory tokens, private Azure origin through an Edge Rule, cache ignoring the token. | Claude |
| 2027-01-01 | Start the build with the worker segmenting task, which does not depend on the Bunny account. The Bunny spike (Q3, Q4) follows once the pull zone exists. | Claude, trusted by Gary |
