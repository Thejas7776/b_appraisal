create table public.helpdesk_support_members (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  department text not null
    check (department in ('IT', 'HR', 'ACCOUNTS', 'ADMIN')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (profile_id, department)
);

create table public.helpdesk_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number bigint generated always as identity unique,
  requester_id uuid not null references public.profiles(id),
  requester_role text not null
    check (requester_role in ('employee', 'manager', 'hr', 'admin')),
  subject text not null check (char_length(subject) between 3 and 200),
  description text not null check (char_length(description) between 10 and 10000),
  department text not null
    check (department in ('IT', 'HR', 'ACCOUNTS', 'ADMIN')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'NEW'
    check (status in (
      'NEW', 'AI_PROCESSING', 'AI_SUGGESTED', 'OPEN',
      'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'
    )),
  assigned_to uuid references public.profiles(id),
  ai_confidence numeric(5,4)
    check (ai_confidence is null or ai_confidence between 0 and 1),
  ai_resolution_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.helpdesk_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.helpdesk_tickets(id) on delete cascade,
  author_id uuid references public.profiles(id),
  author_type text not null
    check (author_type in ('user', 'support', 'ai', 'system')),
  body text not null check (char_length(body) between 1 and 10000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.helpdesk_ticket_events (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.helpdesk_tickets(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.helpdesk_knowledge_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  department text not null
    check (department in ('IT', 'HR', 'ACCOUNTS', 'ADMIN')),
  allowed_roles text[] not null
    check (allowed_roles <@ array['employee', 'manager', 'hr', 'admin']::text[]),
  published boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.helpdesk_ai_usage (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references public.helpdesk_tickets(id) on delete set null,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost_usd numeric(12,8) not null default 0 check (cost_usd >= 0),
  created_at timestamptz not null default now()
);

create index helpdesk_tickets_requester_idx
  on public.helpdesk_tickets(requester_id, created_at desc);
create index helpdesk_tickets_queue_idx
  on public.helpdesk_tickets(department, status, created_at);
create index helpdesk_messages_ticket_idx
  on public.helpdesk_messages(ticket_id, created_at);
create index helpdesk_events_ticket_idx
  on public.helpdesk_ticket_events(ticket_id, created_at);
create index helpdesk_ai_usage_created_idx
  on public.helpdesk_ai_usage(created_at desc);

-- Read the signed-in user's active role without exposing profile rows.
create or replace function public.helpdesk_current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role::text
  from public.profiles as p
  where p.id = auth.uid()
    and p.employment_status = 'active'
  limit 1
$$;

create or replace function public.helpdesk_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.helpdesk_current_role() = 'admin', false)
$$;

create or replace function public.helpdesk_is_support(p_department text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.helpdesk_support_members as sm
    join public.profiles as p on p.id = sm.profile_id
    where sm.profile_id = auth.uid()
      and sm.department = p_department
      and sm.active = true
      and p.employment_status = 'active'
  )
$$;

create or replace function public.helpdesk_can_access_ticket(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.helpdesk_tickets as t
    where t.id = p_ticket_id
      and (
        t.requester_id = auth.uid()
        or t.assigned_to = auth.uid()
        or public.helpdesk_is_admin()
        or public.helpdesk_is_support(t.department)
      )
  )
$$;

revoke all on function public.helpdesk_current_role() from public;
revoke all on function public.helpdesk_is_admin() from public;
revoke all on function public.helpdesk_is_support(text) from public;
revoke all on function public.helpdesk_can_access_ticket(uuid) from public;

grant execute on function public.helpdesk_current_role() to authenticated;
grant execute on function public.helpdesk_is_admin() to authenticated;
grant execute on function public.helpdesk_is_support(text) to authenticated;
grant execute on function public.helpdesk_can_access_ticket(uuid) to authenticated;

alter table public.helpdesk_support_members enable row level security;
alter table public.helpdesk_tickets enable row level security;
alter table public.helpdesk_messages enable row level security;
alter table public.helpdesk_ticket_events enable row level security;
alter table public.helpdesk_knowledge_articles enable row level security;
alter table public.helpdesk_ai_usage enable row level security;

grant select, insert, update on public.helpdesk_tickets to authenticated;
grant select, insert on public.helpdesk_messages to authenticated;
grant select on public.helpdesk_ticket_events to authenticated;
grant select on public.helpdesk_knowledge_articles to authenticated;
grant select on public.helpdesk_support_members to authenticated;
grant select on public.helpdesk_ai_usage to authenticated;

create policy "Users see own support membership; admins see all"
on public.helpdesk_support_members for select to authenticated
using (profile_id = auth.uid() or public.helpdesk_is_admin());

create policy "Admins manage support membership"
on public.helpdesk_support_members for all to authenticated
using (public.helpdesk_is_admin())
with check (public.helpdesk_is_admin());

create policy "Ticket participants can view tickets"
on public.helpdesk_tickets for select to authenticated
using (
  requester_id = auth.uid()
  or assigned_to = auth.uid()
  or public.helpdesk_is_admin()
  or public.helpdesk_is_support(department)
);

create policy "Active users can create tickets as themselves"
on public.helpdesk_tickets for insert to authenticated
with check (
  requester_id = auth.uid()
  and requester_role = public.helpdesk_current_role()
);

create policy "Support can update tickets"
on public.helpdesk_tickets for update to authenticated
using (
  public.helpdesk_is_admin()
  or assigned_to = auth.uid()
  or public.helpdesk_is_support(department)
)
with check (
  public.helpdesk_is_admin()
  or assigned_to = auth.uid()
  or public.helpdesk_is_support(department)
);

create policy "Participants view appropriate ticket messages"
on public.helpdesk_messages for select to authenticated
using (
  public.helpdesk_can_access_ticket(ticket_id)
  and (
    is_internal = false
    or public.helpdesk_is_admin()
    or exists (
      select 1
      from public.helpdesk_tickets as t
      where t.id = ticket_id
        and (
          t.assigned_to = auth.uid()
          or public.helpdesk_is_support(t.department)
        )
    )
  )
);

create policy "Users and support can add ticket messages"
on public.helpdesk_messages for insert to authenticated
with check (
  author_id = auth.uid()
  and (
    (
      is_internal = false
      and exists (
        select 1 from public.helpdesk_tickets as t
        where t.id = ticket_id and t.requester_id = auth.uid()
      )
    )
    or public.helpdesk_is_admin()
    or exists (
      select 1 from public.helpdesk_tickets as t
      where t.id = ticket_id
        and (
          t.assigned_to = auth.uid()
          or public.helpdesk_is_support(t.department)
        )
    )
  )
);

create policy "Ticket participants can read event history"
on public.helpdesk_ticket_events for select to authenticated
using (public.helpdesk_can_access_ticket(ticket_id));

create policy "Users read approved knowledge for their role"
on public.helpdesk_knowledge_articles for select to authenticated
using (
  public.helpdesk_is_admin()
  or (
    published = true
    and public.helpdesk_current_role() = any(allowed_roles)
  )
);

create policy "Admins manage knowledge articles"
on public.helpdesk_knowledge_articles for all to authenticated
using (public.helpdesk_is_admin())
with check (public.helpdesk_is_admin());

create policy "Only admins can view AI usage"
on public.helpdesk_ai_usage for select to authenticated
using (public.helpdesk_is_admin());