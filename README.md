# Geo Attendance

Mobile-first attendance tracking for a small team, built with Next.js, TypeScript, Tailwind CSS, and Supabase.

## Part 1 Setup

### 1. Create a Supabase project

Create a new Supabase project, then copy the project URL, anon key, and service role key for local development and Vercel.

### 2. Run the migration

Create a migration in Supabase using [supabase/migrations/001_init.sql](/C:/Users/Faiq/Desktop/geo-attendance/supabase/migrations/001_init.sql) and run it through the SQL editor or Supabase CLI.

The migration creates:

- `profiles`
- `office_config`
- `attendance_logs`
- RLS policies for all tables
- a private storage bucket named `attendance-photos`
- storage policies so authenticated users can upload into their own folder and access their own images, while admins can access all images

After the migration runs, insert one office row into `office_config` with your real office coordinates and radius. Example:

```sql
insert into public.office_config (label, latitude, longitude, radius_meters)
values ('Main Office', 12.971599, 77.594566, 100);
```

### 3. Create the storage bucket if you prefer the dashboard

The migration already creates the bucket. If you want to verify or recreate it manually in the Supabase dashboard:

- Bucket name: `attendance-photos`
- Public bucket: `false`
- Max file size: `5 MB`
- Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`

### 4. Create the first admin manually

Admins are not created through the registration page.

Use one of these approaches:

1. Create the user through Supabase Auth.
2. Insert or update the matching row in `public.profiles`.
3. Set `role = 'admin'` for that profile in the Supabase dashboard or SQL editor.

Example:

```sql
update public.profiles
set role = 'admin'
where email = 'admin@example.com';
```

### 5. Configure local environment variables

Copy [.env.local.example](/C:/Users/Faiq/Desktop/geo-attendance/.env.local.example) to `.env.local` and fill in the values:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

### 6. Start the app

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
