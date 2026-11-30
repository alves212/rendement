# Rendement Agent Instructions

## Scope

These instructions apply to the Rendement project and its `feature/cloud-sync`
development workflow. They preserve the existing product requirements: local
data compatibility, the current rendement formulas, R7/R8, Description,
payment bands, PWA behavior and the current visual identity.

## Operational autonomy

Within this repository and project scope, the following operations are
pre-authorized without additional confirmation:

- Read, create, modify, reorganize and test project files.
- Run terminal commands, development servers and Firebase Emulator Suite.
- Authenticate test accounts and use isolated browser contexts.
- Create, edit and delete unequivocally fictitious journeys and test accounts.
- Clean up fictitious Firestore documents and test data.
- Fix bugs, refactor code and install justified dependencies.
- Update, validate and publish secure Firestore rules.
- Configure GitHub Secrets, commit, push, create pull requests, merge and deploy.
- Validate GitHub Actions, GitHub Pages and perform a safe rollback when required.

Do not ask for routine approval for an operation already authorized here.
Continue autonomously until the requested scope is complete, unless a real
external blocker requires human intervention.

## Non-negotiable limits

- Infrastructure budget must remain exactly 0.00 EUR.
- The expected maximum is 50 operators.
- Keep Firebase on the Spark plan.
- Never enable billing or migrate to Blaze.
- Never contract paid services.
- Never delete or overwrite real operator data.
- Preserve the original local history and the key `rendement-production-v1`.
- Preserve the official and gross rendement formulas, R7/R8, Description and payment bands.
- Never weaken security rules or bypass mandatory platform security checks.
- Never expose passwords, tokens, private keys or other credentials.
- Never publish a version that has not passed the required technical and security criteria.

## Data safety

- Use only fictitious data for integration and destructive tests.
- Do not use `localStorage.clear()`.
- Keep `.env.local` ignored and never print its values.
- Do not store credentials in source code, tests, documentation, logs or artifacts.
- Keep local and cloud datasets isolated by authenticated UID.
- Preserve backups and existing local records during migration and logout.

## Required validation before publication

Run the available checks before commit or deployment:

```text
npm run typecheck
npm test
npm run test:rules
npm run build
npm audit --omit=dev
git diff --check
```

Also validate a build without Firebase configuration, review the complete diff,
confirm that production builds do not use emulators, and distinguish real
Firebase tests from emulator-only tests.

## Human intervention

Ask the user only for an actual external blocker such as CAPTCHA, mandatory
human verification, an inaccessible authentication code or mailbox, missing
external permissions, a platform approval that cannot be automated, a proven
risk to real data, or an operation that would incur cost.

## Proportional release criteria

The project is sized for at most 50 operators and must remain entirely free on
Firebase Spark. Do not reject publication merely because a physical network
toggle is unavailable when the official Firestore SDK can simulate the same
condition with `disableNetwork`, `enableNetwork`, `waitForPendingWrites`,
`getDocFromServer` and `getDocsFromServer`.

Use the Emulator Suite for destructive and high-volume deletion tests. A real
production account deletion test only needs a small fictitious verified account
when the rules and the resumable algorithm have already been covered at scale
in the emulator. Clearly label emulator-only, SDK-simulated and real Firebase
results in reports.

## Monthly ranking trust model

The monthly TOP 10 ranking uses the explicitly approved trust-between-operators
model. Each verified operator with a confirmed VISA publishes only their VISA,
monthly official rendement and update timestamp to the public ranking read
model. Firestore rules prevent an operator from writing, updating or deleting
another operator's entry and expose no private production details. The client
calculates the aggregate from confirmed cloud days, but the project accepts
that an operator can manipulate their own declared production and that the
ranking has no independent administrative audit or immutable monthly close.

The ranking must remain Spark-compatible, cost-free and free of Cloud Functions,
Admin SDK usage in the frontend, paid services and billing activation. Future
changes must preserve the disclosure: `Classement basé sur les données
déclarées par les opérateurs.`

The configured administrator who owns the confirmed `DAA` VISA has permanent
read visibility of the TOP 10, even when `settings/ranking.enabled` is false.
This exception is enforced by Firestore rules and does not grant additional
write, update or delete permissions over other operators' entries. Common
operators remain unable to read the ranking while the global setting is off.

The visual rendement palette has an `Or` distinction from 99% through 100%
inclusive. It is presentation-only: the financial payment palette remains
unchanged, with Bleu starting at 96.5%, and no new payment tier is created.

Official rendement values below 85% have no visual color, no colored glow and
no payment prime. The first visual and financial threshold remains Rouge at
85%; this is independent from the separate `settings/appearance` glow
intensity configuration.

The global glow intensity is stored at `settings/appearance` as an integer from
0 to 100 in five-point increments, with a default of 85 and a server timestamp.
Verified operators with a confirmed profile may read it; only the configured
administrator owning the active `DAA` VISA may create or update it. The admin
slider previews locally and writes only after a 650ms debounce. Missing or
offline configuration falls back to the last cached value or 85, and no new
Firestore listener or write is created per slider movement.

## Trempage Challenge

The Trempage Challenge is a recreational, opt-in game isolated from all
production, rendement, ranking, payment and synchronization data. Its global
availability is stored at `settings/game` with `enabled: false` as the safe
default and a server timestamp. Verified operators with a confirmed profile
may read it; only the configured administrator owning the active `DAA` VISA
may create or update it. The administrator retains access while it is disabled
so the published version can be tested before global activation.

The game uses a lazy-loaded Canvas 2D engine and local resources. It performs
no Firestore reads or writes during a match. Only the individual percentage
high score is stored locally under `rendement-trempage-challenge-v1` (with a
UID suffix for authenticated accounts); the production key and local
production history are never touched. The PWA precaches the two gameplay
scene WebPs and the clean victory WebP for offline play. The game pauses on
hidden tabs and releases its animation loop and listeners when closed. The
current match has an explicit `victory` state at 60 seconds, with a linear
score progression through 85%, 89%, 91%, 94%, 96.5% and 100%. Its external
modal background progresses through Rouge, Jaune, Vert, Gris and Bleu at
10-second boundaries, without adding a visible timer or changing the
approved scene assets. At victory, the renderer uses the clean commemorative
scene and the React panel keeps the confirmed VISA when available. A
collision in the same frame as the 60-second boundary takes precedence;
otherwise the final score is preserved and the player sees the French
congratulations screen. Legacy numeric and version 2 percentage records are
migrated to the current versioned percentage format through their equivalent
survival time.

## Ranking administration

Global ranking visibility is controlled by the shared `settings/ranking`
document. Only the explicitly configured UID owning the confirmed `DAA` VISA,
with a verified email and active VISA reservation, may change it. The protected
`settings/administration` mapping is provisioned manually in Firebase Console;
clients must never guess, create, enumerate or modify that mapping. The initial
ranking setting is `enabled: true`. When disabled, ranking reads and listeners
stop for operators while individual aggregate publication and account-deletion
cleanup continue. Historical ranking documents are preserved.
