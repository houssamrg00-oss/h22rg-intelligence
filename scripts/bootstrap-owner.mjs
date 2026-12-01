/**
 * H22RG Intelligence — One-Time Initial Owner Bootstrap Script (Server/CLI ONLY)
 *
 * Security Rules:
 * - Never run this from browser code or commit credentials.
 * - Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables.
 * - Calls PostgreSQL SECURITY DEFINER function `public.bootstrap_initial_owner(uuid)`,
 *   which uses a transaction-level advisory lock and permanently locks after one owner exists.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/bootstrap-owner.mjs <TARGET_USER_UUID>
 */
import {createClient} from '@supabase/supabase-js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const targetUserId = process.argv[2]?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('ERROR: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
    process.exit(1);
  }

  if (!targetUserId || !UUID_REGEX.test(targetUserId)) {
    console.error('ERROR: Provide a valid target Supabase auth user UUID as the first argument.');
    process.exit(1);
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: {autoRefreshToken: false, persistSession: false},
  });

  const {error} = await client.rpc('bootstrap_initial_owner', {
    target_user_id: targetUserId,
  });

  if (error) {
    console.error(`BOOTSTRAP_FAILED: ${error.message}`);
    process.exit(1);
  }

  console.log(`OWNER_BOOTSTRAP_COMPLETED for user ${targetUserId}. Subsequent bootstrap calls are locked.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'Unexpected bootstrap failure');
  process.exit(1);
});
