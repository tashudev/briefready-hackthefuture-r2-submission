# Optional BriefReady cloud memory
Local review never triggers a cloud save. This migration and same-origin server adapter are ready for testing in a **dedicated** Supabase project. No live project has been configured or modified by this code.

1. Create or select a dedicated Supabase project (do not reuse an unrelated customer/student database).
2. Apply the migration; run the two-account and unauthenticated isolation tests. Verify that account A cannot select or insert revisions under account B, and cannot delete B's project. Verify deletion cascades only for the owner. Reject all production rollout until these tests pass against the actual backend.
3. In the private preview environment set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (modern sb_publishable key); never use a service-role or secret key. Configure verified test accounts via Supabase Auth. The client receives only a short-lived access token in component memory; there is no persistent login or refresh token.
4. From Method & evidence → Decision dossier → Handoff & pilot, check configuration, sign in, create a project and explicitly save the archive. Source text is private. Do not use real customer briefs for deployment testing.
5. Cloud memory is optional, not model inference hosting. Both CPU NLI models still require separately configured inference runtime.

Primary source: https://supabase.com/docs/guides/database/postgres/row-level-security and https://supabase.com/docs/guides/getting-started/api-keys .
