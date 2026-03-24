begin;

create extension if not exists pgtap;

select plan(18);

-- ── 1. ENUM-Typen ──

select has_type('public', 'user_memory_kind', 'user_memory_kind enum exists');
select enum_has_labels(
  'public',
  'user_memory_kind',
  array['conflict_pattern', 'emotional_signature', 'communication_style', 'growth_moment', 'safety_profile'],
  'user_memory_kind contains all expected labels'
);

select has_type('public', 'dyad_memory_kind', 'dyad_memory_kind enum exists');
select enum_has_labels(
  'public',
  'dyad_memory_kind',
  array['recurring_topic', 'interaction_pattern', 'breakthrough', 'shared_need', 'resolution_strategy'],
  'dyad_memory_kind contains all expected labels'
);

-- ── 2. user_memory Tabelle ──

select has_table('public', 'user_memory', 'user_memory table exists');
select has_column('public', 'user_memory', 'user_id', 'user_memory has user_id');
select has_column('public', 'user_memory', 'kind', 'user_memory has kind');
select has_column('public', 'user_memory', 'content', 'user_memory has content');
select has_column('public', 'user_memory', 'confidence', 'user_memory has confidence');
select has_column('public', 'user_memory', 'expires_at', 'user_memory has expires_at');
select has_index('public', 'user_memory', 'idx_user_memory_user_kind', 'user_memory has user_kind index');

-- ── 3. dyad_memory Tabelle ──

select has_table('public', 'dyad_memory', 'dyad_memory table exists');
select has_column('public', 'dyad_memory', 'visible_to', 'dyad_memory has visible_to');
select has_column('public', 'dyad_memory', 'asymmetry_context', 'dyad_memory has asymmetry_context');
select has_index('public', 'dyad_memory', 'idx_dyad_memory_pair', 'dyad_memory has pair index');

-- ── 4. Consent-Felder auf profiles ──

select has_column('public', 'profiles', 'memory_consent', 'profiles has memory_consent');
select has_column('public', 'profiles', 'safety_memory_objection', 'profiles has safety_memory_objection');

-- ── 5. Lösch-RPC ──

select has_function('public', 'delete_user_memory', array['uuid'], 'delete_user_memory(uuid) exists');

select * from finish();

rollback;
