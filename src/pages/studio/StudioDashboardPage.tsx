import {RefreshCw} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {Container} from '@/src/components/ui/Container';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {ErrorState} from '@/src/components/ui/ErrorState';
import {useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';
import {
  AuditLogRecord,
  OwnerSettingRecord,
  StaffUserSummary,
  WorkerEditorialArticleItem,
  workerApiClient,
} from '@/src/lib/api/workerClient';
import {AppRole, ArticleStatus, ROLE_PERMISSION_MATRIX} from '@/src/security/rbac';

type StudioTab = 'overview' | 'editorial' | 'users' | 'owner';

const ASSIGNABLE_BY_OWNER: readonly AppRole[] = ['admin', 'editor', 'reviewer', 'author'];
const ASSIGNABLE_BY_ADMIN: readonly AppRole[] = ['editor', 'reviewer', 'author'];

export function StudioDashboardPage() {
  const {t} = useLanguage();
  const {user, session, role, aal, backendMode, can, refreshSession, signOut} = useAuth();

  const [activeTab, setActiveTab] = useState<StudioTab>('overview');
  const [ownerInitialized, setOwnerInitialized] = useState<boolean | null>(null);
  const [articles, setArticles] = useState<WorkerEditorialArticleItem[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUserSummary[]>([]);
  const [ownerSettings, setOwnerSettings] = useState<OwnerSettingRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingTab, setLoadingTab] = useState(false);
  const [tabError, setTabError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const canManageUsers = can('users:manage_editorial_roles');
  const canReadAudit = can('audit:read');
  const canManageOwnerSettings = can('settings:manage_owner_only');

  useEffect(() => {
    void workerApiClient
      .getBootstrapStatus()
      .then((res) => setOwnerInitialized(res.ownerInitialized))
      .catch(() => setOwnerInitialized(null));
  }, []);

  const loadActiveTab = useCallback(async () => {
    if (!session?.access_token) {
      return;
    }
    setTabError(null);
    setLoadingTab(true);
    try {
      if (activeTab === 'editorial') {
        const res = await workerApiClient.listEditorialArticles(session.access_token);
        setArticles(res.items);
      } else if (activeTab === 'users' && canManageUsers) {
        const res = await workerApiClient.listStaffUsers(session.access_token);
        setStaffUsers(res.users);
      } else if (activeTab === 'owner') {
        if (canManageOwnerSettings) {
          const settingsRes = await workerApiClient.getOwnerSettings(session.access_token);
          setOwnerSettings(settingsRes.settings);
        }
        if (canReadAudit) {
          const logsRes = await workerApiClient.listAuditLogs(session.access_token);
          setAuditLogs(logsRes.logs);
        }
      }
    } catch (err) {
      setTabError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoadingTab(false);
    }
  }, [activeTab, canManageOwnerSettings, canManageUsers, canReadAudit, session?.access_token]);

  useEffect(() => {
    if (activeTab !== 'overview') {
      void loadActiveTab();
    }
  }, [activeTab, loadActiveTab]);

  const handleRoleChange = async (targetUserId: string, nextRole: AppRole | null) => {
    if (!session?.access_token) return;
    setActionNotice(null);
    setTabError(null);
    try {
      await workerApiClient.assignStaffRole(session.access_token, {targetUserId, role: nextRole});
      setActionNotice('Staff role updated.');
      await loadActiveTab();
    } catch (err) {
      setTabError(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  const handleStatusToggle = async (targetUserId: string, nextActive: boolean) => {
    if (!session?.access_token) return;
    setActionNotice(null);
    setTabError(null);
    try {
      await workerApiClient.updateStaffActiveStatus(session.access_token, {
        targetUserId,
        isActive: nextActive,
      });
      setActionNotice('Staff account status updated.');
      await loadActiveTab();
    } catch (err) {
      setTabError(err instanceof Error ? err.message : 'Unable to update account status.');
    }
  };

  const handleArticleTransition = async (translationId: string, toStatus: ArticleStatus) => {
    if (!session?.access_token) return;
    setActionNotice(null);
    setTabError(null);
    try {
      await workerApiClient.transitionArticleStatus(session.access_token, {
        translationId,
        toStatus,
      });
      setActionNotice(`Article status updated to ${toStatus}.`);
      await loadActiveTab();
    } catch (err) {
      setTabError(err instanceof Error ? err.message : 'Workflow transition failed.');
    }
  };

  const permissions = role ? Array.from(ROLE_PERMISSION_MATRIX[role]) : [];
  const assignableRoles = role === 'owner' ? ASSIGNABLE_BY_OWNER : ASSIGNABLE_BY_ADMIN;

  return (
    <section className="py-10 sm:py-14">
      <Container>
        <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono-tabular text-xs font-semibold text-[var(--accent-teal)]">
              {user?.email}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[var(--text-primary)]">
              {t.studio.title}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{t.studio.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void refreshSession()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-teal)] whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.studio.refreshAction}</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--accent-navy)] px-4 py-2 text-xs font-semibold text-white dark:text-[var(--bg-canvas)] whitespace-nowrap"
            >
              {t.auth.signOutAction}
            </button>
          </div>
        </div>

        {/* Workspace Tab Navigation */}
        <div
          role="tablist"
          aria-label={t.studio.title}
          className="mt-6 flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`min-h-[40px] rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-[var(--bg-canvas)] text-[var(--accent-teal)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.studio.overviewTab}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'editorial'}
            onClick={() => setActiveTab('editorial')}
            className={`min-h-[40px] rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'editorial'
                ? 'bg-[var(--bg-canvas)] text-[var(--accent-teal)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.studio.editorialTab}
          </button>

          {canManageUsers && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'users'}
              onClick={() => setActiveTab('users')}
              className={`min-h-[40px] rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'users'
                  ? 'bg-[var(--bg-canvas)] text-[var(--accent-teal)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.studio.usersTab}
            </button>
          )}

          {(canManageOwnerSettings || canReadAudit) && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'owner'}
              onClick={() => setActiveTab('owner')}
              className={`min-h-[40px] rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'owner'
                  ? 'bg-[var(--bg-canvas)] text-[var(--accent-teal)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.studio.ownerTab}
            </button>
          )}
        </div>

        {actionNotice && (
          <div
            role="status"
            className="mt-6 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--text-primary)]"
          >
            {actionNotice}
          </div>
        )}

        {tabError && <ErrorState body={tabError} onRetry={() => void loadActiveTab()} showHomeLink={false} />}

        {/* Tab 1: Overview & Permissions */}
        {activeTab === 'overview' && (
          <div className="mt-8 space-y-8">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs font-medium text-[var(--text-muted)]">{t.studio.roleLabel}</p>
                <p className="mt-2 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                  {role ?? 'none'}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs font-medium text-[var(--text-muted)]">{t.studio.aalLabel}</p>
                <p className="mt-2 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                  {aal ?? 'aal1'}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {t.studio.backendLabel}
                </p>
                <p className="mt-2 font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                  {backendMode}
                </p>
              </div>
            </div>

            {ownerInitialized !== null && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {t.studio.bootstrapNoticeTitle}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {ownerInitialized ? t.studio.bootstrapReadyBody : t.studio.bootstrapPendingBody}
                </p>
              </div>
            )}

            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Active Server-Enforced Permissions
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {permissions.map((perm) => (
                  <p
                    key={perm}
                    className="border-b border-[var(--border-hairline)] py-1.5 font-mono-tabular text-xs text-[var(--text-secondary)]"
                  >
                    {perm}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Editorial Queue */}
        {activeTab === 'editorial' && !loadingTab && !tabError && (
          <div className="mt-8">
            {articles.length === 0 ? (
              <EmptyState body={t.studio.noItemsBody} />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Title</th>
                      <th className="px-4 py-3 font-semibold">Lang</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Workflow Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {articles.map((item) => (
                      <tr key={item.translationId} className="hover:bg-[var(--bg-canvas)]/50">
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {item.title}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-[var(--text-secondary)]">
                          {item.lang}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-[var(--text-secondary)]">
                          {item.status}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            {role === 'author' && item.status === 'draft' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleArticleTransition(item.translationId, 'editorial_review')
                                }
                                className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
                              >
                                Submit Review
                              </button>
                            )}
                            {role === 'reviewer' && item.status === 'editorial_review' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleArticleTransition(item.translationId, 'fact_check')
                                }
                                className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
                              >
                                Advance Fact Check
                              </button>
                            )}
                            {(role === 'editor' || role === 'admin' || role === 'owner') &&
                              item.status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleArticleTransition(item.translationId, 'published')
                                  }
                                  className="rounded bg-[var(--accent-teal)] px-2.5 py-1 text-xs font-semibold text-white dark:text-[var(--bg-canvas)]"
                                >
                                  Publish
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Staff & Roles */}
        {activeTab === 'users' && canManageUsers && !loadingTab && !tabError && (
          <div className="mt-8">
            {staffUsers.length === 0 ? (
              <EmptyState body={t.studio.noItemsBody} />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Staff Member</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {staffUsers.map((staff) => (
                      <tr key={staff.id} className="hover:bg-[var(--bg-canvas)]/50">
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {staff.displayName}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-[var(--text-secondary)]">
                          {staff.role ?? 'unassigned'}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-[var(--text-secondary)]">
                          {staff.isActive ? 'active' : 'inactive'}
                        </td>
                        <td className="px-4 py-3">
                          {staff.canManage ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label={`Role for ${staff.displayName}`}
                                value={staff.role ?? ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  void handleRoleChange(
                                    staff.id,
                                    val ? (val as AppRole) : null,
                                  );
                                }}
                                className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-primary)]"
                              >
                                <option value="">unassigned</option>
                                {assignableRoles.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleStatusToggle(staff.id, !staff.isActive)}
                                className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                              >
                                {staff.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)]">Protected</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Owner Settings & Audit Logs */}
        {activeTab === 'owner' && (canManageOwnerSettings || canReadAudit) && !loadingTab && !tabError && (
          <div className="mt-8 space-y-8">
            {canManageOwnerSettings && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Owner-Only Site Settings
                </h2>
                {ownerSettings.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--text-muted)]">{t.studio.noItemsBody}</p>
                ) : (
                  <div className="mt-4 divide-y divide-[var(--border-hairline)]">
                    {ownerSettings.map((setting) => (
                      <div key={setting.key} className="flex items-center justify-between py-2.5 text-xs">
                        <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                          {setting.key}
                        </span>
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          {setting.is_public ? 'public' : 'owner_only'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {canReadAudit && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Immutable Security Audit Logs
                </h2>
                {auditLogs.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--text-muted)]">{t.studio.noItemsBody}</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-4 font-semibold">Timestamp</th>
                          <th className="py-2 pr-4 font-semibold">Actor Role</th>
                          <th className="py-2 pr-4 font-semibold">Action</th>
                          <th className="py-2 font-semibold">Target</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {auditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2 pr-4 font-mono-tabular text-[var(--text-muted)]">
                              {log.created_at}
                            </td>
                            <td className="py-2 pr-4 font-mono-tabular text-[var(--text-secondary)]">
                              {log.actor_role ?? 'system'}
                            </td>
                            <td className="py-2 pr-4 font-mono-tabular text-[var(--text-primary)]">
                              {log.action}
                            </td>
                            <td className="py-2 font-mono-tabular text-[var(--text-secondary)]">
                              {log.target_table}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Container>
    </section>
  );
}
