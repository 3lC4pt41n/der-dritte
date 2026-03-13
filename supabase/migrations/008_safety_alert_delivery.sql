-- ============================================================
-- DER DRITTE – Migration 008: Safety alert delivery tracking
-- Adds operational delivery state for outbound safety alerts.
-- ============================================================

alter table public.safety_incidents
  add column if not exists alert_status text not null default 'pending';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'safety_incidents_alert_status_check'
  ) then
    alter table public.safety_incidents
      add constraint safety_incidents_alert_status_check
      check (alert_status in ('pending', 'skipped', 'sent', 'failed'));
  end if;
end
$$;

alter table public.safety_incidents
  add column if not exists alert_attempted_at timestamptz;

alter table public.safety_incidents
  add column if not exists alert_response_code integer;

alter table public.safety_incidents
  add column if not exists alert_error text;

create index if not exists idx_safety_incidents_alert_status_created
  on public.safety_incidents (alert_status, created_at desc);
