# Trempage Challenge

## Purpose

Trempage Challenge is a small recreational pause inside Rendement. It has no
relationship with production days, Rebus, R7/R8, rendement, ranking, primes or
payment bands.

## Availability

The administrator controls global access from `Mon compte > Administration`.
The control is backed by `settings/game` and is authorized by the existing
UID + confirmed DAA VISA mechanism. The safe default is disabled. The DAA
administrator can still open and test the game while it is disabled for other
operators.

## Architecture

- `TrempageChallengeCard`: small dashboard entry below the payment grid.
- `TrempageChallenge`: responsive modal loaded on demand.
- `src/game/trempage/engine.ts`: deterministic state, percentage scoring,
  lanes, difficulty, collision rules and the 120-second victory boundary.
- `src/game/trempage/renderer.ts`: Canvas 2D scene that switches between the
  two approved, identically cropped WebP states. Only dynamic bubbles and the
  collision flash are rendered over the official scene; the character, arm,
  rod, mold, tank, drops and ripples are never redrawn by code.
- `src/game/trempage/useTrempageGame.ts`: requestAnimationFrame lifecycle,
  controls, resize handling and visibility pause.
- `trempageStorage.ts`: device-local record persistence.

## Survival progression

The current match elapsed time is the only source for the panel progression and
percentage score. The score interpolates between 0%, 85%, 89%, 91%, 94%,
96.5% and 100% at 0, 20, 40, 60, 80, 100 and 120 seconds. The external modal
background changes at exactly 20, 40, 60, 80 and 100 seconds: the original
dark background is followed by Rouge, Jaune, Vert, Gris and Bleu. The
transition uses a restrained 550ms crossfade and does not add a visible timer
or change the official scene images.

At 120 seconds, the engine enters the explicit `victory` state. The match no
longer moves or spawns bubbles, the final score is preserved at 100.0%, and
the modal shows `FÉLICITATIONS !`, the decorative `100%`, the success message
and a `Rejouer` action. A collision detected in the same frame as the
120-second boundary has priority, so the player receives `REBUS !` unless the
boundary is reached without a collision.

## Controls

Space or Arrow Up lifts the mold. Arrow Down dips it. On touch devices, the
game area toggles position and the `Lever` / `Tremper` buttons provide direct
control. The modal also exposes pause, resume, replay and quit states.

## Offline and quotas

The game does not contact Firestore during a match. The two approved scene
WebPs are included in the PWA precache, and the last cached `settings/game` value is used
when offline. Scores are not synchronized and no match history is stored.
This adds no recurring infrastructure cost and remains compatible with the
Firebase Spark plan.

## Mold collision geometry

The engine uses separate normalized hitboxes for the `Lever` and `Tremper`
scene states. Each hitbox is an upper semi-ellipse with a flat lower segment;
the bubble remains circular, and a small player-favoring inset ignores nearly
tangential contacts. The hitbox scales with the canvas and excludes the arm,
hand and rod.

During local development only, append `?trempageHitbox=1` to the app URL to
draw the calibrated semispherical outline over the mold. The flag is gated by
Vite's development mode and is inactive in production builds.

## Local record

The record key is `rendement-trempage-challenge-v1`. Authenticated users get a
UID-scoped suffix so records are not shared between accounts on the same
browser. Version 1 numeric records are migrated once to the version 2
percentage envelope using their equivalent survival time (`oldScore / 10`).
The production key `rendement-production-v1` is never read or modified.
