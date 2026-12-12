# AI Game Studio — browser-first starter

A browser-based AI game development studio starter with:
- A dark Studio interface
- A playable Three.js FPS shooting-range prototype
- Project/task panel and development chat UI
- A real backend endpoint contract for AI generation
- A Cloudflare Worker + Durable Object multiplayer-room starter
- In-browser smoke tests and a QA checklist

## Important status

This is a working starter project, not a fully deployed AI service. The browser UI and local shooting-range prototype work when hosted as static files. AI generation requires deploying `worker/` and setting an AI provider API key as a Worker secret. Online multiplayer requires deploying the Durable Object Worker and configuring its namespace.

No local Node.js, npm, Electron, Unity, or Unreal installation is required to PLAY the browser game. Deployment/build tooling can run in Cloudflare/GitHub's hosted environment.

## Run the browser prototype

1. Create a GitHub repository and upload the contents of this folder.
2. In Cloudflare Pages, connect the repository.
3. Set the build command to empty and the output directory to `public`.
4. Deploy.
5. Open the deployed Pages URL in Chrome or Edge.

You can also use any static web host that serves `public/`.

## Configure AI generation

The frontend sends POST requests to `/api/generate` with:
```json
{
  "prompt": "Create a new enemy patrol behaviour",
  "projectId": "blacksite",
  "files": []
}
```

Deploy the Worker in `worker/` and configure:
- `AI_API_URL`: your provider's chat/completions-compatible endpoint
- `AI_MODEL`: model identifier
- `AI_API_KEY`: secret, never put this in browser code

The Worker expects an OpenAI-compatible chat-completions request/response. If your provider uses another API format, adapt `callModel()` in `worker/index.js`.

For Cloudflare Workers, configure a route or Pages Function so `/api/*` reaches the Worker. Keep the API key as a server-side secret.

## Configure multiplayer

The Worker includes a Durable Object room class. Configure a Durable Object binding named `ROOMS` and a migration for `GameRoom`. See `worker/wrangler.toml.example`.

The initial room server relays player position/rotation snapshots and validates basic message shape. It is a development foundation, not a production anti-cheat or complete authoritative combat simulation. Do not expose it as a competitive public game without server-side simulation, authentication, rate limiting, persistence, and abuse protection.

## Browser controls

- Click **Enter range** to enable pointer lock.
- WASD: move
- Mouse: look
- Left click: fire
- R: reload
- Esc: release pointer lock
- If pointer lock is unavailable, use arrow keys to look around.

## Testing

Open Studio > QA Lab > Run smoke tests. The built-in tests verify UI state and game initialization. They do not replace multi-browser multiplayer tests or human playtesting.

The `tests/QA-CHECKLIST.md` file describes the next acceptance tests.
