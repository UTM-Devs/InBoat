-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES TABLE
create table public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  email text unique not null,
  full_name text,
  avatar_url text,
  university text,
  batch text,
  github_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. BOATS (CIRCLES / BATCH GROUPS) TABLE
create table public.boats (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  invite_code text unique not null default substring(md5(random()::text) from 1 for 8),
  is_public boolean default false not null,
  created_by uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. BOAT MEMBERS TABLE
create table public.boat_members (
  id uuid default uuid_generate_v4() primary key,
  boat_id uuid references public.boats(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text check (role in ('captain', 'crew')) default 'crew' not null,
  joined_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(boat_id, user_id)
);

-- 4. OPPORTUNITIES (SHARED INTERNSHIPS / JOBS) TABLE
create table public.opportunities (
  id uuid default uuid_generate_v4() primary key,
  boat_id uuid references public.boats(id) on delete cascade,
  posted_by uuid references public.profiles(id) on delete cascade not null,
  company_name text not null,
  role_title text not null,
  job_url text not null,
  job_type text check (job_type in ('Internship', 'Part-Time', 'Full-Time', 'Freelance')) default 'Internship' not null,
  deadline date,
  tags text[] default '{}',
  notes text,
  is_public boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. APPLICATIONS (PERSONAL TRACKER & SHARED PULSE) TABLE
create table public.applications (
  id uuid default uuid_generate_v4() primary key,
  opportunity_id uuid references public.opportunities(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  status text check (status in ('Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected')) default 'Applied' not null,
  is_status_public boolean default false not null,
  cv_version_note text,
  applied_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(opportunity_id, user_id)
);

-- 6. INTEL COMMENTS (CROWDSOURCED INTERVIEW INSIGHTS) TABLE
create table public.intel_comments (
  id uuid default uuid_generate_v4() primary key,
  opportunity_id uuid references public.opportunities(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  is_anonymous boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- AUTO-CREATE PROFILE ON NEW USER SIGNUP
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- HELPER FUNCTION TO CHECK BOAT MEMBERSHIP WITHOUT RLS RECURSION
create or replace function public.is_boat_member(target_boat_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.boat_members
    where boat_id = target_boat_id
      and user_id = auth.uid()
  );
$$;

-- SECURE FUNCTION TO JOIN A BOAT VIA INVITE CODE
create or replace function public.join_boat_by_code(code text)
returns uuid
language plpgsql
security definer
as $$
declare
  target_boat_id uuid;
begin
  select id into target_boat_id
  from public.boats
  where invite_code = lower(trim(code))
  limit 1;

  if target_boat_id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.boat_members (boat_id, user_id, role)
  values (target_boat_id, auth.uid(), 'crew')
  on conflict (boat_id, user_id) do nothing;

  return target_boat_id;
end;
$$;

-- ENABLE ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.boats enable row level security;
alter table public.boat_members enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.intel_comments enable row level security;

-- RLS POLICIES: PROFILES
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

-- RLS POLICIES: BOATS
create policy "Users can view public boats or boats they belong to"
  on public.boats for select
  to authenticated
  using (
    is_public = true
    or created_by = auth.uid()
    or public.is_boat_member(id)
  );

create policy "Authenticated users can create boats"
  on public.boats for insert
  to authenticated
  with check (auth.uid() = created_by);

create policy "Captains can update their boats"
  on public.boats for update
  to authenticated
  using (auth.uid() = created_by);

-- RLS POLICIES: BOAT MEMBERS
create policy "Members can view fellow crew in their boats"
  on public.boat_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_boat_member(boat_id)
  );

create policy "Users can join boats"
  on public.boat_members for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can leave boats"
  on public.boat_members for delete
  to authenticated
  using (auth.uid() = user_id);

-- RLS POLICIES: OPPORTUNITIES
create policy "Users can view public opportunities or opportunities in their boats"
  on public.opportunities for select
  to authenticated
  using (
    is_public = true
    or posted_by = auth.uid()
    or public.is_boat_member(boat_id)
  );

create policy "Users can post opportunities to public or their boats"
  on public.opportunities for insert
  to authenticated
  with check (
    auth.uid() = posted_by
    and (
      is_public = true
      or public.is_boat_member(boat_id)
    )
  );

create policy "Posters can update own opportunities"
  on public.opportunities for update
  to authenticated
  using (auth.uid() = posted_by);

create policy "Posters can delete own opportunities"
  on public.opportunities for delete
  to authenticated
  using (auth.uid() = posted_by);

-- RLS POLICIES: APPLICATIONS
create policy "Users can view own applications or fellow boat members applications"
  on public.applications for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.opportunities o
      where o.id = applications.opportunity_id
      and (o.is_public = true or public.is_boat_member(o.boat_id))
    )
  );

create policy "Users can manage own applications"
  on public.applications for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own applications"
  on public.applications for update
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can delete own applications"
  on public.applications for delete
  to authenticated
  using (auth.uid() = user_id);

-- RLS POLICIES: INTEL COMMENTS
create policy "Users can view comments on accessible opportunities"
  on public.intel_comments for select
  to authenticated
  using (
    exists (
      select 1 from public.opportunities o
      where o.id = intel_comments.opportunity_id
      and (
        o.is_public = true
        or o.posted_by = auth.uid()
        or public.is_boat_member(o.boat_id)
      )
    )
  );

create policy "Authenticated users can post intel comments"
  on public.intel_comments for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can delete own comments"
  on public.intel_comments for delete
  to authenticated
  using (auth.uid() = user_id);

-- ENABLE REALTIME FOR LIVE FEED, APPLICANT PULSE & INTEL COMMENTS
alter publication supabase_realtime add table public.opportunities;
alter publication supabase_realtime add table public.applications;
alter publication supabase_realtime add table public.intel_comments;

-- SECURE FUNCTION TO ADD CREW MEMBER BY EMAIL (FOR BOAT CAPTAINS)
create or replace function public.add_boat_member_by_email(
  target_boat_id uuid,
  member_email text
)
returns json
language plpgsql
security definer
as $$
declare
  target_user_id uuid;
  target_user_name text;
  boat_owner uuid;
begin
  -- Verify caller is the captain or a member of the boat
  select created_by into boat_owner
  from public.boats
  where id = target_boat_id;

  if boat_owner is null then
    raise exception 'Boat not found';
  end if;

  if boat_owner <> auth.uid() and not public.is_boat_member(target_boat_id) then
    raise exception 'Only boat crew can invite members';
  end if;

  -- Find user profile by email
  select id, full_name into target_user_id, target_user_name
  from public.profiles
  where lower(trim(email)) = lower(trim(member_email))
  limit 1;

  if target_user_id is null then
    raise exception 'No InBoat account found for "%". Ask them to sign in once first, or share the invite code!', member_email;
  end if;

  -- Add to boat_members
  insert into public.boat_members (boat_id, user_id, role)
  values (target_boat_id, target_user_id, 'crew')
  on conflict (boat_id, user_id) do nothing;

  return json_build_object(
    'user_id', target_user_id,
    'full_name', coalesce(target_user_name, member_email)
  );
end;
$$;