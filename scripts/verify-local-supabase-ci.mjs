/**
 * LOCAL POSTGRESQL/SUPABASE VALIDATION (Ephemeral CI Stack ONLY)
 * Exercises real HTTP GoTrue Auth sessions, PostgREST RLS/triggers, Storage RLS,
 * and local Wrangler Worker JWT/MFA checks across all 6 roles:
 *   anon, Author, Reviewer, Editor, Administrator, Owner.
 *
 * SECURITY:
 * - Refuses to execute against any non-loopback Supabase URL.
 * - Never prints JWTs, passwords, or service_role keys to stdout/stderr.
 */
import {execFileSync} from 'child_process';
import {createClient} from '@supabase/supabase-js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`LOCAL_CI_ASSERTION_FAILED: ${message}`);
  }
}

function getLocalSupabaseStatus() {
  const raw = execFileSync('npx', ['supabase', 'status', '--output', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const data = JSON.parse(raw);
  const apiUrl = data.API_URL || data.api_url || 'http://127.0.0.1:54321';
  const anonKey = data.ANON_KEY || data.anon_key;
  const serviceRoleKey = data.SERVICE_ROLE_KEY || data.service_role_key;

  assert(apiUrl && anonKey && serviceRoleKey, 'Local Supabase status missing API_URL/ANON_KEY/SERVICE_ROLE_KEY.');
  const parsed = new URL(apiUrl);
  assert(
    parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost',
    `REFUSING TO RUN: API_URL (${parsed.hostname}) is not a loopback local Supabase instance.`,
  );

  return {apiUrl: apiUrl.replace(/\/+$/, ''), anonKey, serviceRoleKey};
}

async function signInRole(apiUrl, anonKey, email, password) {
  const client = createClient(apiUrl, anonKey, {
    auth: {autoRefreshToken: false, persistSession: false},
  });
  const {data, error} = await client.auth.signInWithPassword({email, password});
  assert(!error && data.session && data.user, `Failed local sign-in for ${email}: ${error?.message ?? 'no session'}`);
  return {client, user: data.user, accessToken: data.session.access_token};
}

async function run() {
  console.log('[LOCAL POSTGRESQL/SUPABASE VALIDATION] Starting 6-role live local CI suite...');
  const {apiUrl, anonKey, serviceRoleKey} = getLocalSupabaseStatus();
  const workerUrl = (process.env.WORKER_URL || '').replace(/\/+$/, '');

  const adminClient = createClient(apiUrl, serviceRoleKey, {
    auth: {autoRefreshToken: false, persistSession: false},
  });
  const anonClient = createClient(apiUrl, anonKey, {
    auth: {autoRefreshToken: false, persistSession: false},
  });

  const suffix = Date.now();
  const testPassword = `H22rg!LocalTest#${suffix}`;

  const usersSpec = [
    {key: 'owner', email: `owner-${suffix}@h22rg.local`, name: 'CI Owner'},
    {key: 'admin', email: `admin-${suffix}@h22rg.local`, name: 'CI Admin'},
    {key: 'editor', email: `editor-${suffix}@h22rg.local`, name: 'CI Editor'},
    {key: 'reviewer', email: `reviewer-${suffix}@h22rg.local`, name: 'CI Reviewer'},
    {key: 'author1', email: `author1-${suffix}@h22rg.local`, name: 'CI Author One'},
    {key: 'author2', email: `author2-${suffix}@h22rg.local`, name: 'CI Author Two'},
    {key: 'signup', email: `public-${suffix}@h22rg.local`, name: 'CI Public Signup'},
  ];

  const createdUsers = {};
  for (const spec of usersSpec) {
    const {data, error} = await adminClient.auth.admin.createUser({
      email: spec.email,
      password: testPassword,
      email_confirm: true,
      user_metadata: {display_name: spec.name},
    });
    assert(!error && data.user, `createUser failed for ${spec.key}: ${error?.message}`);
    createdUsers[spec.key] = {id: data.user.id, email: spec.email};
  }

  // 1. Verify handle_new_auth_user granted ZERO roles on signup
  const {data: signupRoles} = await adminClient
    .from('user_roles')
    .select('role')
    .eq('user_id', createdUsers.signup.id);
  assert((signupRoles?.length ?? 0) === 0, 'Public signup must receive zero roles.');
  console.log('[PASS] Signup trigger grants zero roles.');

  // 2. Verify anon cannot call bootstrap_initial_owner, then service_role calls it once & second call fails
  const anonBootstrap = await anonClient.rpc('bootstrap_initial_owner', {
    target_user_id: createdUsers.signup.id,
  });
  assert(Boolean(anonBootstrap.error), 'anon must NOT be able to execute bootstrap_initial_owner.');

  const ownerBootstrap = await adminClient.rpc('bootstrap_initial_owner', {
    target_user_id: createdUsers.owner.id,
  });
  assert(!ownerBootstrap.error, `Initial bootstrap_initial_owner failed: ${ownerBootstrap.error?.message}`);

  const secondBootstrap = await adminClient.rpc('bootstrap_initial_owner', {
    target_user_id: createdUsers.admin.id,
  });
  assert(Boolean(secondBootstrap.error), 'Second bootstrap_initial_owner call must fail.');
  console.log('[PASS] F-06: One-time service_role-only bootstrap_initial_owner verified.');

  // Assign remaining test roles via service_role
  const {error: rolesErr} = await adminClient.from('user_roles').insert([
    {user_id: createdUsers.admin.id, role: 'admin', granted_by: createdUsers.owner.id},
    {user_id: createdUsers.editor.id, role: 'editor', granted_by: createdUsers.owner.id},
    {user_id: createdUsers.reviewer.id, role: 'reviewer', granted_by: createdUsers.owner.id},
    {user_id: createdUsers.author1.id, role: 'author', granted_by: createdUsers.owner.id},
    {user_id: createdUsers.author2.id, role: 'author', granted_by: createdUsers.owner.id},
  ]);
  assert(!rolesErr, `Role seeding failed: ${rolesErr?.message}`);

  // Seed sensitive owner-only setting & author record & tags
  await adminClient.from('site_settings').upsert({
    key: `ci_owner_only_${suffix}`,
    value: {locked: true},
    is_public: false,
    updated_by: createdUsers.owner.id,
  });

  const {data: catRow} = await adminClient
    .from('categories')
    .select('id')
    .eq('slug', 'markets-finance')
    .single();
  assert(Boolean(catRow?.id), 'Seeded category markets-finance must exist from 0003.');

  const {data: authorProfileRow, error: authProfErr} = await adminClient
    .from('authors')
    .insert({
      profile_id: createdUsers.author1.id,
      slug: `ci-author-${suffix}`,
      full_name: 'CI Author One',
      is_public: true,
    })
    .select('id')
    .single();
  assert(!authProfErr && authorProfileRow, `Author profile insert failed: ${authProfErr?.message}`);

  const {data: tagsData, error: tagErr} = await adminClient
    .from('tags')
    .insert([
      {slug: `draft-tag-${suffix}`, name_en: 'Draft Tag', name_fr: 'Tag Brouillon', name_ar: 'وسم مسودة'},
      {slug: `pub-tag-${suffix}`, name_en: 'Published Tag', name_fr: 'Tag Publié', name_ar: 'وسم منشور'},
    ])
    .select('id, slug');
  assert(!tagErr && tagsData?.length === 2, `Tag seeding failed: ${tagErr?.message}`);
  const draftTag = tagsData.find((t) => t.slug.startsWith('draft-tag'));
  const pubTag = tagsData.find((t) => t.slug.startsWith('pub-tag'));

  // Sign in all 5 staff roles + author2 via real GoTrue sessions
  const author1Session = await signInRole(apiUrl, anonKey, createdUsers.author1.email, testPassword);
  const author2Session = await signInRole(apiUrl, anonKey, createdUsers.author2.email, testPassword);
  const reviewerSession = await signInRole(apiUrl, anonKey, createdUsers.reviewer.email, testPassword);
  const editorSession = await signInRole(apiUrl, anonKey, createdUsers.editor.email, testPassword);
  const adminSession = await signInRole(apiUrl, anonKey, createdUsers.admin.email, testPassword);
  const ownerSession = await signInRole(apiUrl, anonKey, createdUsers.owner.email, testPassword);

  // 3. Author One creates 2 articles (draft + to-be-published), attaches tags, submits #2 for review
  const {data: artDraft, error: a1Err} = await author1Session.client
    .from('articles')
    .insert({
      category_id: catRow.id,
      primary_author_id: authorProfileRow.id,
      created_by: createdUsers.author1.id,
    })
    .select('id')
    .single();
  assert(!a1Err && artDraft, `Author1 draft article insert failed: ${a1Err?.message}`);

  const {data: artPub, error: a2Err} = await author1Session.client
    .from('articles')
    .insert({
      category_id: catRow.id,
      primary_author_id: authorProfileRow.id,
      created_by: createdUsers.author1.id,
    })
    .select('id')
    .single();
  assert(!a2Err && artPub, `Author1 second article insert failed: ${a2Err?.message}`);

  const {data: trDraft, error: t1Err} = await author1Session.client
    .from('article_translations')
    .insert({
      article_id: artDraft.id,
      lang: 'en',
      slug: `ci-draft-${suffix}`,
      title: 'CI Draft Brief',
      excerpt: 'Internal draft brief excerpt for automated CI validation.',
      status: 'draft',
    })
    .select('id')
    .single();
  assert(!t1Err && trDraft, `Author1 draft translation insert failed: ${t1Err?.message}`);

  const {data: trPub, error: t2Err} = await author1Session.client
    .from('article_translations')
    .insert({
      article_id: artPub.id,
      lang: 'en',
      slug: `ci-pub-${suffix}`,
      title: 'CI Published Brief',
      excerpt: 'Public intelligence brief excerpt for automated CI validation.',
      status: 'draft',
    })
    .select('id')
    .single();
  assert(!t2Err && trPub, `Author1 second translation insert failed: ${t2Err?.message}`);

  await author1Session.client.from('article_tags').insert([
    {article_id: artDraft.id, tag_id: draftTag.id},
    {article_id: artPub.id, tag_id: pubTag.id},
  ]);

  // Author1 cannot self-publish
  const authorSelfPub = await author1Session.client
    .from('article_translations')
    .update({status: 'published'})
    .eq('id', trPub.id);
  assert(Boolean(authorSelfPub.error), 'Author must NOT be allowed to self-publish.');

  // Author1 submits #2 to editorial_review
  const submitRes = await author1Session.client
    .from('article_translations')
    .update({status: 'editorial_review'})
    .eq('id', trPub.id);
  assert(!submitRes.error, `Author1 submit to editorial_review failed: ${submitRes.error?.message}`);

  // Author2 cannot read Author1's draft
  const author2Read = await author2Session.client
    .from('article_translations')
    .select('id')
    .eq('id', trDraft.id);
  assert((author2Read.data?.length ?? 0) === 0, 'Author Two must NOT read Author One draft.');
  console.log('[PASS] Author role isolation and anti-self-publish verified.');

  // 4. Reviewer moves editorial_review -> fact_check, records editorial_reviews, denied publish
  const revUpdate = await reviewerSession.client
    .from('article_translations')
    .update({status: 'fact_check'})
    .eq('id', trPub.id);
  assert(!revUpdate.error, `Reviewer move to fact_check failed: ${revUpdate.error?.message}`);

  const revLog = await reviewerSession.client.from('editorial_reviews').insert({
    article_translation_id: trPub.id,
    reviewer_id: createdUsers.reviewer.id,
    stage: 'fact_check',
    decision: 'approved',
    notes: 'Facts checked against primary official statistics.',
  });
  assert(!revLog.error, `Reviewer log insert failed: ${revLog.error?.message}`);

  const revPublish = await reviewerSession.client
    .from('article_translations')
    .update({status: 'published'})
    .eq('id', trPub.id);
  assert(Boolean(revPublish.error), 'Reviewer must NOT be allowed to publish.');
  console.log('[PASS] Reviewer role workflow and publish denial verified.');

  // 5. Editor publishes #2, denied user_roles & sensitive site_settings
  const edPublish = await editorSession.client
    .from('article_translations')
    .update({status: 'published'})
    .eq('id', trPub.id);
  assert(!edPublish.error, `Editor publish failed: ${edPublish.error?.message}`);

  const edRoleInsert = await editorSession.client
    .from('user_roles')
    .insert({user_id: createdUsers.signup.id, role: 'author'});
  assert(Boolean(edRoleInsert.error), 'Editor must NOT be allowed to assign roles.');

  const edSettingsRead = await editorSession.client
    .from('site_settings')
    .select('key')
    .eq('key', `ci_owner_only_${suffix}`);
  assert((edSettingsRead.data?.length ?? 0) === 0, 'Editor must NOT read owner-only site_settings.');
  console.log('[PASS] Editor role publish allowed; role & owner-settings access denied.');

  // 6. anon (F-01 & F-02): reads published article & tag ONLY, never draft article or draft tag
  const anonArticles = await anonClient
    .from('articles')
    .select('id')
    .in('id', [artDraft.id, artPub.id]);
  assert(
    anonArticles.data?.length === 1 && anonArticles.data[0].id === artPub.id,
    `F-02 failed: anon saw ${JSON.stringify(anonArticles.data)}`,
  );

  const anonTags = await anonClient
    .from('article_tags')
    .select('article_id, tag_id')
    .in('article_id', [artDraft.id, artPub.id]);
  assert(
    anonTags.data?.length === 1 && anonTags.data[0].article_id === artPub.id,
    `F-01 failed: anon saw ${JSON.stringify(anonTags.data)}`,
  );
  console.log('[PASS] F-01 & F-02: anon sees published article & tags only; drafts remain hidden.');

  // 7. F-05 Post-publish author locks & media_assets immutability + Storage isolation
  const authorMutatePublished = await author1Session.client
    .from('articles')
    .update({is_featured: true})
    .eq('id', artPub.id)
    .select('id');
  assert(
    Boolean(authorMutatePublished.error) || (authorMutatePublished.data?.length ?? 0) === 0,
    'F-05 failed: Author modified published parent article.',
  );

  const authorAddTagPublished = await author1Session.client
    .from('article_tags')
    .insert({article_id: artPub.id, tag_id: draftTag.id});
  assert(Boolean(authorAddTagPublished.error), 'F-05 failed: Author tagged published article.');

  const {data: mediaRow, error: mediaInsErr} = await author1Session.client
    .from('media_assets')
    .insert({
      storage_bucket: 'private-drafts',
      storage_path: `${createdUsers.author1.id}/ci-${suffix}.png`,
      mime_type: 'image/png',
      byte_size: 1024,
      alt_text: 'CI test chart',
      uploaded_by: createdUsers.author1.id,
      visibility: 'private',
    })
    .select('id')
    .single();
  assert(!mediaInsErr && mediaRow, `Author1 media_assets insert failed: ${mediaInsErr?.message}`);

  const mediaTamper = await author1Session.client
    .from('media_assets')
    .update({mime_type: 'application/pdf', storage_path: `${createdUsers.author1.id}/tampered.pdf`})
    .eq('id', mediaRow.id);
  assert(Boolean(mediaTamper.error), 'F-05 failed: Author mutated immutable media_assets fields.');

  const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const storagePath = `${createdUsers.author1.id}/ci-${suffix}.png`;
  const upOk = await author1Session.client.storage
    .from('private-drafts')
    .upload(storagePath, pngBytes, {contentType: 'image/png'});
  assert(!upOk.error, `Author1 private-drafts upload failed: ${upOk.error?.message}`);

  const author2Download = await author2Session.client.storage
    .from('private-drafts')
    .download(storagePath);
  assert(Boolean(author2Download.error), 'Author Two must NOT download Author One private draft asset.');

  const traversalUpload = await author1Session.client.storage
    .from('private-drafts')
    .upload(`../escape-${suffix}.png`, pngBytes, {contentType: 'image/png'});
  assert(Boolean(traversalUpload.error), 'Path traversal upload must be rejected by Storage RLS.');
  console.log('[PASS] F-05 & Storage RLS: post-publish locks, immutable media fields, and private isolation verified.');

  // 8. Admin (F-03): cannot update Owner profile, cannot escalate role, cannot read owner-only site_settings
  const adminUpdateOwner = await adminSession.client
    .from('profiles')
    .update({is_active: false})
    .eq('id', createdUsers.owner.id)
    .select('id');
  assert(
    Boolean(adminUpdateOwner.error) || (adminUpdateOwner.data?.length ?? 0) === 0,
    'F-03 failed: Admin modified Owner profile.',
  );

  const adminEscalate = await adminSession.client
    .from('user_roles')
    .update({role: 'owner'})
    .eq('user_id', createdUsers.admin.id);
  assert(Boolean(adminEscalate.error), 'Admin must NOT escalate own role to Owner.');

  const adminSettings = await adminSession.client
    .from('site_settings')
    .select('key')
    .eq('key', `ci_owner_only_${suffix}`);
  assert((adminSettings.data?.length ?? 0) === 0, 'Admin must NOT read owner-only site_settings.');
  console.log('[PASS] F-03: Administrator boundaries verified.');

  // 9. Owner (F-06): reads owner-only setting & audit_logs, cannot tamper with audit_logs
  const ownerSettings = await ownerSession.client
    .from('site_settings')
    .select('key')
    .eq('key', `ci_owner_only_${suffix}`);
  assert(ownerSettings.data?.length === 1, 'Owner must read owner-only site_settings.');

  const auditRead = await ownerSession.client
    .from('audit_logs')
    .select('action, target_table, target_id, metadata')
    .eq('target_table', 'article_translations')
    .eq('target_id', trPub.id);
  assert(
    (auditRead.data ?? []).some(
      (row) => row.action === 'update_article_translations' && row.metadata?.to_status === 'published',
    ),
    'F-06 failed: Missing article_translations publish audit event.',
  );

  const auditDelete = await ownerSession.client.from('audit_logs').delete().eq('target_id', trPub.id);
  assert(Boolean(auditDelete.error), 'Owner must NOT delete immutable audit_logs.');
  console.log('[PASS] F-06: Owner audit log verification and immutability confirmed.');

  // 10. Optional local Worker JWT/MFA check if WORKER_URL is provided
  if (workerUrl) {
    const unauthRes = await fetch(`${workerUrl}/api/security/session-check`);
    assert(unauthRes.status === 401, `Worker expected 401 without token, got ${unauthRes.status}`);

    const authorWorkerRes = await fetch(`${workerUrl}/api/security/session-check`, {
      headers: {Authorization: `Bearer ${author1Session.accessToken}`},
    });
    assert(authorWorkerRes.status === 200, `Worker expected 200 for Author JWT, got ${authorWorkerRes.status}`);

    const editorAal1Res = await fetch(`${workerUrl}/api/security/session-check`, {
      headers: {Authorization: `Bearer ${editorSession.accessToken}`},
    });
    assert(
      editorAal1Res.status === 403,
      `Worker expected 403 MFA required for aal1 Editor JWT, got ${editorAal1Res.status}`,
    );
    console.log('[PASS] Local Worker JWT signature, role lookup, and aal2 MFA enforcement verified.');
  }

  console.log('[LOCAL POSTGRESQL/SUPABASE VALIDATION] ALL 6-ROLE LIVE CI CHECKS PASSED.');
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
