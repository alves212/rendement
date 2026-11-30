# Firebase Authentication & Cloud Sync

The cloud mode is optional. When the `VITE_FIREBASE_*` variables are absent, Rendement stays in the existing local-only mode and continues using `rendement-production-v1`.

## Local configuration

Copy `.env.example` to `.env.local` and fill the Firebase Web configuration values. `.env.local` is ignored by Git. The Firebase API key is a browser identifier, but secrets, service accounts and Admin SDK credentials must never be added to this app.

The current implementation uses:

- Firebase Authentication with email/password.
- French authentication emails and translated UI errors.
- Browser-local session persistence.
- Firestore persistent local cache when IndexedDB is available.
- `users/{uid}/productionDays/{dayId}` documents with stable day IDs.

## Operator VISA

Each verified operator can have one immutable three-letter ASCII identifier.
The profile is stored privately at `users/{uid}/profile/identity`. The
exclusive reservation is stored at `visas/{visa}` with only the UID, VISA,
creation timestamp and lifecycle status. Reservation and profile creation are
performed in one Firestore transaction; the client does not read a reservation
owned by another operator. A rejected transaction is translated to
`Ce visa est déjà utilisé.` without revealing the other account.

The Firestore rules validate `^[A-Z]{3}$`, require a verified owner, bind the
profile to the reservation with `getAfter()`, and make the confirmed profile
immutable. Existing verified accounts without a profile receive the French
profile-completion form before cloud synchronization starts. The pending VISA
for a just-created account is kept only in session storage until the email is
verified and the transaction succeeds.

### VISA deletion policy

Account deletion removes the private profile and converts the reservation into
a minimal `retired` tombstone while the deletion marker is active. Retired
reservations are intentionally never reusable. This is the safest policy for a
client-only Spark architecture because Firebase Authentication deletion and a
Firestore write cannot be one atomic operation without a trusted backend. It
prevents a second operator from claiming the identifier if the browser loses
connection between those operations. No email or other personal data is kept
in the reservation. A future trusted administrative process could compact
retired tombstones, but that is deliberately outside this free client-only
implementation.

### Monthly TOP 10 trust model

The monthly ranking is intentionally based on trust between operators. A
verified operator with an active confirmed VISA publishes only one aggregate
entry per month at `rankings/{YYYY-MM}/entries/{VISA}`. The entry contains the
VISA, the official monthly rendement and a server timestamp; it never contains
an e-mail, UID, description or production history. Other verified operators
can read the aggregate collection, while Firestore rules restrict create,
update and delete to the owner of the confirmed VISA.

The score is calculated from the operator's confirmed cloud production days
using the existing monthly totals and R7/R8 formula. It is not calculated as
an average of daily percentages. A score is refreshed after confirmed cloud
synchronization, and entries are removed when the operator has no eligible
production for that month. Historical months remain editable when journeys
are corrected; there is no scheduled process or immutable close on Spark.

This is not an independently audited company classification. An operator can
manipulate their own declared production, which is disclosed in the UI as
`Classement basé sur les données déclarées par les opérateurs.` The design
keeps Firebase Spark, zero infrastructure cost and no Cloud Function/Admin SDK.

### Visual Or distinction

The dashboard uses a presentation-only `Or` distinction for official rendement
values from 99% through 100%, based on the unrounded official score. Values
from 96.5% to below 99% remain `Bleu`. This distinction affects only the
rendement colors used by the badge, progress bar, KPI glow and ranking scores;
the payment table and its five financial colors remain unchanged, so 99%,
99.5% and 100% use the same financial tier as 96.5%.

Values below 85% have no visual color, no colored glow and no payment prime.
The dashboard keeps the numeric rendement and uses a neutral progress display.
The payment table remains a static reference and is not changed by the visual
classification.

### Global glow intensity

The global glow configuration is stored independently at
`settings/appearance`:

```text
glowIntensity: integer from 0 to 100, in increments of 5
updatedAt: Firestore server timestamp
```

The default is `85`. The document is initialized automatically by the
configured DAA administrator when absent, using a transaction so concurrent
clients cannot overwrite an existing value. All verified operators with a
confirmed profile listen to this single document; cached values remain usable
offline and the client falls back to 85 when no cache exists. The administrator
slider previews immediately and persists only after a 650ms debounce, avoiding
one write per pointer movement. Firestore rules validate the exact fields,
range and increments, and no client can delete or update the document without
the existing administrator authorization.

### Trempage Challenge availability

The recreational `Trempage Challenge` uses a separate `settings/game` document:

```text
enabled: boolean
updatedAt: server timestamp
```

The missing-document default is disabled for common operators. A verified
operator with a confirmed profile can read the setting, while only the
configured administrator can create or update it. The administrator hook
initializes a missing document to `enabled: false` and keeps access while the
setting is disabled, allowing a production smoke test before release to all
operators. The listener is realtime and uses the existing Firestore cache; no
polling is introduced.

The game is loaded only when opened. Its Canvas 2D loop, controls, collision
logic, progressive difficulty and pause behavior are isolated under
`src/game/trempage`. A match never reads or writes Firestore. The only persisted
game value is the device-local high score in
`rendement-trempage-challenge-v1` (UID-scoped when authenticated), and no game
event is added to production history, ranking, payment or synchronization.

### Ranking visibility administration

Global visibility is stored at `settings/ranking` with only `enabled` and
`updatedAt`. Verified operators may read this small configuration document;
only the configured administrator may create or update it. When it is disabled,
the app removes the ranking listener and blocks ranking reads for common
operators, while the configured administrator keeps a live ranking listener and
can inspect the TOP 10. Individual aggregate publication continues normally;
no ranking documents are deleted.

The protected `settings/administration` document must be provisioned once in
the Firebase Console with exactly:

```text
adminUid: <UID real da conta DAA>
adminVisa: DAA
```

The UID must be copied from Firebase Authentication for the account that owns
the confirmed `DAA` VISA. Client rules reject all create, update, delete and
enumeration attempts on this document. The initial `settings/ranking` document
must be created with `enabled: true` and a Firestore timestamp in `updatedAt`.
The client never guesses or assigns the administrator UID.

In Firebase Console, set the Authentication password policy to require at least 8 characters before enabling the cloud build. The client applies the same minimum before calling Firebase.

The GitHub Pages workflow reads the same six values from repository secrets. Missing secrets deliberately produce a local-only build instead of a broken deployment.

## Data safety

The local Zustand key and migration version remain unchanged:

```text
rendement-production-v1
version 3
```

Local `days` remain separate from in-memory cloud `cloudDays`. Logout clears only the cloud session state. Before a voluntary local import, a JSON backup is written to `rendement-production-backup-v1`; the original local data remains in place.

The Firestore SDK cache is intentionally kept reusable across login transitions; the application never renders cached documents from a different UID. Every listener and write uses `users/{uid}/productionDays`, the active UID is cleared on logout, and the authenticated dashboard is gated until the new UID snapshot arrives. This avoids terminating the singleton Firestore client while still keeping the UI and application state isolated between accounts.

Cloud deletes from the dashboard are tombstones rather than hard deletes. This prevents an offline deletion from reappearing after another device reconnects. Account deletion is the explicit exception: the user reauthenticates with their password, the client creates `users/{uid}/accountState/deletion`, blocks new cloud creates and updates through the rules, deletes production documents in batches of 450 using `getDocsFromServer()`, verifies the collection is empty from the server, and only then deletes the Authentication account. The marker is intentionally retained as an inaccessible deletion sentinel because a browser client cannot atomically remove the marker and the Authentication account. If the browser or network fails, the authenticated user can resume the same process; already deleted documents are not recreated. This is resumable and idempotent, but it is not an atomic rollback across batches. Scores are never stored in Firestore; they continue to derive from production, rebus and R7/R8 locally.

## Synchronization strategy

The first verified login on a device with local records opens an explicit import dialog. Import is idempotent because the original day ID is used as the Firestore document ID. Remote-only records are retained. Same-ID differences are shown as conflicts instead of being silently overwritten. `Plus tard` leaves the original local records untouched, keeps the authenticated dashboard on the cloud snapshot, and records the decision per UID; the import dialog can be reopened from `Mon compte`.

After cloud mode is selected, one Firestore listener receives snapshots and a serialized write queue writes only changed documents. Each document carries a monotonically increasing `revision`, `createdAt`, `updatedAt` and `deletedAt`. For a simultaneous edit, the current UI offers `Garder local` or `Garder cloud`; neither version is discarded before that choice.

## Firestore rules

`firestore.rules` denies access by default, requires the path UID to match the verified Firebase user, validates all day fields, limits descriptions to 150 characters and permits deletes only for the verified owner. The app's normal delete path still writes tombstones. During account deletion, the rules block new production creates and updates while allowing the authenticated owner to finish deleting existing documents. The rules in this branch must be deployed together with the cloud-sync frontend; otherwise resumable account deletion is not enabled in production.

For local emulator work, install or run the Firebase CLI and use:

```bash
firebase emulators:start --only auth,firestore
```

The emulator configuration is in `firebase.json`. Production rules must be reviewed and published separately after emulator tests pass.

## GitHub Pages configuration

Add these repository secrets before a cloud-enabled Pages build:

```text
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

No Firebase Admin SDK, service account or private credential is used in the workflow.

## Spark planning assumptions

These are planning estimates, not quota guarantees. Assume one initial listener read per existing document, one write per changed day, and one small metadata read per active session:

| Active users | Initial sync reads | Typical daily writes at 1 edit/user | Notes |
| ---: | ---: | ---: | --- |
| 30 | 30 × history size | 30 | comfortably small for the current data volume |
| 100 | 100 × history size | 100 | monitor read growth if histories become large |
| 500 | 500 × history size | 500 | batch onboarding and watch listener/read quotas |

Avoid polling, full-history rewrites and duplicate listeners. Quota errors leave the local dataset usable and expose an error state rather than clearing data.

## Rollback and recovery

To roll back the frontend, redeploy the previous GitHub Pages commit. Because local storage is not reset and the key is unchanged, local users retain their records. To recover a pre-import local state, use the JSON backup key or the account panel export. Cloud documents should be restored through an explicitly reviewed Firestore operation; this client never performs destructive bulk deletion.
