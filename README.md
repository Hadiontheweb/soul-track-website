# Soul Tracks

A nature photography archive built with Next.js. The gallery can run on its
curated seed photos alone; persistent admin uploads require a Supabase project.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configure persistent photo storage

1. In Supabase, run [`sql/schema.sql`](./sql/schema.sql) in the SQL Editor. It
   creates the photo table/storage bucket, makes published photos publicly
   readable, disables client-side photo writes, and installs the admin login
   rate-limit functions.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL, anon
   key, and service-role key. Set the service-role key only in server
   environments; never prefix it with `NEXT_PUBLIC_`.
3. Set three independent admin secrets: `ADMIN_ROUTE_KEY` (at least 32
   characters), `ADMIN_SESSION_SECRET` (at least 32 characters), and
   `ADMIN_PASSWORD` (at least 16 characters). Keep these in local environment
   configuration and Vercel project settings, not in source control.
4. Restart the dev server. The private page is
   `/admin/<ADMIN_ROUTE_KEY>`; `/admin` intentionally returns not found. On
   Vercel, add the same environment variables and redeploy.

Admin sessions use an HttpOnly, SameSite cookie that expires after eight
hours. Login attempts are rate-limited. Uploads accept JPEG, PNG, and WebP up
to 4 MB; the server validates and thumbnails images before saving files and
metadata. Gallery visitors can view published images, but only server-side
admin routes can write or delete them.
