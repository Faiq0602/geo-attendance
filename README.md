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

## Part 2 Setup

### 1. Add app icons before deploying

Add the required PWA icons under [public/icons](/C:/Users/Faiq/Desktop/geo-attendance/public/icons/README.md:1):

- `public/icons/icon-192.png`
- `public/icons/icon-512.png`

The app manifest and service worker expect these files to exist in production.

### 2. Test PWA install on Android

1. Open the deployed app in Chrome on Android.
2. Sign in so the dashboard layout loads the install prompt.
3. Wait for the install banner or use Chrome's "Add to Home screen" menu option.

### 3. Test PWA install on iOS

1. Open the deployed app in Safari on iPhone or iPad.
2. Sign in to the app.
3. Use the Share sheet, then choose `Add to Home Screen`.

The app shows an iOS-specific helper banner when Safari supports that flow.

### 4. Verify the service worker

In Chrome DevTools:

1. Open `Application`.
2. Open `Service Workers` and confirm `/sw.js` is active.
3. Open `Manifest` and confirm the manifest is detected.
4. Open `Cache Storage` and confirm `attendance-shell-v1` exists.
5. Toggle offline mode in DevTools and reload a previously visited page to verify offline fallback behavior.

## Part 3 Setup

### 1. Promote a user to admin

Admins are managed in Supabase, not through self-registration.

You can promote a user in the Supabase dashboard by editing their row in `public.profiles` and setting:

```sql
role = 'admin'
```

Example:

```sql
update public.profiles
set role = 'admin'
where email = 'admin@example.com';
```

### 2. Set the office location for the first time

After signing in as an admin, open `/admin/settings` and save:

- office label
- latitude
- longitude
- radius in meters

You can also use the `Use My Current Location` button to capture coordinates from the browser.

### 3. Service role key for the absent-marking action

The `Mark All As Absent Today` action uses a Next.js server action plus `SUPABASE_SERVICE_ROLE_KEY` to insert absent rows for employees who do not yet have a log for the selected day.

Important notes:

- keep `SUPABASE_SERVICE_ROLE_KEY` only in `.env.local` or Vercel environment variables
- never expose it to client components
- the action still verifies that the current signed-in user is an admin before running
