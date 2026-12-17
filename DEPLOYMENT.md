# Tripwise deployment

Deploy the dist directory as a static HTTPS site. No Node server is required for the Supabase-backed frontend. Do not deploy the legacy root prototype or JSON account API.

1. In the existing Supabase project, apply the migrations in supabase/migrations in chronological order using the SQL editor or linked Supabase CLI.
2. Enable email/password authentication and email confirmation. Configure the production Site URL and exact allowed redirect URLs for the deployed index page. Configure SMTP for public registration.
3. Verify dist/config.js contains the project URL and publishable key only. Never expose a service-role key.
4. Publish dist using a static host. Configure HTTPS.
5. Register two independent test accounts. Confirm emails, sign in, save a route, reload and verify persistence, open and delete a route, save and reload the traveller profile, and test password recovery.
6. Verify account B cannot select, insert on behalf of, or delete account A's routes using the authenticated Supabase API. Verify anonymous access is denied.
7. Run npm test and node --check dist/auth.js before release.

Route estimates remain demo timetable data; Google Flights provides live availability separately. Visa guidance is preliminary, not a verified immigration decision.

Cloud migration application, SMTP, redirect configuration and deployment require access to the Supabase and hosting dashboards. Do not treat the repository changes as proof that these steps have been completed.
