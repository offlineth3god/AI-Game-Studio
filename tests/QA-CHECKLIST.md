# Operation Blacksite QA acceptance checklist

## Local browser smoke tests
- [ ] Studio loads without uncaught JavaScript errors.
- [ ] Three.js renderer initializes.
- [ ] Scene and camera initialize.
- [ ] Player controller initializes.
- [ ] Targets exist.
- [ ] Enter Range hides the overlay and shows HUD.
- [ ] WASD moves the player.
- [ ] Pointer lock starts only after user interaction.
- [ ] Escape releases pointer lock.
- [ ] Arrow-key look fallback works.
- [ ] Left click fires when pointer is locked.
- [ ] Ammunition decreases on firing.
- [ ] R reloads from reserve ammunition.
- [ ] Restart resets health, targets and ammunition.

## AI backend
- [ ] Missing credentials return a clear 503 response.
- [ ] Valid prompt reaches provider from server-side Worker.
- [ ] Provider errors are surfaced without exposing secrets.
- [ ] AI response is treated as a proposal, not silently applied code.

## Multiplayer — requires deployed Durable Object
- [ ] Two independent browser contexts connect to the same room.
- [ ] Each receives a unique player ID.
- [ ] Join/leave events are delivered.
- [ ] State snapshots are relayed.
- [ ] Malformed messages are ignored.
- [ ] Reconnection is handled.
- [ ] Production server-side authority and anti-cheat are implemented before public competitive release.

## Release gate
A feature is PASS only after execution and observation. Code presence is not proof.
