# Der Dritte - HANDOFF

Last updated: 2026-03-17

## Purpose

This handoff documents the implemented three-stage room architecture and structured GFK essence cards, including routing, visibility, realtime behavior, and legacy compatibility.

## Stack

- Frontend: React Native / Expo, TypeScript
- Backend: Supabase Postgres + RLS + Realtime
- AI orchestration: Supabase Edge Function `supabase/functions/mediate/`
- Locales: `de`, `en`, `es`, `fr`, `it`, `ru`

## Room State Machine

### Statuses

- `waiting`
- `private_phase`
- `ready_phase`
- `shared_active`
- `active` (legacy)
- `paused`
- `closed`

### Transition Logic

| From                    | To                                                                  | Trigger                                                   |
| ----------------------- | ------------------------------------------------------------------- | --------------------------------------------------------- |
| `waiting`               | `private_phase`                                                     | `join_room_by_code()`                                     |
| `private_phase`         | `ready_phase`                                                       | readiness trigger when both participants are ready        |
| `ready_phase`           | `private_phase`                                                     | readiness trigger when one participant retracts readiness |
| `ready_phase`           | `shared_active`                                                     | `activate_shared_room()`                                  |
| active-like             | `paused`                                                            | `pause_room()`                                            |
| `paused`                | previous state (or `private_phase` when previous was `ready_phase`) | `resume_room()`                                           |
| any active/shared state | `closed`                                                            | existing close flow                                       |

Relevant SQL:

- `supabase/migrations/20260317120000_three_stage_rooms.sql`
- `supabase/migrations/20260317120002_pause_resume_rooms.sql`
- `supabase/migrations/20260317120003_readiness_room_touch.sql`

## Thread Lifecycle

| Thread      | Created when                | Implementation                      |
| ----------- | --------------------------- | ----------------------------------- |
| `private_a` | room creation               | trigger `on_room_created_private_a` |
| `private_b` | participant B joins         | `join_room_by_code()` RPC           |
| `shared`    | room enters `shared_active` | trigger `on_room_shared_active`     |

Legacy note:

- Old rooms with status `active` may already contain all three threads from the old trigger era.

## Prompt Routing Matrix (`/mediate`)

Source:

- `supabase/functions/mediate/routing.ts`

### Main matrix

| room.status                  | scope   | selected mode                           |
| ---------------------------- | ------- | --------------------------------------- |
| `waiting`                    | private | `PRIVATE_INTAKE`                        |
| `private_phase`              | private | `PRIVATE_PREPARE_SHARED`                |
| `ready_phase`                | private | `PRIVATE_PREPARE_SHARED`                |
| `shared_active`              | private | `PRIVATE_PREPARE_SHARED`                |
| `active`                     | private | `PRIVATE_PREPARE_SHARED`                |
| `shared_active`              | shared  | `SHARED_BRIDGE` or `DEESCALATE_REWRITE` |
| `active`                     | shared  | `SHARED_BRIDGE` or `DEESCALATE_REWRITE` |
| not `shared_active`/`active` | shared  | `409`                                   |
| `paused` or `closed`         | any     | `403`                                   |

### Additional actions

- `bootstrap_private`: idempotent first mediator greeting in private threads.
- `generate_essence`: manual structured essence generation (`trigger_phase = 'manual'`).
- `translate`: shared-only translation endpoint (backend still available).

Relevant files:

- `supabase/functions/mediate/index.ts`
- `supabase/functions/mediate/prompts/private.ts`
- `supabase/functions/mediate/prompts/shared.ts`
- `supabase/functions/mediate/essence-generator.ts`
- `supabase/functions/mediate/middleware.ts`

## GFK Essence Cards

### Base table

- `essence_cards`
- Trigger phases: `after_private`, `after_shared`, `manual`

### Read model for clients

- `essence_cards_view` (security-definer style read path)
- helper: `is_person_a(room_id)`

Migration:

- `supabase/migrations/20260317120001_essence_cards.sql`

### Visibility matrix in `essence_cards_view`

| Field in view   | Participant A sees            | Participant B sees            |
| --------------- | ----------------------------- | ----------------------------- |
| `observation`   | `observation_person_a_lang`   | `observation_person_b_lang`   |
| `my_feelings`   | `feelings_person_a`           | `feelings_person_b`           |
| `my_needs`      | `needs_person_a`              | `needs_person_b`              |
| `common_ground` | `common_ground_person_a_lang` | `common_ground_person_b_lang` |
| `next_step`     | `next_step_person_a_lang`     | `next_step_person_b_lang`     |

Security model:

- no direct authenticated access expected on base table
- UI reads through `essence_cards_view`
- writes to base table happen from backend/service context

## Frontend Behavior

### Private room

- Person A can write immediately in `waiting` (no waiting lock).
- `ReadinessCard` is rendered in private room for `waiting`, `private_phase`, `ready_phase`.
- Private bootstrap greeting is requested once on empty thread.
- Manual essence CTA is available.

File:

- `src/screens/PrivateRoomScreen.tsx`

### Shared room

- Mediator-led rendering: own user messages + mediator messages only.
- Foreign raw user messages are hidden.
- Translation helper mediator messages are hidden in UI.
- Manual essence CTA is available.

File:

- `src/screens/SharedRoomScreen.tsx`

### Timeline

- Unified timeline for legacy essences and structured GFK cards.
- Displays localized phase tags for `after_private`, `after_shared`, `manual`.

File:

- `src/screens/EssenceTimelineScreen.tsx`

## Realtime Surfaces

- room status updates: `rooms` table subscriptions
- chat messages: thread-scoped `messages` subscription
- readiness reliability: readiness RPC touches `rooms.updated_at` for consistent status refresh
- essence updates: subscribe on `essences` + `essence_cards` and refetch view for filtered data

Key files:

- `src/hooks/useChatRoom.ts`
- `src/screens/PrivateRoomScreen.tsx`
- `src/lib/db/essences.ts`
- `supabase/migrations/20260317120003_readiness_room_touch.sql`

## i18n Notes

- New manual essence keys were added in all 6 locales:
  - `chat.manualEssenceCta`
  - `chat.manualEssenceLoading`
  - `chat.manualEssenceTitle`
  - `chat.manualEssenceQueued`
- Timeline phase labels were added in all locales:
  - `essence.phasePrivate`
  - `essence.phaseShared`
  - `essence.phaseManual`

## Legacy Compatibility

- `active` status remains supported in routing and UI read-only logic.
- Legacy `essences` remain readable and appear together with `essence_cards` in timeline.
- Old room paths continue to work while new three-stage statuses are used for new flow.

## Migration Safety Notes

- `20260317120004_greeting_and_cleanup.sql` is cleanup-only and removes obsolete legacy trigger/functions.
- Historical greeting seeding is now handled by Edge Function action `bootstrap_private`, not SQL RPC.

## Quick Verification Checklist

1. Create room as A -> `private_a` exists, A can send in `waiting`.
2. Open private thread empty -> first mediator greeting appears once.
3. B joins -> room enters `private_phase`, `private_b` exists.
4. Toggle readiness A/B -> status transitions between `private_phase` and `ready_phase`.
5. Activate shared -> status `shared_active`, `shared` thread exists.
6. Request manual essence from private/shared -> new card appears with `trigger_phase = manual`.
7. Timeline shows legacy + GFK mixed, including localized manual phase tag.
