-- PostgreSQL/Supabase reference schema. Use a migration tool in production.
-- Clinical catalog seeds and business rules intentionally live in separate reviewed migrations.

create extension if not exists pgcrypto;
create schema if not exists private;

create type public.tenant_kind as enum ('personal', 'family', 'organization');
create type public.member_role as enum ('owner', 'admin', 'clinician', 'caregiver', 'member', 'viewer');
create type public.record_status as enum ('draft', 'active', 'inactive', 'rejected', 'archived');
create type public.ingestion_status as enum (
  'created', 'uploaded', 'scanning', 'extracting', 'validating',
  'needs_review', 'rejected', 'approved', 'persisted', 'source_deleted', 'failed'
);
create type public.data_source as enum ('manual', 'ai_vision', 'ai_vision_user_confirmed', 'device_api', 'lab_import');
create type public.interaction_severity as enum ('minor', 'moderate', 'major', 'contraindicated');

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  kind public.tenant_kind not null default 'personal',
  name text not null check (char_length(name) between 1 and 120),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tenant_members (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
create index tenant_members_user_idx on public.tenant_members(user_id, tenant_id) where active;

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  birth_date date,
  biological_sex_code text,
  timezone text not null default 'UTC',
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id)
);
create index subjects_tenant_idx on public.subjects(tenant_id, status);

create table public.subject_access (
  tenant_id uuid not null,
  subject_id uuid not null,
  user_id uuid not null,
  can_read boolean not null default true,
  can_write boolean not null default false,
  can_manage boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (tenant_id, subject_id, user_id),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  foreign key (tenant_id, user_id) references public.tenant_members(tenant_id, user_id) on delete cascade
);
create index subject_access_user_idx on public.subject_access(user_id, tenant_id, subject_id);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  granted_by_user_id uuid not null references auth.users(id),
  purpose_code text not null,
  notice_version text not null,
  legal_basis_code text,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade
);
create index consents_subject_idx on public.consents(tenant_id, subject_id, purpose_code, granted_at desc);

create table public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  subject_id uuid,
  requested_by_user_id uuid not null references auth.users(id),
  purpose_code text not null,
  status public.ingestion_status not null default 'created',
  idempotency_key text not null,
  schema_version text not null,
  risk_score numeric(5,4) check (risk_score between 0 and 1),
  decision_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  unique (tenant_id, idempotency_key),
  unique (tenant_id, id)
);
create index ingestion_jobs_tenant_status_idx on public.ingestion_jobs(tenant_id, status, created_at);

create table public.source_assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  ingestion_job_id uuid not null,
  storage_bucket text not null,
  storage_key text not null,
  original_name_sanitized text,
  detected_mime text,
  byte_size bigint not null check (byte_size >= 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  scan_result text,
  retention_until timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, ingestion_job_id) references public.ingestion_jobs(tenant_id, id) on delete cascade,
  unique (tenant_id, storage_bucket, storage_key)
);
create index source_assets_job_idx on public.source_assets(tenant_id, ingestion_job_id);

create table public.protocols (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  kind text not null,
  name text not null check (char_length(name) between 3 and 120),
  created_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (tenant_id, id)
);
create index protocols_tenant_kind_idx on public.protocols(tenant_id, kind);

create table public.protocol_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  protocol_id uuid not null,
  version integer not null check (version > 0),
  status public.record_status not null default 'draft',
  schema_version text not null,
  canonical_payload jsonb not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  source_ingestion_job_id uuid,
  approved_by_user_id uuid references auth.users(id),
  approved_at timestamptz,
  valid_from timestamptz,
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, protocol_id) references public.protocols(tenant_id, id) on delete cascade,
  foreign key (tenant_id, source_ingestion_job_id) references public.ingestion_jobs(tenant_id, id),
  unique (tenant_id, protocol_id, version),
  unique (tenant_id, id),
  check ((status <> 'active') or (approved_by_user_id is not null and approved_at is not null))
);
create index protocol_versions_lookup_idx on public.protocol_versions(tenant_id, protocol_id, status, version desc);

create table public.pipeline_definitions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  name text not null,
  version integer not null check (version > 0),
  status public.record_status not null default 'draft',
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  unique (tenant_id, subject_id, version),
  unique (tenant_id, id)
);

create table public.pipeline_slots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  pipeline_id uuid not null,
  position integer not null check (position >= 0),
  slot_kind text not null,
  protocol_version_id uuid not null,
  enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  foreign key (tenant_id, pipeline_id) references public.pipeline_definitions(tenant_id, id) on delete cascade,
  foreign key (tenant_id, protocol_version_id) references public.protocol_versions(tenant_id, id),
  unique (tenant_id, pipeline_id, position)
);

create table public.observation_definitions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_.-]{2,79}$'),
  display_name text not null,
  category text not null,
  loinc_code text,
  canonical_unit text,
  value_type text not null check (value_type in ('numeric', 'text', 'coded', 'boolean')),
  plausible_min numeric,
  plausible_max numeric,
  active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  check (plausible_min is null or plausible_max is null or plausible_min <= plausible_max)
);

create table public.observation_panels (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  panel_code text not null,
  effective_at timestamptz not null,
  source public.data_source not null,
  ingestion_job_id uuid,
  provider_label text,
  device_label text,
  status public.record_status not null default 'active',
  recorded_at timestamptz not null default now(),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  foreign key (tenant_id, ingestion_job_id) references public.ingestion_jobs(tenant_id, id),
  unique (tenant_id, id)
);
create index observation_panels_subject_time_idx on public.observation_panels(tenant_id, subject_id, effective_at desc);

create table public.observations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  panel_id uuid,
  definition_id uuid not null references public.observation_definitions(id),
  effective_at timestamptz not null,
  value_numeric numeric,
  value_text text,
  value_code text,
  value_boolean boolean,
  original_value_numeric numeric,
  unit text,
  original_unit text,
  reference_low numeric,
  reference_high numeric,
  reference_text text,
  source public.data_source not null,
  confidence numeric(5,4) check (confidence between 0 and 1),
  needs_confirmation boolean not null default false,
  supersedes_id uuid references public.observations(id),
  recorded_at timestamptz not null default now(),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  foreign key (tenant_id, panel_id) references public.observation_panels(tenant_id, id) on delete cascade,
  check (num_nonnulls(value_numeric, value_text, value_code, value_boolean) = 1),
  check (reference_low is null or reference_high is null or reference_low <= reference_high)
);
create index observations_timeline_idx on public.observations(tenant_id, subject_id, definition_id, effective_at desc);

create table public.symptom_definitions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  display_name text not null,
  scale_min smallint not null default 0,
  scale_max smallint not null default 10,
  active boolean not null default true,
  check (scale_min < scale_max)
);

create table public.symptom_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  symptom_definition_id uuid not null references public.symptom_definitions(id),
  severity smallint not null,
  effective_at timestamptz not null,
  notes text,
  recorded_at timestamptz not null default now(),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade
);
create index symptom_logs_timeline_idx on public.symptom_logs(tenant_id, subject_id, effective_at desc);

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  display_name text not null,
  kind text not null check (kind in ('drug', 'botanical', 'nutrient', 'food', 'other')),
  normalized_identifiers jsonb not null default '{}'::jsonb,
  active boolean not null default true
);

create table public.subject_medications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  ingredient_id uuid references public.ingredients(id),
  declared_name text not null,
  normalization_status text not null check (normalization_status in ('pending', 'confirmed', 'ambiguous', 'rejected')),
  dose numeric,
  dose_unit text,
  route_code text,
  frequency_code text,
  starts_on date,
  ends_on date,
  recorded_at timestamptz not null default now(),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  check (ends_on is null or starts_on is null or starts_on <= ends_on)
);
create index subject_medications_active_idx on public.subject_medications(tenant_id, subject_id, starts_on, ends_on);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  left_ingredient_id uuid not null references public.ingredients(id),
  right_ingredient_id uuid not null references public.ingredients(id),
  severity public.interaction_severity not null,
  mechanism text,
  recommended_action text not null,
  evidence_source_ids jsonb not null default '[]'::jsonb,
  reviewed_at timestamptz not null,
  valid_until timestamptz,
  active boolean not null default true,
  check (left_ingredient_id <> right_ingredient_id),
  unique (left_ingredient_id, right_ingredient_id)
);

create table public.consultation_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  pipeline_id uuid not null,
  context_snapshot jsonb not null,
  context_sha256 text not null check (context_sha256 ~ '^[0-9a-f]{64}$'),
  model_registry_id text,
  prompt_version text,
  output_payload jsonb,
  safety_status text not null check (safety_status in ('pending', 'safe', 'needs_review', 'blocked', 'failed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  foreign key (tenant_id, pipeline_id) references public.pipeline_definitions(tenant_id, id),
  unique (tenant_id, id)
);
create index consultation_runs_subject_idx on public.consultation_runs(tenant_id, subject_id, started_at desc);
create unique index one_active_pipeline_per_subject_idx
  on public.pipeline_definitions(tenant_id, subject_id) where status = 'active';

create table public.daily_scripts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  subject_id uuid not null,
  consultation_run_id uuid not null,
  script_date date not null,
  status text not null check (status in ('draft', 'safe', 'needs_review', 'blocked')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, subject_id) references public.subjects(tenant_id, id) on delete cascade,
  foreign key (tenant_id, consultation_run_id) references public.consultation_runs(tenant_id, id),
  unique (tenant_id, subject_id, script_date)
);

create table private.audit_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  tenant_id uuid,
  subject_id uuid,
  actor_user_id uuid,
  actor_type text not null,
  action text not null,
  resource_type text not null,
  resource_id text,
  decision text,
  trace_id text,
  metadata_redacted jsonb not null default '{}'::jsonb
);
create index audit_events_tenant_time_idx on private.audit_events(tenant_id, occurred_at desc);

-- Authorization helpers run with a fixed search_path and are not exposed for arbitrary execution.
create or replace function private.is_tenant_member(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $$
  select exists (
    select 1 from public.tenant_members tm
    where tm.tenant_id = target_tenant_id
      and tm.user_id = auth.uid()
      and tm.active
  );
$$;

create or replace function private.can_manage_tenant(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $$
  select exists (
    select 1 from public.tenant_members tm
    where tm.tenant_id = target_tenant_id
      and tm.user_id = auth.uid()
      and tm.active
      and tm.role in ('owner', 'admin')
  );
$$;

create or replace function private.can_access_subject(target_tenant_id uuid, target_subject_id uuid, write_required boolean default false)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $$
  select exists (
    select 1
    from public.tenant_members tm
    join public.subject_access sa
      on sa.tenant_id = tm.tenant_id and sa.user_id = tm.user_id
    where tm.tenant_id = target_tenant_id
      and tm.user_id = auth.uid()
      and tm.active
      and sa.subject_id = target_subject_id
      and sa.can_read
      and (not write_required or sa.can_write)
  ) or exists (
    select 1 from public.tenant_members tm
    where tm.tenant_id = target_tenant_id
      and tm.user_id = auth.uid()
      and tm.active
      and tm.role in ('owner', 'admin')
  );
$$;

revoke all on function private.is_tenant_member(uuid) from public;
revoke all on function private.can_manage_tenant(uuid) from public;
revoke all on function private.can_access_subject(uuid, uuid, boolean) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_tenant_member(uuid) to authenticated;
grant execute on function private.can_manage_tenant(uuid) to authenticated;
grant execute on function private.can_access_subject(uuid, uuid, boolean) to authenticated;

-- RLS is deliberately enabled and forced on tenant/clinical tables.
alter table public.tenants enable row level security;
alter table public.tenants force row level security;
alter table public.tenant_members enable row level security;
alter table public.tenant_members force row level security;
alter table public.subjects enable row level security;
alter table public.subjects force row level security;
alter table public.subject_access enable row level security;
alter table public.subject_access force row level security;
alter table public.consents enable row level security;
alter table public.consents force row level security;
alter table public.ingestion_jobs enable row level security;
alter table public.ingestion_jobs force row level security;
alter table public.source_assets enable row level security;
alter table public.source_assets force row level security;
alter table public.protocols enable row level security;
alter table public.protocols force row level security;
alter table public.protocol_versions enable row level security;
alter table public.protocol_versions force row level security;
alter table public.pipeline_definitions enable row level security;
alter table public.pipeline_definitions force row level security;
alter table public.pipeline_slots enable row level security;
alter table public.pipeline_slots force row level security;
alter table public.observation_panels enable row level security;
alter table public.observation_panels force row level security;
alter table public.observations enable row level security;
alter table public.observations force row level security;
alter table public.symptom_logs enable row level security;
alter table public.symptom_logs force row level security;
alter table public.subject_medications enable row level security;
alter table public.subject_medications force row level security;
alter table public.consultation_runs enable row level security;
alter table public.consultation_runs force row level security;
alter table public.daily_scripts enable row level security;
alter table public.daily_scripts force row level security;

create policy tenants_read on public.tenants for select to authenticated
  using (private.is_tenant_member(id));
create policy tenant_members_read on public.tenant_members for select to authenticated
  using (private.is_tenant_member(tenant_id));
create policy subjects_read on public.subjects for select to authenticated
  using (private.can_access_subject(tenant_id, id, false));
create policy subjects_write on public.subjects for update to authenticated
  using (private.can_access_subject(tenant_id, id, true))
  with check (private.can_access_subject(tenant_id, id, true));
create policy subject_access_read on public.subject_access for select to authenticated
  using (private.is_tenant_member(tenant_id));

create policy consents_subject_access on public.consents for all to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false))
  with check (private.can_access_subject(tenant_id, subject_id, true));
create policy ingestion_jobs_subject_access on public.ingestion_jobs for all to authenticated
  using (private.is_tenant_member(tenant_id) and (subject_id is null or private.can_access_subject(tenant_id, subject_id, false)))
  with check (private.is_tenant_member(tenant_id) and (subject_id is null or private.can_access_subject(tenant_id, subject_id, true)));
create policy source_assets_tenant_access on public.source_assets for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
create policy protocols_read on public.protocols for select to authenticated
  using (private.is_tenant_member(tenant_id));
create policy protocols_manage on public.protocols for all to authenticated
  using (private.can_manage_tenant(tenant_id))
  with check (private.can_manage_tenant(tenant_id));
create policy protocol_versions_read on public.protocol_versions for select to authenticated
  using (private.is_tenant_member(tenant_id));
create policy protocol_versions_manage on public.protocol_versions for all to authenticated
  using (private.can_manage_tenant(tenant_id))
  with check (private.can_manage_tenant(tenant_id));
create policy pipelines_subject_access on public.pipeline_definitions for all to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false))
  with check (private.can_access_subject(tenant_id, subject_id, true));
create policy pipeline_slots_tenant_access on public.pipeline_slots for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
create policy observation_panels_subject_access on public.observation_panels for all to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false))
  with check (private.can_access_subject(tenant_id, subject_id, true));
create policy observations_subject_access on public.observations for all to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false))
  with check (private.can_access_subject(tenant_id, subject_id, true));
create policy symptom_logs_subject_access on public.symptom_logs for all to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false))
  with check (private.can_access_subject(tenant_id, subject_id, true));
create policy medications_subject_access on public.subject_medications for all to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false))
  with check (private.can_access_subject(tenant_id, subject_id, true));
create policy consultation_runs_subject_access on public.consultation_runs for select to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false));
create policy daily_scripts_subject_access on public.daily_scripts for select to authenticated
  using (private.can_access_subject(tenant_id, subject_id, false));

-- Catalog tables are read-only to authenticated clients. Writes belong to reviewed server migrations.
grant select on public.observation_definitions, public.symptom_definitions, public.ingredients, public.interactions to authenticated;

comment on schema private is 'Never expose this schema through the Data API.';
comment on table public.observations is 'Atomic, provenance-aware measurements inspired by FHIR Observation; not diagnoses.';
comment on column public.protocol_versions.canonical_payload is 'Validated data only. Never execute as SQL, code, template, or system prompt.';
