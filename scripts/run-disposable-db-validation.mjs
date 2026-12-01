/**
 * Stage 03 Disposable Supabase Test Project Live Validation Runner
 * Safely verifies environment separation and runs PostgreSQL RLS/Auth assertions
 * WITHOUT exposing secret values or touching production.
 */
import fs from 'fs';
import path from 'path';
import {execFileSync} from 'child_process';

function loadEnvFileIfPresent(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFileIfPresent(path.resolve(process.cwd(), '.env.test'));

const testFlag = process.env.H22RG_TEST_ENV;
const dbUrl = process.env.DISPOSABLE_DB_URL;
const supaUrl = process.env.DISPOSABLE_SUPABASE_URL;

if (testFlag !== 'disposable_stage03') {
  console.error('BLOCKED: H22RG_TEST_ENV must equal "disposable_stage03". Refusing to run.');
  process.exit(1);
}

if (!dbUrl || !supaUrl || supaUrl.includes('YOUR_DISPOSABLE_TEST_REF')) {
  console.error('BLOCKED: Disposable test project URL/DB credentials are not configured in .env.test.');
  process.exit(1);
}

if (process.env.PRODUCTION_SUPABASE_URL && supaUrl === process.env.PRODUCTION_SUPABASE_URL) {
  console.error('BLOCKED: DISPOSABLE_SUPABASE_URL matches PRODUCTION_SUPABASE_URL!');
  process.exit(1);
}

const migrations = [
  'supabase/migrations/0001_initial_schema.sql',
  'supabase/migrations/0002_rls_and_security_triggers.sql',
  'supabase/migrations/0003_storage_and_seed_categories.sql',
  'supabase/migrations/0004_stage03_security_remediation.sql',
];

for (const file of migrations) {
  console.log(`Applying ${file} to disposable test project...`);
  execFileSync('psql', [dbUrl, '-v', 'ON_ERROR_STOP=1', '-f', file], {stdio: 'inherit'});
}

console.log('Executing supabase/tests/live_rls_verification.sql (transactional ROLLBACK)...');
execFileSync('psql', [dbUrl, '-v', 'ON_ERROR_STOP=1', '-f', 'supabase/tests/live_rls_verification.sql'], {
  stdio: 'inherit',
});

console.log('DISPOSABLE_SUPABASE_STAGE03_VALIDATION_PASSED');
