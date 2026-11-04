create table public.employee_salaries (
  employee_id uuid primary key references public.profiles(id) on delete cascade,
  salary_amount numeric(14, 2) not null check (salary_amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  updated_by uuid not null references public.profiles(id),
  updated_at timestamptz not null default now()
);

alter table public.employee_salaries enable row level security;
revoke all on table public.employee_salaries from anon, authenticated;
grant all on table public.employee_salaries to service_role;
