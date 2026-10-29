# Blanco Employee Appraisal

Role-based appraisal management built with Next.js, React, and Supabase.

## Run locally

1. Install dependencies with `npm install`.
2. Create `.env.local` in the project root:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=your-project-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

   Never expose or commit `SUPABASE_SERVICE_ROLE_KEY`.
   Set `NEXT_PUBLIC_SITE_URL` to the canonical production origin (HTTPS only)
   when deploying.

3. Email delivery is not required for account creation. Users set a password
   during registration, or an active admin/HR user creates a password for them.
4. Start the development server with `npm run dev`, then open
   [http://localhost:3000](http://localhost:3000).

## Supabase database

The app expects the existing `public` schema; it does not apply migrations.
The tables and columns used by the app are:

- `profiles`: `id`, `employee_code`, `full_name`, `email`, `role`, `team_id`,
  `manager_id`, `employment_status`
- `teams`: `id`, `team_name`
- `team_hr_assignments`: `id`, `team_id`, `hr_id`
- `appraisal_cycles`: `id`, `cycle_name`, `start_date`, `end_date`,
  `submission_deadline`, `status`, `created_by`
- `appraisals`: `id`, `employee_id`, `cycle_id`, `self_assessment`,
  `manager_id`, `manager_comments`, `overall_rating`, `status`,
  `submitted_at`, `reviewed_at`
- `goals`: `id`, `appraisal_id`, `goal_title`, `goal_description`,
  `target_value`, `achieved_value`, `measurement_unit`, `status`,
  `employee_comments`
- `appraisal_feedback`: `id`, `appraisal_id`, `reviewer_id`, `reviewer_role`,
  `feedback`, `created_at`
- `approval_history`: `id`, `appraisal_id`, `approver_id`, `decision`,
  `comments`, `created_at`

Create the first active admin through Supabase Auth and the Supabase table editor:
create the Auth user, then add a matching `profiles` row using that Auth user ID,
with the required employee code, name, and email, `role = admin`,
`employment_status = active`, and null `team_id` and `manager_id`. Public
registration is for employee accounts only. An active administrator creates
Admin and HR accounts; an active administrator or HR user can create manager
accounts for permitted teams. Accounts are immediately available for
email-and-password sign-in without email verification.

## Appraisal workflow

1. HR creates an appraisal cycle. Active employees in the HR's assigned teams
   receive a draft appraisal; each employee must have an active manager in the
   same team.
2. Employees add goals, maintain progress, save their self-assessment, and
   submit it before the cycle deadline.
3. The assigned manager rates the appraisal and sends it to HR or returns it
   to the employee for changes.
4. HR records the final approval or returns the appraisal for changes. Decisions
   are recorded in `approval_history`.

The app uses server-side Supabase service-role access only after checking the
signed-in user's role and team assignment. Keep the service-role key server-only.

## Validation

Run `npm run lint` and `npm run build` before deployment.

# b_appraisal