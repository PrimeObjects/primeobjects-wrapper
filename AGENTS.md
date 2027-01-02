# Lumirit agents

Whenever you change a Lumirit agent, update its matching files in [lumirit/agents](lumirit/agents/README.md) in the same task, including changes made in the app or through the API. Follow the [agent maintenance rules](lumirit/agents/CLAUDE.md). Maintain a positive integer `profileVersion` in the agent’s `record.json`. Compare the repository, dev and production before editing, advance the version for changed content, and verify the saved version and fields after each authorized update. Promote the same revision number with the same content. Never change the platform’s `agentVersion` schema marker.

After changing an agent in dev, remind the user to apply the change to production if they accept it. Name the agent and the specific change. Keep production unchanged until authorized.

# Wrightery Task Worker in development

Use the Mac's `wrightery/worker/run-dev.sh` for the single shared development worker. Keep the boat.dev `wrightery-worker-dev` service and its old review containers stopped. Production uses the separate `wrightery-worker-prod` container on boat.dev.

Do not start a second consumer against shared dev resources for a review or test. Use the in-memory test harness or isolated queues **and** a separate data container. Changing the intake queue alone still shares the dispatcher. Never restart an old image to test compatibility. Before switching dev hosts, verify the current owner and idle lanes, stop it, then use the guarded launcher and verify the new lease and API version. Obtain explicit authorization before moving the shared worker to another host.

When changing a task contract, update the worker and compatibility tests before enabling new producers. Check `node scripts/check-lumirit-local.mjs` after changing Premium or the worker. See [worker setup](wrightery/worker/README.md#shared-development-worker).

# Wrightery Task Worker: keep nothing locally

The worker VM is not storage. Any file a task needs to keep (a finished video, audio, image, transcript, export, or any intermediate the next step or a retry needs) goes to the Azure storage account under `{organizationId}/…`, and the task records its path. Everything else on the VM is deleted when the task ends, whether it succeeded or failed.

- Do work in a per-task temp directory (`mkdtemp`) and remove it in a `finally` block. Upload before you remove. Never write outside that directory, and never into the image or a container volume.
- A task must not depend on a local file from an earlier run: the container is replaced at every deploy, and a retry can land after a restart.
- Do not build up local caches or logs. Image, build-cache and scratch cleanup is `wrightery/worker/run-gc-sandbox.sh` (dry run by default). Do not add a retention rule for task files there; fix the task so it cleans up after itself.

# System commands and agents

Keep a corresponding Markdown file under source control for every system command and agent. In the same task as a change, update its Markdown, its record or catalog entry, and the checks that link them. Keep one canonical source per default. Do not copy private agent instructions into a public web app.

- Video command defaults live in `wrightery/community/packages/api/prompts/video-commands/<slash-name>.md`. Register new actions in the video editor and conversation, include them in the Commands list and cover their approval boundaries in tests. A user’s organization override stays in that organization.
- The Lumirit creator role command references are in `lumirit/agents/creator/commands/<name>.md`. Rebuild them from `creator/commands.json` with `node lib/command-docs.mjs` after changing the catalog. Keep work-specific prompts with their existing authoring modules.
- Every Lumirit agent has an `instruction.md` alongside its versioned `record.json`. Follow the agent maintenance rules above.
