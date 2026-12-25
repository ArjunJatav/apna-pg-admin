create table if not exists public.apna_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  organization text not null default '',
  phone text not null default '',
  role text not null default 'pg_owner' check (role in ('super_admin', 'pg_owner')),
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro')),
  subscription_status text not null default 'active'
    check (subscription_status in ('active', 'past_due')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.apna_properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.apna_profiles (id) on delete restrict,
  name text not null,
  city text not null,
  address text not null default '',
  description text not null default '',
  pg_type text not null default 'co_living'
    check (pg_type in ('boys', 'girls', 'co_living')),
  rules text not null default '',
  check_in_time time not null default '12:00',
  check_out_time time not null default '11:00',
  amenities text[] not null default '{}',
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  total_beds integer not null default 0 check (total_beds >= 0),
  occupied_beds integer not null default 0
    check (occupied_beds >= 0 and occupied_beds <= total_beds),
  monthly_revenue numeric(12, 2) not null default 0 check (monthly_revenue >= 0),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.apna_tenants (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.apna_properties (id) on delete restrict,
  bed_id uuid,
  name text not null,
  phone text not null,
  room_bed text not null,
  monthly_rent numeric(12, 2) not null check (monthly_rent >= 0),
  status text not null default 'active' check (status in ('upcoming', 'active', 'inactive')),
  check_in_date date not null default current_date,
  check_out_date date,
  kyc_status text not null default 'pending'
    check (kyc_status in ('verified', 'pending', 'rejected')),
  id_masked text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.apna_invoices (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.apna_properties (id) on delete restrict,
  tenant_id uuid not null references public.apna_tenants (id) on delete restrict,
  billing_month text not null,
  rent numeric(12, 2) not null default 0 check (rent >= 0),
  electricity numeric(12, 2) not null default 0 check (electricity >= 0),
  mess numeric(12, 2) not null default 0 check (mess >= 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  balance_due numeric(12, 2) not null default 0 check (balance_due >= 0),
  status text not null default 'due' check (status in ('due', 'paid', 'partial', 'overdue')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, billing_month)
);

create table if not exists public.apna_complaints (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.apna_properties (id) on delete restrict,
  tenant_id uuid references public.apna_tenants (id) on delete set null,
  title text not null,
  category text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.apna_complaints
  add column if not exists priority text not null default 'normal',
  add column if not exists assigned_staff text not null default '',
  add column if not exists photo_paths text[] not null default '{}',
  add column if not exists resolution_note text not null default '';

alter table public.apna_complaints
  drop constraint if exists apna_complaints_priority_check,
  add constraint apna_complaints_priority_check
    check (priority in ('low', 'normal', 'high', 'urgent'));

create table if not exists public.apna_whatsapp_logs (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.apna_properties (id) on delete restrict,
  recipient_phone text not null,
  template_name text not null,
  status text not null default 'sent' check (status in ('delivered', 'sent', 'failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.apna_complaint_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.apna_complaints (id) on delete cascade,
  property_id uuid not null references public.apna_properties (id) on delete cascade,
  from_status text,
  to_status text not null check (to_status in ('open', 'in_progress', 'resolved')),
  note text not null default '',
  changed_by uuid references public.apna_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists apna_complaint_history_complaint_created_idx
  on public.apna_complaint_history (complaint_id, created_at);

alter table public.apna_whatsapp_logs
  drop constraint if exists apna_whatsapp_logs_status_check,
  add constraint apna_whatsapp_logs_status_check
    check (status in ('delivered', 'read', 'sent', 'failed'));

alter table public.apna_properties
  add column if not exists address text not null default '',
  add column if not exists description text not null default '',
  add column if not exists pg_type text not null default 'co_living',
  add column if not exists rules text not null default '',
  add column if not exists check_in_time time not null default '12:00',
  add column if not exists check_out_time time not null default '11:00',
  add column if not exists amenities text[] not null default '{}',
  add column if not exists pin_code text not null default '',
  add column if not exists food_available boolean not null default false,
  add column if not exists notice_period_days integer,
  add column if not exists manager_name text not null default '',
  add column if not exists manager_phone text not null default '',
  add column if not exists photo_paths text[] not null default '{}',
  add column if not exists latitude numeric(9, 6),
  add column if not exists longitude numeric(9, 6);

alter table public.apna_properties
  drop constraint if exists apna_properties_pin_code_check,
  drop constraint if exists apna_properties_notice_period_days_check,
  add constraint apna_properties_pin_code_check
    check (pin_code = '' or pin_code ~ '^[0-9]{6}$'),
  add constraint apna_properties_notice_period_days_check
    check (notice_period_days is null or notice_period_days >= 0);

alter table public.apna_properties
  drop constraint if exists apna_properties_total_beds_check;
alter table public.apna_properties
  add constraint apna_properties_total_beds_check
  check (total_beds >= 0 and occupied_beds >= 0 and occupied_beds <= total_beds);

alter table public.apna_tenants
  add column if not exists bed_id uuid,
  add column if not exists status text not null default 'active',
  add column if not exists check_in_date date not null default current_date,
  add column if not exists check_out_date date,
  add column if not exists email text not null default '',
  add column if not exists gender text not null default '',
  add column if not exists work_or_college text not null default '',
  add column if not exists permanent_address text not null default '',
  add column if not exists emergency_contact text not null default '',
  add column if not exists deposit_amount numeric(12, 2) not null default 0,
  add column if not exists rent_due_day integer not null default 5,
  add column if not exists document_paths text[] not null default '{}',
  add column if not exists document_consent_at timestamptz,
  add column if not exists kyc_rejection_reason text not null default '',
  add column if not exists notice_date date,
  add column if not exists final_electricity_reading numeric(12, 3),
  add column if not exists checkout_dues numeric(12, 2) not null default 0,
  add column if not exists checkout_deductions numeric(12, 2) not null default 0,
  add column if not exists refund_amount numeric(12, 2) not null default 0,
  add column if not exists whatsapp_opt_in boolean not null default false,
  add column if not exists whatsapp_opt_in_at timestamptz;

alter table public.apna_tenants
  drop constraint if exists apna_tenants_status_check,
  drop constraint if exists apna_tenants_deposit_amount_check,
  drop constraint if exists apna_tenants_due_day_check,
  drop constraint if exists apna_tenants_checkout_amounts_check;
alter table public.apna_tenants
  add constraint apna_tenants_status_check
    check (status in ('upcoming', 'active', 'inactive')),
  add constraint apna_tenants_deposit_amount_check check (deposit_amount >= 0),
  add constraint apna_tenants_due_day_check check (rent_due_day between 1 and 28),
  add constraint apna_tenants_checkout_amounts_check
    check (checkout_dues >= 0 and checkout_deductions >= 0 and refund_amount >= 0);

alter table public.apna_invoices
  add column if not exists water numeric(12, 2) not null default 0,
  add column if not exists late_fee numeric(12, 2) not null default 0,
  add column if not exists discount numeric(12, 2) not null default 0,
  add column if not exists previous_balance numeric(12, 2) not null default 0,
  add column if not exists electricity_previous_reading numeric(12, 3),
  add column if not exists electricity_current_reading numeric(12, 3),
  add column if not exists electricity_unit_rate numeric(12, 4),
  add column if not exists days_stayed integer,
  add column if not exists correction_reason text not null default '',
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references public.apna_profiles (id) on delete set null;

create table if not exists public.apna_buildings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.apna_properties (id) on delete cascade,
  name text not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (property_id, name)
);

create table if not exists public.apna_floors (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.apna_buildings (id) on delete cascade,
  floor_number integer not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (building_id, floor_number)
);

create table if not exists public.apna_rooms (
  id uuid primary key default gen_random_uuid(),
  floor_id uuid not null references public.apna_floors (id) on delete cascade,
  room_number text not null,
  room_type text not null default 'double'
    check (room_type in ('single', 'double', 'triple', 'four')),
  bathroom_type text not null default 'common'
    check (bathroom_type in ('attached', 'common')),
  has_ac boolean not null default false,
  monthly_rent numeric(12, 2) not null default 0 check (monthly_rent >= 0),
  amenities text[] not null default '{}',
  sharing_capacity integer,
  deposit_amount numeric(12, 2) not null default 0,
  maintenance_status text not null default 'ready'
    check (maintenance_status in ('ready', 'maintenance')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (floor_id, room_number)
);

alter table public.apna_rooms
  add column if not exists sharing_capacity integer,
  add column if not exists deposit_amount numeric(12, 2) not null default 0;

alter table public.apna_rooms
  drop constraint if exists apna_rooms_sharing_capacity_check,
  drop constraint if exists apna_rooms_deposit_amount_check,
  add constraint apna_rooms_sharing_capacity_check
    check (sharing_capacity is null or sharing_capacity between 1 and 6),
  add constraint apna_rooms_deposit_amount_check check (deposit_amount >= 0);

create table if not exists public.apna_beds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.apna_rooms (id) on delete cascade,
  bed_number text not null,
  monthly_rent numeric(12, 2) not null default 0 check (monthly_rent >= 0),
  status text not null default 'available'
    check (status in ('available', 'reserved', 'occupied', 'maintenance')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, bed_number)
);

create or replace function public.apna_create_room_with_beds(
  p_floor_id uuid,
  p_room_number text,
  p_room_type text,
  p_bathroom_type text,
  p_has_ac boolean,
  p_monthly_rent numeric,
  p_amenities text[]
)
returns uuid
language plpgsql
set search_path = public, pg_temp
as $$
declare
  new_room_id uuid;
  bed_capacity integer;
  bed_index integer;
begin
  bed_capacity := case p_room_type
    when 'single' then 1
    when 'double' then 2
    when 'triple' then 3
    when 'four' then 4
    else null
  end;
  if bed_capacity is null then
    raise exception 'Invalid room sharing type.';
  end if;

  insert into public.apna_rooms (
    floor_id,
    room_number,
    room_type,
    bathroom_type,
    has_ac,
    monthly_rent,
    amenities
  )
  values (
    p_floor_id,
    p_room_number,
    p_room_type,
    p_bathroom_type,
    p_has_ac,
    p_monthly_rent,
    p_amenities
  )
  returning id into new_room_id;

  for bed_index in 1..bed_capacity loop
    insert into public.apna_beds (room_id, bed_number, monthly_rent)
    values (new_room_id, bed_index::text, p_monthly_rent);
  end loop;

  return new_room_id;
end;
$$;

create or replace function public.apna_create_room_with_beds(
  p_floor_id uuid,
  p_room_number text,
  p_room_type text,
  p_bathroom_type text,
  p_has_ac boolean,
  p_monthly_rent numeric,
  p_amenities text[],
  p_sharing_capacity integer,
  p_deposit_amount numeric
)
returns uuid
language plpgsql
set search_path = public, pg_temp
as $$
declare
  new_room_id uuid;
  bed_capacity integer;
  bed_index integer;
begin
  bed_capacity := coalesce(p_sharing_capacity, case p_room_type
    when 'single' then 1
    when 'double' then 2
    when 'triple' then 3
    when 'four' then 4
    else null
  end);
  if bed_capacity is null or bed_capacity not between 1 and 6 then
    raise exception 'Room sharing capacity must be between 1 and 6.';
  end if;
  if p_deposit_amount < 0 then
    raise exception 'Room deposit cannot be negative.';
  end if;

  insert into public.apna_rooms (
    floor_id, room_number, room_type, bathroom_type, has_ac,
    monthly_rent, amenities, sharing_capacity, deposit_amount
  )
  values (
    p_floor_id, p_room_number, p_room_type, p_bathroom_type, p_has_ac,
    p_monthly_rent, p_amenities, bed_capacity, p_deposit_amount
  )
  returning id into new_room_id;

  for bed_index in 1..bed_capacity loop
    insert into public.apna_beds (room_id, bed_number, monthly_rent)
    values (new_room_id, bed_index::text, p_monthly_rent);
  end loop;

  return new_room_id;
end;
$$;

create table if not exists public.apna_expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.apna_properties (id) on delete restrict,
  category text not null,
  description text not null default '',
  payment_mode text not null default '',
  vendor text not null default '',
  receipt_path text not null default '',
  amount numeric(12, 2) not null check (amount > 0),
  expense_date date not null default current_date,
  status text not null default 'active',
  voided_at timestamptz,
  voided_by uuid references public.apna_profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.apna_expenses
  add column if not exists status text not null default 'active',
  add column if not exists voided_at timestamptz,
  add column if not exists voided_by uuid references public.apna_profiles (id) on delete restrict,
  add column if not exists payment_mode text not null default '',
  add column if not exists vendor text not null default '',
  add column if not exists receipt_path text not null default '';

alter table public.apna_expenses
  drop constraint if exists apna_expenses_status_check,
  drop constraint if exists apna_expenses_void_state_check;
alter table public.apna_expenses
  add constraint apna_expenses_status_check
  check (status in ('active', 'voided')),
  add constraint apna_expenses_void_state_check
  check (
    (status = 'active' and voided_at is null and voided_by is null)
    or (status = 'voided' and voided_at is not null and voided_by is not null)
  );

create table if not exists public.apna_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.apna_invoices (id) on delete restrict,
  property_id uuid not null references public.apna_properties (id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'upi', 'bank_transfer')),
  reference text not null default '',
  received_at timestamptz not null default now(),
  recorded_by uuid not null references public.apna_profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists apna_buildings_property_id_idx on public.apna_buildings (property_id);
create index if not exists apna_floors_building_id_idx on public.apna_floors (building_id);
create index if not exists apna_rooms_floor_id_idx on public.apna_rooms (floor_id);
create index if not exists apna_beds_room_id_idx on public.apna_beds (room_id);
create index if not exists apna_beds_status_idx on public.apna_beds (status);
create index if not exists apna_tenants_bed_id_idx on public.apna_tenants (bed_id);
create index if not exists apna_tenants_status_idx on public.apna_tenants (status);
create index if not exists apna_expenses_property_date_idx
  on public.apna_expenses (property_id, expense_date);
create index if not exists apna_expenses_status_idx on public.apna_expenses (status);
create index if not exists apna_payments_property_received_idx
  on public.apna_payments (property_id, received_at);
create unique index if not exists apna_tenants_active_bed_unique
  on public.apna_tenants (bed_id)
  where bed_id is not null and status in ('upcoming', 'active');

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'apna_properties_pg_type_check'
      and conrelid = 'public.apna_properties'::regclass
  ) then
    alter table public.apna_properties
      add constraint apna_properties_pg_type_check
      check (pg_type in ('boys', 'girls', 'co_living'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'apna_tenants_bed_id_fkey'
      and conrelid = 'public.apna_tenants'::regclass
  ) then
    alter table public.apna_tenants
      add constraint apna_tenants_bed_id_fkey
      foreign key (bed_id) references public.apna_beds (id) on delete set null;
  end if;
end;
$$;

alter table public.apna_beds
  drop constraint if exists apna_beds_status_check;
alter table public.apna_beds
  add constraint apna_beds_status_check
  check (status in ('available', 'reserved', 'occupied', 'maintenance'));

alter table public.apna_invoices
  drop constraint if exists apna_invoices_status_check;
alter table public.apna_invoices
  add constraint apna_invoices_status_check
  check (status in ('due', 'paid', 'partial', 'overdue'));

create index if not exists apna_properties_owner_id_idx on public.apna_properties (owner_id);
create index if not exists apna_tenants_property_id_idx on public.apna_tenants (property_id);
create index if not exists apna_invoices_property_id_idx on public.apna_invoices (property_id);
create index if not exists apna_invoices_tenant_id_idx on public.apna_invoices (tenant_id);
create index if not exists apna_complaints_property_id_idx on public.apna_complaints (property_id);
create index if not exists apna_whatsapp_logs_property_id_idx on public.apna_whatsapp_logs (property_id);

create or replace function public.apna_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.apna_profiles
    where id = (select auth.uid())
      and role = 'super_admin'
  );
$$;

create or replace function public.apna_can_access_property(property_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.apna_is_super_admin() or exists (
    select 1
    from public.apna_properties
    where id = property_uuid
      and owner_id = (select auth.uid())
  );
$$;

create or replace function public.apna_can_access_building(building_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.apna_buildings
    where id = building_uuid
      and public.apna_can_access_property(property_id)
  );
$$;

create or replace function public.apna_can_access_floor(floor_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.apna_floors
    where id = floor_uuid
      and public.apna_can_access_building(building_id)
  );
$$;

create or replace function public.apna_can_access_room(room_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.apna_rooms
    where id = room_uuid
      and public.apna_can_access_floor(floor_id)
  );
$$;

create or replace function public.apna_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.apna_record_complaint_history()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.apna_complaint_history (
      complaint_id, property_id, from_status, to_status, note, changed_by
    )
    values (
      new.id, new.property_id, null, new.status, '', auth.uid()
    );
  elsif new.status is distinct from old.status then
    insert into public.apna_complaint_history (
      complaint_id, property_id, from_status, to_status, note, changed_by
    )
    values (
      new.id,
      new.property_id,
      old.status,
      new.status,
      case when new.status = 'resolved' then new.resolution_note else '' end,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

create or replace function public.apna_guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
    and not public.apna_is_super_admin()
    and (
      new.role is distinct from old.role
      or new.plan is distinct from old.plan
      or new.subscription_status is distinct from old.subscription_status
    )
  then
    raise exception 'Only a Super Admin can change account role or subscription.';
  end if;
  return new;
end;
$$;

create or replace function public.apna_guard_property_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  active_tenant_count integer;
begin
  if auth.uid() is not null
    and not public.apna_is_super_admin()
    and new.status is distinct from old.status
  then
    raise exception 'Only a Super Admin can archive or restore a property.';
  end if;
  if old.status = 'active' and new.status = 'archived' then
    select count(*) into active_tenant_count
    from public.apna_tenants
    where property_id = old.id and status = 'active';
    if active_tenant_count > 0 then
      raise exception 'This property has % active tenants and cannot be deactivated.', active_tenant_count;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.apna_guard_tenant_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
    and new.kyc_status is distinct from old.kyc_status
    and not public.apna_is_super_admin()
  then
    raise exception 'Only a Super Admin can update tenant KYC status.';
  end if;
  return new;
end;
$$;

create or replace function public.apna_add_tenant_to_property()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  perform public.apna_recount_property_inventory(new.property_id);
  return new;
end;
$$;

create or replace function public.apna_recount_property_inventory(property_uuid uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  bed_count integer;
  occupied_count integer;
  rent_total numeric(12, 2);
begin
  select count(*) into bed_count
  from public.apna_beds bed
  join public.apna_rooms room on room.id = bed.room_id
  join public.apna_floors floor on floor.id = room.floor_id
  join public.apna_buildings building on building.id = floor.building_id
  where building.property_id = property_uuid;

  select count(*) filter (where status = 'active'),
         coalesce(sum(monthly_rent) filter (where status = 'active'), 0)
    into occupied_count, rent_total
  from public.apna_tenants
  where property_id = property_uuid;

  update public.apna_properties
  set total_beds = greatest(total_beds, bed_count),
      occupied_beds = occupied_count,
      monthly_revenue = rent_total
  where id = property_uuid;
end;
$$;

create or replace function public.apna_validate_tenant_bed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  bed_status text;
  bed_property_id uuid;
begin
  if new.status in ('upcoming', 'active') and new.bed_id is null then
    raise exception 'An upcoming or active tenant must be assigned to a bed.';
  end if;

  if new.bed_id is not null then
    select bed.status, building.property_id
      into bed_status, bed_property_id
    from public.apna_beds bed
    join public.apna_rooms room on room.id = bed.room_id
    join public.apna_floors floor on floor.id = room.floor_id
    join public.apna_buildings building on building.id = floor.building_id
    where bed.id = new.bed_id;

    if bed_property_id is null or bed_property_id <> new.property_id then
      raise exception 'The selected bed does not belong to this property.';
    end if;

    if new.status in ('upcoming', 'active')
      and bed_status not in ('available', 'reserved')
    then
      if tg_op = 'INSERT' then
        raise exception 'The selected bed is not available.';
      elsif new.bed_id is distinct from old.bed_id then
        raise exception 'The selected bed is not available.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.apna_sync_tenant_bed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
  should_occupy_new_bed boolean := false;
begin
  if tg_op = 'UPDATE' then
    if old.status in ('upcoming', 'active')
      and old.bed_id is not null
      and (new.status not in ('upcoming', 'active') or new.bed_id is distinct from old.bed_id)
    then
      update public.apna_beds
      set status = 'available'
      where id = old.bed_id and status in ('occupied', 'reserved');
    end if;
    should_occupy_new_bed :=
      new.status in ('upcoming', 'active')
      and new.bed_id is not null
      and (
        old.status not in ('upcoming', 'active')
        or new.bed_id is distinct from old.bed_id
        or old.status is distinct from new.status
      );
  else
    should_occupy_new_bed := new.status in ('upcoming', 'active') and new.bed_id is not null;
  end if;

  if should_occupy_new_bed then
    update public.apna_beds
    set status = case when new.status = 'upcoming' then 'reserved' else 'occupied' end
    where id = new.bed_id and status in ('available', 'reserved');

    if not found then
      raise exception 'The selected bed is no longer available.';
    end if;
  end if;

  perform public.apna_recount_property_inventory(new.property_id);
  if tg_op = 'UPDATE' and old.property_id is distinct from new.property_id then
    perform public.apna_recount_property_inventory(old.property_id);
  end if;
  return new;
end;
$$;

create or replace function public.apna_recount_bed_property()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  old_property_id uuid;
  new_property_id uuid;
begin
  if tg_op <> 'INSERT' then
    select building.property_id into old_property_id
    from public.apna_rooms room
    join public.apna_floors floor on floor.id = room.floor_id
    join public.apna_buildings building on building.id = floor.building_id
    where room.id = old.room_id;
  end if;

  if tg_op <> 'DELETE' then
    select building.property_id into new_property_id
    from public.apna_rooms room
    join public.apna_floors floor on floor.id = room.floor_id
    join public.apna_buildings building on building.id = floor.building_id
    where room.id = new.room_id;
  end if;

  if old_property_id is not null then
    perform public.apna_recount_property_inventory(old_property_id);
  end if;
  if new_property_id is not null and new_property_id is distinct from old_property_id then
    perform public.apna_recount_property_inventory(new_property_id);
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.apna_validate_room_bed_capacity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  room_sharing text;
  room_capacity integer;
  existing_beds integer;
  excluded_bed_id uuid;
begin
  if tg_op = 'UPDATE' then
    excluded_bed_id := old.id;
  end if;

  select coalesce(sharing_capacity, case room_type
    when 'single' then 1
    when 'double' then 2
    when 'triple' then 3
    when 'four' then 4
    else null
  end), room_type
    into room_capacity, room_sharing
  from public.apna_rooms
  where id = new.room_id
  for update;
  if room_capacity is null then
    raise exception 'The selected room does not exist or has an invalid sharing type.';
  end if;

  select count(*) into existing_beds
  from public.apna_beds
  where room_id = new.room_id
    and id is distinct from excluded_bed_id;
  if existing_beds >= room_capacity then
    raise exception 'This room has reached its sharing capacity.';
  end if;
  return new;
end;
$$;

create or replace function public.apna_validate_room_sharing_capacity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  room_capacity integer;
  existing_beds integer;
begin
  room_capacity := coalesce(new.sharing_capacity, case new.room_type
    when 'single' then 1
    when 'double' then 2
    when 'triple' then 3
    when 'four' then 4
    else null
  end);
  if room_capacity is null or room_capacity not between 1 and 6 then
    raise exception 'The room sharing type is invalid.';
  end if;

  select count(*) into existing_beds
  from public.apna_beds
  where room_id = new.id;
  if existing_beds > room_capacity then
    raise exception 'Room sharing cannot be lower than its current bed count.';
  end if;
  return new;
end;
$$;

create or replace function public.apna_validate_room_number_per_building()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  target_building_id uuid;
begin
  select building_id into target_building_id
  from public.apna_floors
  where id = new.floor_id;
  if target_building_id is null then
    raise exception 'The selected floor does not exist.';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(target_building_id::text || ':' || lower(trim(new.room_number)), 0)
  );
  if exists (
    select 1
    from public.apna_rooms room
    join public.apna_floors floor on floor.id = room.floor_id
    where floor.building_id = target_building_id
      and lower(trim(room.room_number)) = lower(trim(new.room_number))
      and room.id is distinct from new.id
  ) then
    raise exception 'Room number % already exists in this building.', new.room_number;
  end if;
  return new;
end;
$$;

create or replace function public.apna_guard_expense_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.status = 'voided' then
    raise exception 'A voided expense is read-only.';
  end if;
  if new.status = 'voided'
    and (new.voided_by is distinct from auth.uid() or new.voided_at is null)
  then
    raise exception 'Only the current user can void an expense.';
  end if;
  if new.status = 'active' and (new.voided_at is not null or new.voided_by is not null) then
    raise exception 'Active expenses cannot have void metadata.';
  end if;
  return new;
end;
$$;

create or replace function public.apna_apply_manual_payment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invoice_row public.apna_invoices%rowtype;
  remaining numeric(12, 2);
begin
  select * into invoice_row
  from public.apna_invoices
  where id = new.invoice_id and property_id = new.property_id
  for update;

  if not found then
    raise exception 'Invoice not found for this property.';
  end if;
  if new.amount > invoice_row.balance_due then
    raise exception 'Payment amount cannot exceed the remaining invoice balance.';
  end if;

  remaining := invoice_row.balance_due - new.amount;
  update public.apna_invoices
  set paid_amount = paid_amount + new.amount,
      balance_due = remaining,
      status = case when remaining = 0 then 'paid' else 'partial' end
  where id = new.invoice_id;

  return new;
end;
$$;

create or replace function public.apna_generate_monthly_invoices(
  property_uuid uuid,
  month_key text
)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  inserted_count integer;
begin
  if not public.apna_can_access_property(property_uuid) then
    raise exception 'You do not have access to this property.';
  end if;
  if month_key !~ '^[0-9]{4}-[0-9]{2}$' then
    raise exception 'Billing month must use YYYY-MM format.';
  end if;

  insert into public.apna_invoices (
    property_id, tenant_id, billing_month, rent, paid_amount, balance_due, status
  )
  select property_uuid, tenant.id, month_key,   tenant.monthly_rent, 0,
  tenant.monthly_rent, 'due'
  from public.apna_tenants tenant
  where tenant.property_id = property_uuid
    and tenant.status = 'active'
  on conflict (tenant_id, billing_month) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

create or replace function public.apna_create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.apna_profiles (id, email, full_name, organization, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'organization', ''),
    'pg_owner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists apna_profiles_touch_updated_at on public.apna_profiles;
create trigger apna_profiles_touch_updated_at
before update on public.apna_profiles
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_profiles_guard_update on public.apna_profiles;
create trigger apna_profiles_guard_update
before update on public.apna_profiles
for each row execute function public.apna_guard_profile_update();

drop trigger if exists apna_properties_touch_updated_at on public.apna_properties;
create trigger apna_properties_touch_updated_at
before update on public.apna_properties
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_properties_guard_update on public.apna_properties;
create trigger apna_properties_guard_update
before update on public.apna_properties
for each row execute function public.apna_guard_property_update();

drop trigger if exists apna_tenants_touch_updated_at on public.apna_tenants;
create trigger apna_tenants_touch_updated_at
before update on public.apna_tenants
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_tenants_guard_update on public.apna_tenants;
create trigger apna_tenants_guard_update
before update on public.apna_tenants
for each row execute function public.apna_guard_tenant_update();

drop trigger if exists apna_tenants_update_property_counts on public.apna_tenants;
create trigger apna_tenants_update_property_counts
after insert on public.apna_tenants
for each row execute function public.apna_add_tenant_to_property();

drop trigger if exists apna_complaints_touch_updated_at on public.apna_complaints;
create trigger apna_complaints_touch_updated_at
before update on public.apna_complaints
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_complaints_record_history on public.apna_complaints;
create trigger apna_complaints_record_history
after insert or update of status on public.apna_complaints
for each row execute function public.apna_record_complaint_history();

drop trigger if exists apna_invoices_touch_updated_at on public.apna_invoices;
create trigger apna_invoices_touch_updated_at
before update on public.apna_invoices
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_tenants_validate_bed on public.apna_tenants;
create trigger apna_tenants_validate_bed
before insert or update of bed_id, status on public.apna_tenants
for each row execute function public.apna_validate_tenant_bed();

drop trigger if exists apna_tenants_sync_bed on public.apna_tenants;
create trigger apna_tenants_sync_bed
after insert or update of bed_id, status on public.apna_tenants
for each row execute function public.apna_sync_tenant_bed();

drop trigger if exists apna_rooms_touch_updated_at on public.apna_rooms;
create trigger apna_rooms_touch_updated_at
before update on public.apna_rooms
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_rooms_validate_sharing_capacity on public.apna_rooms;
create trigger apna_rooms_validate_sharing_capacity
before update of room_type, sharing_capacity on public.apna_rooms
for each row execute function public.apna_validate_room_sharing_capacity();

drop trigger if exists apna_rooms_unique_building_room_number on public.apna_rooms;
create trigger apna_rooms_unique_building_room_number
before insert or update of floor_id, room_number on public.apna_rooms
for each row execute function public.apna_validate_room_number_per_building();

drop trigger if exists apna_beds_touch_updated_at on public.apna_beds;
create trigger apna_beds_touch_updated_at
before update on public.apna_beds
for each row execute function public.apna_touch_updated_at();

drop trigger if exists apna_beds_validate_room_capacity on public.apna_beds;
create trigger apna_beds_validate_room_capacity
before insert or update of room_id on public.apna_beds
for each row execute function public.apna_validate_room_bed_capacity();

drop trigger if exists apna_beds_recount_property on public.apna_beds;
create trigger apna_beds_recount_property
after insert or update or delete on public.apna_beds
for each row execute function public.apna_recount_bed_property();

drop trigger if exists apna_expenses_guard_update on public.apna_expenses;
create trigger apna_expenses_guard_update
before update on public.apna_expenses
for each row execute function public.apna_guard_expense_update();

drop trigger if exists apna_payments_apply_invoice on public.apna_payments;
create trigger apna_payments_apply_invoice
after insert on public.apna_payments
for each row execute function public.apna_apply_manual_payment();

drop trigger if exists apna_create_profile_after_auth_signup on auth.users;
create trigger apna_create_profile_after_auth_signup
after insert on auth.users
for each row execute function public.apna_create_profile_for_auth_user();

insert into public.apna_profiles (id, email, full_name, organization, role)
select
  id,
  coalesce(email, ''),
  coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(email, ''), '@', 1)),
  coalesce(raw_user_meta_data ->> 'organization', ''),
  'pg_owner'
from auth.users
on conflict (id) do nothing;

alter table public.apna_profiles enable row level security;
alter table public.apna_properties enable row level security;
alter table public.apna_tenants enable row level security;
alter table public.apna_invoices enable row level security;
alter table public.apna_complaints enable row level security;
alter table public.apna_complaint_history enable row level security;
alter table public.apna_whatsapp_logs enable row level security;
alter table public.apna_buildings enable row level security;
alter table public.apna_floors enable row level security;
alter table public.apna_rooms enable row level security;
alter table public.apna_beds enable row level security;
alter table public.apna_expenses enable row level security;
alter table public.apna_payments enable row level security;

drop policy if exists apna_profiles_select on public.apna_profiles;
create policy apna_profiles_select on public.apna_profiles
for select to authenticated
using (id = (select auth.uid()) or public.apna_is_super_admin());

drop policy if exists apna_profiles_update on public.apna_profiles;
create policy apna_profiles_update on public.apna_profiles
for update to authenticated
using (id = (select auth.uid()) or public.apna_is_super_admin())
with check (id = (select auth.uid()) or public.apna_is_super_admin());

drop policy if exists apna_properties_select on public.apna_properties;
create policy apna_properties_select on public.apna_properties
for select to authenticated
using (owner_id = (select auth.uid()) or public.apna_is_super_admin());

drop policy if exists apna_properties_insert on public.apna_properties;
create policy apna_properties_insert on public.apna_properties
for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.apna_profiles
    where id = (select auth.uid()) and role = 'pg_owner'
  )
  or public.apna_is_super_admin()
);

drop policy if exists apna_properties_update on public.apna_properties;
create policy apna_properties_update on public.apna_properties
for update to authenticated
using (owner_id = (select auth.uid()) or public.apna_is_super_admin())
with check (owner_id = (select auth.uid()) or public.apna_is_super_admin());

drop policy if exists apna_properties_delete on public.apna_properties;
create policy apna_properties_delete on public.apna_properties
for delete to authenticated
using (public.apna_is_super_admin());

drop policy if exists apna_tenants_select on public.apna_tenants;
create policy apna_tenants_select on public.apna_tenants
for select to authenticated
using (public.apna_can_access_property(property_id));

drop policy if exists apna_tenants_insert on public.apna_tenants;
create policy apna_tenants_insert on public.apna_tenants
for insert to authenticated
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_tenants_update on public.apna_tenants;
create policy apna_tenants_update on public.apna_tenants
for update to authenticated
using (public.apna_can_access_property(property_id))
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_tenants_delete on public.apna_tenants;
create policy apna_tenants_delete on public.apna_tenants
for delete to authenticated
using (public.apna_is_super_admin());

drop policy if exists apna_invoices_select on public.apna_invoices;
create policy apna_invoices_select on public.apna_invoices
for select to authenticated
using (public.apna_can_access_property(property_id));

drop policy if exists apna_invoices_update on public.apna_invoices;
create policy apna_invoices_update on public.apna_invoices
for update to authenticated
using (public.apna_can_access_property(property_id))
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_invoices_insert on public.apna_invoices;
create policy apna_invoices_insert on public.apna_invoices
for insert to authenticated
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_complaints_select on public.apna_complaints;
create policy apna_complaints_select on public.apna_complaints
for select to authenticated
using (public.apna_can_access_property(property_id));

drop policy if exists apna_complaints_insert on public.apna_complaints;
create policy apna_complaints_insert on public.apna_complaints
for insert to authenticated
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_complaints_update on public.apna_complaints;
create policy apna_complaints_update on public.apna_complaints
for update to authenticated
using (public.apna_can_access_property(property_id))
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_complaint_history_select on public.apna_complaint_history;
create policy apna_complaint_history_select on public.apna_complaint_history
for select to authenticated
using (public.apna_can_access_property(property_id));

drop policy if exists apna_whatsapp_logs_select on public.apna_whatsapp_logs;
create policy apna_whatsapp_logs_select on public.apna_whatsapp_logs
for select to authenticated
using (public.apna_can_access_property(property_id));

drop policy if exists apna_whatsapp_logs_insert on public.apna_whatsapp_logs;
create policy apna_whatsapp_logs_insert on public.apna_whatsapp_logs
for insert to authenticated
with check (
  property_id in (
    select id from public.apna_properties where owner_id = (select auth.uid())
  )
);

drop policy if exists apna_buildings_access on public.apna_buildings;
create policy apna_buildings_access on public.apna_buildings
for all to authenticated
using (public.apna_can_access_property(property_id))
with check (public.apna_can_access_property(property_id));

drop policy if exists apna_floors_access on public.apna_floors;
create policy apna_floors_access on public.apna_floors
for all to authenticated
using (public.apna_can_access_building(building_id))
with check (public.apna_can_access_building(building_id));

drop policy if exists apna_rooms_access on public.apna_rooms;
create policy apna_rooms_access on public.apna_rooms
for all to authenticated
using (public.apna_can_access_floor(floor_id))
with check (public.apna_can_access_floor(floor_id));

drop policy if exists apna_beds_access on public.apna_beds;
create policy apna_beds_access on public.apna_beds
for all to authenticated
using (public.apna_can_access_room(room_id))
with check (public.apna_can_access_room(room_id));

drop policy if exists apna_expenses_access on public.apna_expenses;
create policy apna_expenses_access on public.apna_expenses
for all to authenticated
using (public.apna_can_access_property(property_id))
with check (
  public.apna_can_access_property(property_id)
  and (
    (status = 'active' and voided_at is null and voided_by is null)
    or (status = 'voided' and voided_at is not null and voided_by = (select auth.uid()))
  )
);

drop policy if exists apna_payments_select on public.apna_payments;
create policy apna_payments_select on public.apna_payments
for select to authenticated
using (public.apna_can_access_property(property_id));

drop policy if exists apna_payments_insert on public.apna_payments;
create policy apna_payments_insert on public.apna_payments
for insert to authenticated
with check (
  public.apna_can_access_property(property_id)
  and recorded_by = (select auth.uid())
);

grant select on public.apna_profiles to authenticated;
grant update (full_name, organization, phone, plan, subscription_status)
  on public.apna_profiles to authenticated;
grant select, insert, delete on public.apna_properties to authenticated;
grant update (
  name, city, address, description, pg_type, rules, check_in_time, check_out_time,
  amenities, pin_code, food_available, notice_period_days, manager_name, manager_phone,
  photo_paths, latitude, longitude, total_beds, occupied_beds, monthly_revenue, status
)
  on public.apna_properties to authenticated;
grant select, insert, delete on public.apna_tenants to authenticated;
grant update (
  name, phone, bed_id, room_bed, monthly_rent, status, check_in_date,
  check_out_date, kyc_status, kyc_rejection_reason, id_masked, email, gender,
  work_or_college, permanent_address, emergency_contact, deposit_amount, rent_due_day,
  document_paths, document_consent_at, notice_date, final_electricity_reading,
  checkout_dues, checkout_deductions, refund_amount, whatsapp_opt_in, whatsapp_opt_in_at
) on public.apna_tenants to authenticated;
grant select on public.apna_invoices to authenticated;
grant insert, update (
  paid_amount, balance_due, status, water, late_fee, discount, previous_balance,
  electricity_previous_reading, electricity_current_reading, electricity_unit_rate,
  days_stayed, correction_reason, cancelled_at, cancelled_by
)
  on public.apna_invoices to authenticated;
grant select, insert, update on public.apna_complaints to authenticated;
grant select on public.apna_complaint_history to authenticated;
grant select, insert on public.apna_whatsapp_logs to authenticated;
grant select, insert, update, delete on public.apna_buildings to authenticated;
grant select, insert, update, delete on public.apna_floors to authenticated;
grant select, insert, update, delete on public.apna_rooms to authenticated;
grant select, insert, update, delete on public.apna_beds to authenticated;
revoke all on function public.apna_create_room_with_beds(uuid, text, text, text, boolean, numeric, text[]) from public;
grant execute on function public.apna_create_room_with_beds(uuid, text, text, text, boolean, numeric, text[]) to authenticated;
revoke all on function public.apna_create_room_with_beds(uuid, text, text, text, boolean, numeric, text[], integer, numeric) from public;
grant execute on function public.apna_create_room_with_beds(uuid, text, text, text, boolean, numeric, text[], integer, numeric) to authenticated;
grant select, insert, update on public.apna_expenses to authenticated;
revoke delete on public.apna_expenses from authenticated;
grant select, insert on public.apna_payments to authenticated;

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array[
      'apna_profiles',
      'apna_properties',
      'apna_tenants',
      'apna_buildings',
      'apna_floors',
      'apna_rooms',
      'apna_beds',
      'apna_invoices',
      'apna_payments',
      'apna_complaints',
      'apna_complaint_history',
      'apna_whatsapp_logs',
      'apna_expenses'
    ] loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;
