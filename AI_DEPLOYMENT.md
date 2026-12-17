# Tripwise: Vercel deployment + AI difficulty

## Hosting
1. Import [293mya/product-hw-2](https://github.com/293mya/product-hw-2) in Vercel.
2. Select the branch **feature/vercel-ai-difficulty** as production branch (or merge this branch to the production branch).
3. Use **Other** framework preset. Repository root is the Root Directory; `vercel.json` serves **dist** as the site output and the root-level `api/` folder as Vercel Functions.
4. Add Environment Variable `OPENROUTER_API_KEY` as a Vercel secret (never add it to GitHub or browser JS). Optionally set `OPENROUTER_MODEL=openrouter/free` and `PUBLIC_SITE_URL=https://YOUR-SITE.vercel.app`. Add `ALLOWED_ORIGIN=https://YOUR-SITE.vercel.app` for production.
5. Redeploy after setting environment variables and verify the site and API on the public domain.

## Supabase
- Frontend already uses the Supabase project configured in `dist/config.js`; only its **public anon** key is in the browser. Do not expose service-role keys.
- Apply existing migrations in `supabase/migrations` inside Supabase SQL Editor if not already applied.
- Configure Supabase Authentication's **Site URL** and exact allowed **Redirect URLs** to use the deployed Vercel domain. Configure SMTP for public usage if required.
- Test magic-link sign-in, save/load/delete of routes, profile persistence, and RLS account isolation in two accounts.

## AI assessment
- On the itinerary details page, the serverless endpoint `POST /api/route-difficulty` calls the external **OpenRouter** provider.
- Request: JSON containing `from`, `to`, `date`, `transfers`, `totalMinutes`, `segments`, and optionally `citizenship`.
- Response: `difficulty`, `score` (1-10), `reason`, `tips`, `provider`, `model`.
- `openrouter/free` routes to an available free model, subject to availability/rate limits. To avoid charges, choose a free model and enforce spend limits in the OpenRouter account.
- This is a complexity **estimate** based on demonstration itinerary data, not verified live schedules or visa rules. Public use should add per-user abuse/rate limiting before scaling.

## Release checklist
- `npm test`; `node --check api/route-difficulty.js`; `node --check dist/ai-difficulty.js`.
- Test one AI request with key set; verify no key is visible in frontend JS or network responses.
- Confirm public site, authentication, and database isolation. Never claim completion on the basis of code alone.
