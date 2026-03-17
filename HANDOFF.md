# Der Dritte – Developer Handoff

## Quick Start

**Der Dritte** is a React Native + Expo mobile app with a Supabase backend. It implements AI-mediated conflict resolution using Gewaltfreie Kommunikation (GFK/NVC) principles.

- **Frontend:** React Native (Expo) with React Navigation
- **Backend:** Supabase (PostgreSQL + Edge Functions)
- **AI:** Claude (via edge function `/mediate`)
- **Languages:** German, English, Spanish, French, Italian, Russian

---

## Architecture Overview

### Core Components

```
┌─────────────────────────────────────────────┐
│  React Native App (Expo)                    │
│  - Screens: Auth, Home, RoomSetup, etc.    │
│  - Components: Message threads, essence cards
│  - Hooks: useRoom, useMediationResponse      │
└──────────────┬──────────────────────────────┘
               │ HTTPS
               ▼
┌─────────────────────────────────────────────┐
│  Supabase                                   │
│  - PostgreSQL (rooms, threads, messages)    │
│  - Auth (magic link, OAuth)                 │
│  - Realtime pub/sub for threads & essences │
│  - Edge Functions (mediate, send-auth-email)│
│  - Column-level security via views          │
└─────────────────────────────────────────────┘
```

### Key Design Patterns

1. **Security-Definer Views:** Complex queries use PostgreSQL security-definer views to bypass RLS recursion and enforce column-level visibility (e.g., each person sees only their own feelings/needs in essence cards).

2. **Thread-Scoped Messages:** Every message belongs to a thread with a scope (`private_a`, `private_b`, or `shared`). Threads are created automatically by triggers when rooms transition states.

3. **Edge Function Router:** `/mediate` is the single orchestrator endpoint. It routes requests based on room status × thread scope to determine the mediation mode (PRIVATE_CLARIFY, SHARED_BRIDGE, DEESCALATE_REWRITE, GREETING).

---

## Room State Machine

### States & Transitions

```
         [Room Created]
               ↓
         [waiting] ← Only Person A present
               ↓
    Person B joins (join_room_by_code)
               ↓
         [private_phase] ← Both in separate private threads
               ↓
    Both mark ready_for_shared_room = true
               ↓
      [ready_phase] ← Trigger auto-transitions
               ↓
    activate_shared_room() called (either participant)
               ↓
      [shared_active] ← Shared thread created, mediation begins
               ↓
          [closed] ← End conversation

Any state → [paused] (pause_room) → Previous state (resume_room)
```

### Thread Creation

| Trigger                                    | Scope       | When                                       |
| ------------------------------------------ | ----------- | ------------------------------------------ |
| `CREATE TRIGGER on_room_created_private_a` | `private_a` | Room status = `waiting`                    |
| `join_room_by_code()` RPC                  | `private_b` | Person B joins                             |
| `CREATE TRIGGER on_room_shared_active`     | `shared`    | Room status transitions to `shared_active` |

---

## Prompt Routing Matrix

The `/mediate` edge function determines the mediation mode by matching room status + thread scope:

| Room Status       | Thread Scope               | Mediation Mode                          | Behavior                                                       |
| ----------------- | -------------------------- | --------------------------------------- | -------------------------------------------------------------- |
| `private_phase`   | `private_a` or `private_b` | `PRIVATE_CLARIFY`                       | Help person clarify thoughts, feelings, needs (monologue mode) |
| `ready_phase`     | `private_a` or `private_b` | `PRIVATE_CLARIFY`                       | Continue private clarification until activation                |
| `shared_active`   | `private_a` or `private_b` | `PRIVATE_CLARIFY`                       | Allow late additions to private threads                        |
| `shared_active`   | `shared`                   | `SHARED_BRIDGE` or `DEESCALATE_REWRITE` | Mediate dialogue between both people                           |
| `active` (legacy) | `shared`                   | `SHARED_BRIDGE` or `DEESCALATE_REWRITE` | Support old rooms                                              |
| Any               | `shared`                   | 409 Conflict                            | Room must be `shared_active` first                             |
| `closed`          | Any                        | 403 Forbidden                           | Room conversation ended                                        |
| `paused`          | Any                        | Read-only                               | No new mediation, historical read allowed                      |

---

## GFK Essence Cards

### 5-Layer Structure

Essence cards capture mediation progress using Gewaltfreie Kommunikation principles:

1. **Observation** — Factual, judgment-free description of the situation (shared, both languages)
2. **Feelings** — Emotional response (individual, hidden from other person)
3. **Needs** — Underlying needs/values (individual, hidden from other person)
4. **Common Ground** — Shared understanding or areas of agreement (shared, both languages)
5. **Next Step** — Suggested action(s) forward (shared, both languages)

### Visibility & Bilingual Support

Each person sees:

- **Observation**: Their language version
- **My Feelings**: Only their own, only when they are the observer
- **My Needs**: Only their own, only when they are the observer
- **Common Ground**: Their language version
- **Next Step**: Their language version

**Visibility enforced by:** `essence_cards_view` (security-definer view) + `is_person_a()` helper function.

### Trigger Phases

| Phase           | When Triggered                           | Frequency     |
| --------------- | ---------------------------------------- | ------------- |
| `after_private` | After both people complete private phase | Once per room |
| `after_shared`  | After shared mediation ends              | Once per room |
| `manual`        | Moderator creates on demand              | N/A           |

---

## Key Files by Category

### Screens (UI entry points)

| File                                    | Purpose                                       |
| --------------------------------------- | --------------------------------------------- |
| `src/screens/AuthScreen.tsx`            | Magic link / OAuth signup/login               |
| `src/screens/HomeScreen.tsx`            | Main dashboard, room list                     |
| `src/screens/RoomSetupScreen.tsx`       | Create new room, generate invite code         |
| `src/screens/JoinRoomScreen.tsx`        | Join room via invite code                     |
| `src/screens/RoomOverviewScreen.tsx`    | Room status, participant info                 |
| `src/screens/PrivateRoomScreen.tsx`     | Message thread for `private_a` or `private_b` |
| `src/screens/SharedRoomScreen.tsx`      | Mediated dialogue for `shared` thread         |
| `src/screens/EssenceTimelineScreen.tsx` | View essence card history                     |

### Components

| File                                     | Purpose                                             |
| ---------------------------------------- | --------------------------------------------------- |
| `src/components/ReadinessCard.tsx`       | Toggle ready status (both private and ready phases) |
| `src/components/EssenceCard.tsx`         | Display 5-layer GFK card                            |
| `src/components/ScreenErrorBoundary.tsx` | Catch render errors                                 |

### Navigation

| File                              | Purpose                                        |
| --------------------------------- | ---------------------------------------------- |
| `src/navigation/AppNavigator.tsx` | Root stack navigator, deep linking, auth state |

### Types

| File                 | Purpose                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| `src/types/index.ts` | All TypeScript interfaces (Room, Message, Essence, etc.) + MediationMode enum |

### Edge Functions

| File                                  | Purpose                                                                |
| ------------------------------------- | ---------------------------------------------------------------------- |
| `supabase/functions/mediate/index.ts` | Main router: validates auth, routes to mode handler, manages LLM calls |
| `supabase/functions/_shared/`         | Shared utilities (CORS, Sentry, types)                                 |
| `supabase/functions/send-auth-email/` | Send email verification links                                          |
| `supabase/functions/delete-account/`  | Account deletion cleanup                                               |

### Migrations

| File                                                       | Purpose                                                              |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| `supabase/migrations/20260317120000_three_stage_rooms.sql` | Room state machine, readiness flags, triggers, security-definer view |
| `supabase/migrations/20260317120001_essence_cards.sql`     | GFK essence cards + column-level view                                |

---

## Database Objects

### Tables

| Table               | Rows          | Purpose                                                    |
| ------------------- | ------------- | ---------------------------------------------------------- |
| `profiles`          | 1 per user    | Display name, avatar, language preference                  |
| `rooms`             | 1 per session | Status, invite code, created_by                            |
| `room_participants` | 2 per room    | user_id, role (`participant_a`/`b`), ready_for_shared_room |
| `threads`           | 3 per room    | room_id, scope (`private_a`/`b`/`shared`)                  |
| `messages`          | N             | thread_id, sender_type (`user`/`mediator`), content        |
| `essence_cards`     | N             | room_id, trigger_phase, 5-layer GFK structure              |

### Views (Security-Definer)

| View                 | Scope         | Purpose                                                   |
| -------------------- | ------------- | --------------------------------------------------------- |
| `room_state_view`    | Authenticated | See own + partner readiness & status (no RLS recursion)   |
| `essence_cards_view` | Authenticated | Column-level filtering: show only your own feelings/needs |

### Functions (RPCs)

| Function                                    | Auth | Purpose                                                                    |
| ------------------------------------------- | ---- | -------------------------------------------------------------------------- |
| `join_room_by_code(code)`                   | Auth | Add as participant_b, create private_b thread, transition to private_phase |
| `set_ready_for_shared_room(room_id, ready)` | Auth | Toggle readiness, trigger auto-transition to ready_phase if both ready     |
| `activate_shared_room(room_id)`             | Auth | Transition ready_phase → shared_active (creates shared thread)             |
| `pause_room(room_id)`                       | Auth | Pause any active room                                                      |
| `resume_room(room_id)`                      | Auth | Resume from paused state                                                   |

### Triggers

| Trigger                     | On Event                    | Action                                                                                    |
| --------------------------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| `on_room_created_private_a` | INSERT on rooms             | Create private_a thread                                                                   |
| `on_readiness_change`       | UPDATE on room_participants | Auto-transition to ready_phase if both ready; revert to private_phase if anyone unreadies |
| `on_room_shared_active`     | UPDATE on rooms             | Create shared thread                                                                      |

---

## Development Commands

### Local Development

```bash
npm start              # Start Expo dev server
npm run android       # Run on Android simulator/device
npm run ios          # Run on iOS simulator
npm run web          # Run in web browser (testing only)
```

### Linting & Formatting

```bash
npm run lint         # Run ESLint (strict, no warnings)
npm run lint:fix     # Auto-fix ESLint issues
npm run format       # Format code with Prettier
npm run format:check # Check if code is formatted
npm run typecheck    # TypeScript type check
```

### Testing

```bash
npm run test:db:security  # Run Supabase security RLS checks
npm run test:edge        # Check edge function syntax
npm run test:unit        # Run unit tests (Node.js)
npm run test:e2e         # Run end-to-end tests (Maestro)
npm run test:e2e:headless # E2E in headless mode
```

### Edge Function Deployment

```bash
# Deploy a single function
supabase functions deploy mediate

# Deploy all functions
supabase functions deploy

# Local testing
supabase functions serve
```

### Database Migrations

```bash
# Create a new migration
supabase migration new <name>

# Apply migrations locally
supabase db reset  # Reset local DB and run all migrations

# Push to production
supabase db push
```

---

## Security Model

### RLS (Row-Level Security)

- `rooms`, `room_participants`, `threads`: Standard RLS policies (users see only their own rooms)
- `messages`: Policy scoped to room_participants (users see only messages in rooms they joined)
- `essence_cards`: No RLS (only accessible via security-definer `essence_cards_view`)

### Column-Level Visibility

- **Essence cards**: `is_person_a()` security-definer function determines whether to show Person A or Person B fields
- **Room state**: `room_state_view` security-definer view hides unreadiness changes from non-participants

### Auth

- Magic link (email) + OAuth (Google, Apple)
- Supabase JWT stored in app
- Edge functions validate `auth.uid()` for all requests

---

## Deployment Checklist

1. **Database**: Run all migrations (`supabase db push`)
2. **Edge Functions**: Deploy via `supabase functions deploy`
3. **App Build**: Run `npm run build:check` and validate for both platforms
4. **Environment**: Update `.env` with production Supabase URL + anon key
5. **Testing**: Run `npm run test:db:security` and `npm run test:e2e` before release

---

## Common Debugging

**Message not appearing?**

- Check thread scope matches room status
- Verify user is in `room_participants` for that room
- Check Realtime subscriptions are active (`useEffect` with supabase.channel())

**Essence card not visible?**

- Run `SELECT is_person_a(room_id)` to verify role detection
- Check `essence_cards_view` SELECT (not direct table access)

**Room won't transition?**

- Verify both participants have `ready_for_shared_room = true` for ready_phase
- Check room status is exactly `private_phase` or `ready_phase` (not `active` or legacy)

---

## Next Steps for New Developer

1. Clone repo, install deps: `npm install`
2. Set up local Supabase: `supabase start`
3. Run migrations: `supabase db reset`
4. Start dev server: `npm start`
5. Review `/mediate` edge function to understand prompt routing
6. Test a full room lifecycle: create → join → private → ready → shared → close
7. Inspect essence cards via `essence_cards_view` to verify column-level security
