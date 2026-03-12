-- ============================================================
-- DER DRITTE – Migration 005: Post-conflict summary essence
-- Adds a dedicated shared essence for de-escalation summaries.
-- ============================================================

alter type public.essence_kind add value if not exists 'post_conflict_summary';
