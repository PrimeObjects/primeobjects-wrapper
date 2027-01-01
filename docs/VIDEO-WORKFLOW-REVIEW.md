# Video workflow code review

30 December 2026 · Local working trees · Wrightery API 0.66.0

**Recommendation — hold the rollout.** A two-person cut can pass validation with both roles assigned to one member. A previously valid seven-person panel can lose five speaking roles on revision without asking the editor to confirm the change. Both cases reproduced without a speech provider. The same pipeline can faithfully carry that wrong recording through to export.

This review covers the brief, editor and chat proposals, casting, quotes and approval, keyframes, narration, preview, worker execution, recovery, accounting, sections, export, uploaded recordings and the separate Lumirit conversation tool. The working trees include pending changes on Community `342a036`, Components `5072198`, Worker `60d5fa4` and Premium `a7e98fb`. The Worker and Premium 0.66.0 API archives matched the local package. The review does not establish which versions are deployed.

**Evidence.** Reproductions use synthetic members, isolated in-memory storage, mocked providers or local FFmpeg. Code traces describe reachable paths and conditional deployment risks. No live customer render, provider audition, production query, charge or queue consumer was used. P1 issues can produce the wrong video, initiate unexpected spending, lose usage or block completion. P2 issues affect quality, recovery or scaling.

## Where the male voice can come from

- [Mischief 2](../wrightery/community/packages/models/src/models.json#L964) animates keyframes. Its label does not say which voice spoke a line.
- The [studio](../wrightery/community/packages/api/src/video-studio.ts#L161) can synthesize temporary speech when a picture pass lacks a track. The [local Kokoro script](../wrightery/worker/services/task-worker/studio/voice.cjs#L46) picks English voice 16 or 3 from two positions, and 50 or 47 for Chinese. Several people can share one position. The older 0.64.1 picture path always used local speech. In the reviewed 0.66.0 path a selected cast with resolved samples gets a recorded track for preview.
- A second route is an incorrect binding. The [speech request](../wrightery/community/packages/api/src/video-voice.ts#L50) sends the resolved sample or a preset. If two labels resolve to Adrian, both requests can correctly send Adrian's reference. A successful request says nothing about whether the assignment was intended or whether the returned voice sounds right.
- Neither a UI label nor a listener's impression identifies a particular recording. To resolve a disputed line, retain a private per-turn record of revision, shot IDs, resolved member and sample version, model, preset or local voice ID if used, take hash, review track hash and final time range. Keep raw samples and signed URLs out of logs. Compare those records with the actual preview and export before attributing a specific incident to a provider or an agent.

## P1 findings

### 1. Speaker validation can silently collapse a cast — reproduced

[Role resolution](../wrightery/community/packages/api/src/video-cast.ts#L89) · [Panel retention](../wrightery/community/packages/api/src/video-cast.ts#L164)

- Select Adrian Vale and Rachel Stein. Label two turns `Adrian Vale` and `Adrian`. The single-speaker guard counts two strings. Both resolve to Adrian and the API returns no issue. The coverage check only runs for more than two participants.
- Save seven distinct speakers, allow automatic role retention, then revise the dialogue down to two of those labels with the same cast. All remaining labels have saved mappings. The coverage check treats those automatic mappings as sufficient confirmation. Only two of seven remain and validation passes.

**Change.** Resolve each spoken turn to a stable member ID or an explicitly chosen preset before validating coverage. Keep automatic mappings separate from a person's approval of silent roles or intentional doubling. Bind that approval to the cast and speaking roles so a later edit cannot inherit it accidentally. Run the same validation at quote, submit and execution. Test aliases, deliberate silent participants, reordered turns, duplicate names and seven-to-two revisions.

### 2. Feedback can transfer dialogue to another speaker — code trace

[Proposal reconciliation](../wrightery/community/packages/api/src/videos.ts#L305)

If A says “Yes” and B's existing shot is revised to “Yes”, a unique text match to A outranks B's unchanged shot ID. The code can restore A's speaker and presenter even when B was named. Separately, a changed two-person line with an erroneous nonempty speaker can bypass the same-ID protection used for larger panels. An unchanged line can also override an intentional speaker correction.

**Change.** Preserve the existing shot's member identity by default. Require a distinct reassignment operation for speaker changes and surface the changes for review. Use text matching only for unambiguous new IDs with no prior identity. Test repeated acknowledgements, paraphrases, reordered lines, split turns and explicit corrections in duos and panels. I found no proof that the user's specific feedback became spoken dialogue.

### 3. A failed or unrelated chat reply can start paid keyframes — code trace

[Reply event](../wrightery/components/packages/authoring/src/lib/video-chat.ts#L97) · [Apply and save](../wrightery/components/packages/authoring/src/components/user/useVideoWork.ts#L190) · [Reply handler](../wrightery/components/packages/authoring/src/components/user/useVideoWork.ts#L223) · [Automatic render](../wrightery/components/packages/authoring/src/components/user/VideoReview.tsx#L69) · [Submission](../wrightery/components/packages/authoring/src/components/user/useVideoWork.ts#L407)

A time window associates the first eligible team reply with the outstanding request. The handler marks it applied and enables automatic drawing for 60 seconds before retrieving, validating or saving the proposal. A rejected, missing or stale proposal can leave that permission active. An eligible clean cut can then submit with `approved: true`. No real charge was attempted in this review.

**Change.** Correlate work, request, base revision and proposal IDs. Arm rendering only after the expected revision is persisted, with the authorized stage and quote limit. Clear pending approval on rejection, cancellation, navigation and save failure. Assert zero render submissions for a stale reply, competing reply, 404, dirty draft, failed save and revised price.

### 4. An interrupted job can stay in progress indefinitely — reproduced

[Worker state](../wrightery/community/packages/api/src/video-worker.ts#L212) · [Task result](../wrightery/worker/packs/http/src/index.ts#L194) · [API recovery](../wrightery/community/packages/api/src/videos.ts#L400) · [Resubmission](../wrightery/community/packages/api/src/videos.ts#L511) · [Queue handoff](../wrightery/community/packages/api/src/videos.ts#L557) · [Credit holds](../wrightery/community/packages/api/src/credits.ts#L47)

A retry on a one-minute-old running job returned false, which the pack treats as a terminal failure. With a failed task after two attempts, the API still reported running (2). Resubmit returned HTTP 202 with the same job and no additional queue entry. Aging it to one hour did not change the GET result. The 45-minute check runs only if a worker invokes the job again. The API's recovery path covers a limited set of unstarted tasks. The fixture had 90 credits held immediately afterward. Expiration can later release a hold independently of job recovery.

There is another gap between persisting the job and sending the queue message. A process exit there can leave no linked task. Settlement state (3) also needs recovery if the final save fails.

**Change.** Add durable dispatch and reconciliation in the existing Wrightery Task Worker. Use a lease and heartbeat to distinguish live work from lost work, retry settlement idempotently and expose actionable terminal status. Test a crash before enqueue, after a provider result, during settlement, after settlement and during a duplicate delivery. Require exactly one settlement or release and a bounded time to recovery.

### 5. Two missing-media cases cannot repair themselves — reproduced

[Image writes](../wrightery/community/packages/api/src/video-worker.ts#L272) · [Readiness and stage selection](../wrightery/community/packages/api/src/videos.ts#L451) · [Track load](../wrightery/community/packages/api/src/video-worker.ts#L298)

| Fault injected | Result | Required recovery |
| --- | --- | --- |
| Fail the establishing JPEG write once after the PNG is saved | Three failed attempts, one provider call. The PNG suppresses redrawing and each retry requires the missing JPEG. | Rebuild the derivative from the saved PNG. Check both before declaring the image ready. |
| Delete the reviewed M4A after preview | Two final submissions returned 202 with the same voice ID. Both failed with a generic MP4 assembly error. | Invalidate the missing track, rebuild from verified takes and require a fresh audition if audio changed. Quote any paid replacement first. |

**Change.** Track completion and checksums per required artifact. Distinguish a missing object from a temporary storage outage. Include the affected stage and recovery action in errors. Verify retries with storage restored, no avoidable provider calls and no additional charges for valid saved media.

### 6. Image work continues after failure and settlement — reproduced

[Concurrent drawing](../wrightery/community/packages/api/src/video-worker.ts#L272) · [Accounting](../wrightery/community/packages/api/src/video-worker.ts#L411)

One draw failed while its sibling was held in flight. The worker returned failure and settled with one image and three files. Releasing the other draw produced two additional files. The fixture's balance remained 99,950. The in-memory usage object subsequently showed two images, after settlement. A real database write cannot be assumed to persist that later mutation. Provider usage is also counted only after both files are stored.

**Change.** Wait for all started operations to settle, checkpoint provider usage independently from artifact storage, serialize progress writes and settle from durable usage. Test delayed success alongside failure, failed derivative storage and retry. Verify the ledger against provider results and the approved billing policy.

### 7. Production can accept incompatible cast-preview work — conditional deployment risk

[Queue envelope](../wrightery/community/packages/api/src/source-storage.ts#L5) · [Development guard](../wrightery/community/packages/api/src/videos.ts#L518) · [Task parser](../wrightery/worker/packs/http/src/index.ts#L194)

The production contract fixture emitted v1 with only a job ID. The API version check for cast previews runs in development. Static inspection of the archived Worker `wrightery-api-0.64.1.tgz` shows picture passes using local speech and only final passes reading the reviewed track. A mixed rollout could accept a new job on an older worker and produce a local preview that the newer API will never count as approved. The installed production version was not inspected.

**Change.** Add a versioned requirement for cast-track rendering. Update the worker and compatibility tests first, then enable the producer. Verify capability before reservation in both environments and reject incompatible jobs explicitly. Cover old queued jobs, new jobs, rollback and a missing worker. Do not run an old image against shared resources.

## Other quality and scaling findings

### 8. P1 — Silent provider output is eligible for reuse — reproduced at speech validation

[Speech validation](../wrightery/community/packages/api/src/video-voice.ts#L58) · [Take persistence](../wrightery/community/packages/api/src/video-worker.ts#L333) · [Studio mix](../wrightery/community/packages/api/src/video-studio.ts#L171)

A mock response of 88,000 zero bytes marked as PCM was accepted by `speakLine`. The worker can save a take before listening checks or assembly. Byte length and a content-type exclusion do not establish audible speech, correct words, or speaker likeness. A later mix failure can leave the take available for reuse.

Validate format, sample rate, alignment, duration, speech activity, clipping and plausible level before marking a take reusable. Add transcript checks for dropped lines, names, numbers and unexpected text. Keep a per-speaker audition and allow a targeted retake. Transcript checks cannot establish speaker identity. Test silence, malformed and truncated audio, duplicate audio for different speakers and clipped openings.

### 9. P2 — Audio grouping can discard an authored visual change — reproduced

[Turn grouping](../wrightery/community/packages/api/src/video-studio.ts#L102) · [Keyframe construction](../wrightery/community/packages/api/src/video-keyframes.ts#L84)

Two adjacent same-speaker stills with captions and visuals “Street” and “Office” became one turn containing both sentences and only “Street”. Missing end punctuation on the first line allows grouping across an explicit visual change. Keep a separate sequence of visual cues for each grouped narration turn. Test changes of caption, camera and location mid-sentence in both languages.

### 10. P2 — Review timestamps can target the wrong shot — reproduced timing difference, traced UI impact

[Measured timing](../wrightery/community/packages/api/src/video-studio.ts#L15) · [Review selection](../wrightery/components/packages/authoring/src/components/user/VideoReview.tsx#L116) · [Section offsets](../wrightery/community/packages/api/src/video-sections.ts#L49)

Two five-second placeholders with one and eight seconds of speech became 1.2 and 8.8 seconds. At second three, the player can be in shot two while nominal timing still selects shot one. Persist a measured map from playback position to section, shot and turn IDs. Use it in the player, feedback and retake actions. Test boundary timestamps and section offsets. [Section joining](../wrightery/community/packages/api/src/video-worker.ts#L119) can re-encode audio, so use timing and decoded signal checks when comparing a joined export.

### 11. P2 — Visual identity is ambiguous for larger casts — reproduced

[Picture selection](../wrightery/community/packages/api/src/video-keyframes.ts#L54) · [Reference capture](../wrightery/community/packages/api/src/videos.ts#L536) · [Drawing](../wrightery/community/packages/api/src/video-worker.ts#L272) · [Layout](../wrightery/community/packages/api/src/video-studio.ts#L132)

“Close-up of Rae Lin” selected both Rae Lin and Rae Clark. The establishing frame selected the first four of seven. Missing reference files are filtered out when drawing. Two presenter positions also cannot establish a simultaneous seven-person seating plan. A seven-voice audio test does not exercise this visual behavior.

Store the intended on-camera members per shot by ID. Prefer exact names during import, flag ambiguous aliases and show omitted references. For larger casts use an explicit group composition or staged references. Keep visual cache keys stable when only speaking order changes. Test a shared first name, reordered dialogue, missing references and a full panel shot.

### 12. P2 — Polling cost grows with the timeline — reproduced

[Editor polling](../wrightery/components/packages/authoring/src/components/user/useVideoWork.ts#L143) · [Quote calculation](../wrightery/community/packages/api/src/videos.ts#L451)

A 60-shot project with 60 available keyframes and 60 uncached clips performed 120 storage reads on GET. The next pending-job poll repeated all 120. At a five-second cadence that can reach 1,440 reads per minute per open project, excluding request latency. A mounted hidden view can keep polling.

Use a small job-status response, pause or slow hidden views, and reload the full quote on stage or revision changes. Add storage-read assertions for 1, 60 and 180 shots. Require constant work for an unchanged status poll.

### 13. P2 — Undo can discard the index of a valid take — code trace

[Cache key and retention](../wrightery/community/packages/api/src/video-voice.ts#L19) · [Lookup](../wrightery/community/packages/api/src/videos.ts#L438)

Only the current job's retained takes are considered. A changed line rendered in revision B can drop revision A's entry. Undoing to A can quote another recording even if the original file survives. A newly generated shot ID can have the same effect. Maintain a bounded private per-work take index with ownership, sample-version, transcript and retake checks. Verify A → B → undo A reuses the original approved take, while a replaced sample cannot reuse it.

### 14. P2 — Uploaded recordings can wait without a capable worker — conditional configuration risk

[Recording dispatch](../wrightery/community/packages/api/src/source-storage.ts#L27) · [Recording state](../wrightery/community/packages/api/src/recordings.ts#L49) · [Handler registration](../wrightery/worker/packs/http/src/index.ts#L172) · [Image build](../wrightery/worker/services/task-worker/Dockerfile#L65) · [Recognition](../wrightery/community/packages/api/src/recording-media.ts#L35)

The recording request creates a separate task ID without persisting the association for rejection recovery. Registration is conditional, and the offline transcription dependency is optional at build time. If intake is enabled without the required capability, the client may wait for the stale-job threshold. Persist the task ID, advertise a verified transcription capability and expose rejection or missing-model errors promptly. Test intake with the handler disabled, model absent and a worker interrupted after download.

### 15. P2 — The separate Lumirit conversation tool can include drafts in final output — code trace

[Audio selection](../lumirit/videos/tools/make_conversation.py#L354) · [Quality checks](../lumirit/videos/tools/make_conversation.py#L1063) · [Opening and edge checks](../lumirit/videos/tools/make_conversation.py#L1097) · [Take reuse](../lumirit/videos/tools/make_conversation.py#L1493)

The tool has useful transcript and opening checks. However, draft audio can be selected when a cleaned file is missing. Checks gated on a cleaned cold open can be skipped without one, and the edge scan skips drafts. Existing filenames based on position and role can also survive a text edit. Require every final line to reference a checked take keyed by text, sample version and settings. Keep draft playback explicit. Test a missing cleaned line, no cold open, an all-draft opening and changed text under the same role.

## Release sequence

1. **Protect cast and spending.** Preserve shot identity across revisions, require deliberate approval for missing or doubled speakers, bind each paid action to the saved revision and validate audio before reuse.
2. **Make recovery deterministic.** Repair derivatives and tracks, make usage durable before settlement and reconcile abandoned tasks in the existing worker. Exercise the worker contract matrix before enabling new producers.
3. **Verify the user experience.** Run a two-person revision, a seven-person roundtable with repeated lines, and a larger panel with shared names. Include feedback that mentions the wrong voice, a targeted retake, an interrupted job and undo. Compare the approved script, per-turn identities and playback timeline. Require an actual listening check with authorized samples before making a claim about likeness.
4. **Bound ongoing work.** Verify constant-cost polls, paused hidden editors and reuse across revisions. Run long-form exports with subtitles and multi-section transitions in the shipping runtime.

## Verification

**133 distinct tests passed. One opt-in recording smoke test remained unrun.** The separate failure injections above are diagnostic reproductions and are excluded from the pass count.

| Area | Passed | Scope |
| --- | ---: | --- |
| Community API video and recording | 57 | In-memory workflow, proposals, cast, quotes, rendering and recovery |
| Additional media tests | 4 | Seven-speaker synthetic track, ten-minute join, rejected 42-shot job and bilingual Studio/Hybrid |
| Authoring components | 47 | Editor and review logic |
| HTTP task pack | 7 | Task contracts and routing |
| Worker service | 8 | Lease and pack tests |
| Lumirit conversation tool | 10 | Local Python suite |

The 42-shot run failed on the Mac, whose installed FFmpeg lacks the subtitles filter. It passed in the isolated development worker image, as did the bilingual and panel tests. The ten-minute join passed locally. The remaining recording test expects a supplied MP4 and local transcription runtime. No customer recording was used.

The seven-speaker test inserts distinctive synthetic audio bursts and compares the AAC data in one editable section's preview and final MP4. That verifies byte preservation. It cannot assess real speaker likeness, the agent's interpretation of feedback, or the acoustic quality of a synthesized conversation.
