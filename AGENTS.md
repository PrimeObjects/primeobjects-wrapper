# Lumirit agents

Whenever you change a live dev or production agent listed in [lumirit/agents](lumirit/agents/README.md), update that agent’s documentation there in the same task. Follow the [agent maintenance rules](lumirit/agents/CLAUDE.md), even when making the change through the app or API.

After changing an agent in dev, remind the user to apply the change to production if they accept it. Name the agent and the specific change. Keep production unchanged until authorized.

# Wrightery Task Worker in development

Use the Mac's `wrightery/worker/run-dev.sh` for the single shared development worker. Keep the boat.dev `wrightery-worker-dev` service and its old review containers stopped. Production uses the separate `wrightery-worker-prod` container on boat.dev.

Do not start a second consumer against shared dev resources for a review or test. Use the in-memory test harness or isolated queues **and** a separate data container. Changing the intake queue alone still shares the dispatcher. Never restart an old image to test compatibility. Before switching dev hosts, verify the current owner and idle lanes, stop it, then use the guarded launcher and verify the new lease and API version. Obtain explicit authorization before moving the shared worker to another host.

When changing a task contract, update the worker and compatibility tests before enabling new producers. Check `node scripts/check-lumirit-local.mjs` after changing Premium or the worker. See [worker setup](wrightery/worker/README.md#shared-development-worker).
