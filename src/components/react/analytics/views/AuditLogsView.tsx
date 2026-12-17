import React, { useState, useEffect } from "react";
import type { AnalyticsFilters } from "../AnalyticsManager";
import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";

interface AuditLog {
  id: string;
  spaceId: string;
  userId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  severity: "info" | "warning" | "critical";
  status: "success" | "failed";
  errorMessage?: string;
  changesBefore?: Record<string, unknown>;
  changesAfter?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  ipAddress: string;
  userAgent?: string;
  createdAt: string;
}

const SeverityBadge: React.FC<{ severity: string }> = ({ severity }) => {
  const colors = {
    info: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    warning: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
    critical: "bg-red-500/20 text-red-300 border-red-500/30",
  };
  return (
    <span
      className={`inline-block px-2 py-1 rounded text-xs font-semibold border ${
        colors[severity as keyof typeof colors] || colors.info
      }`}
    >
      {severity.toUpperCase()}
    </span>
  );
};

const StatusBadge: React.FC<{ status: string, t: (key: string) => string }> = ({ status, t }) => {
  return (
    <span
      className={`inline-block px-2 py-1 rounded text-xs font-semibold border ${
        status === "success"
          ? "bg-green-500/20 text-green-300 border-green-500/30"
          : "bg-red-500/20 text-red-300 border-red-500/30"
      }`}
    >
      {status === "success" ? `✓ ${t('analytics.success')}` : `✗ ${t('analytics.failed')}`}
    </span>
  );
};

interface AuditLogsViewProps {
  filters: AnalyticsFilters;
  userId: string;
  isAdmin?: boolean;
  initialLocale?: AvailableLanguages;
}

export default function AuditLogsView({
  filters,
  userId,
  isAdmin = false,
  initialLocale,
}: AuditLogsViewProps) {
  const t = useTranslate(initialLocale);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState(50);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    fetchLogs();
    setCurrentPage(0);
  }, [filters, userId]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        dateFrom: filters.dateRange.startDate,
        dateTo: filters.dateRange.endDate,
        limit: pageSize.toString(),
        offset: (currentPage * pageSize).toString(),
        ...(filters.spaceId && { spaceId: filters.spaceId }),
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.actionType && { action: filters.actionType }),
        ...(filters.severity && { severity: filters.severity }),
      });

      const response = await fetch(
        isAdmin
          ? `/api/audit/logs?${params}`
          : `/api/audit/logs/user?${params}`
      );
      if (!response.ok) throw new Error(t('analytics.failedFetchLogs'));

      const data = (await response.json()) as { logs?: AuditLog[]; count?: number };
      setLogs(data.logs || []);
      setTotalCount(data.count || 0);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="text-fg-muted flex items-center gap-2">
          <div className="animate-spin">⏳</div>
          {t('analytics.loadingLogs')}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="bg-surface-2 rounded-lg p-4 border border-line">
        <p className="text-fg-muted text-sm">
          {t('analytics.totalAuditEntries', { count: totalCount.toLocaleString() })}
        </p>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-500/10 border border-red-500 rounded-lg p-4 flex items-center gap-2">
          <span className="text-red-400">⚠️</span>
          <p className="text-red-400">{error}</p>
        </div>
      )}

      {/* Logs Table */}
      {logs.length === 0 ? (
        <div className="bg-surface-2 rounded-lg p-12 border border-line text-center">
          <p className="text-fg-muted mb-2">{t('analytics.noAuditLogs')}</p>
          <p className="text-fg-muted text-sm">
            {t('analytics.adjustFilters')}
          </p>
        </div>
      ) : (
        <>
          <div className="bg-surface-2 rounded-lg border border-line overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-surface-2 border-b border-line">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-fg-secondary">
                      {t('analytics.timestamp')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-fg-secondary">
                      {t('analytics.action')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-fg-secondary">
                      {t('analytics.resource')}
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-fg-secondary">
                      {t('analytics.severity')}
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-fg-secondary">
                      {t('analytics.statusLabel')}
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-fg-secondary">
                      {t('analytics.details')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, idx) => (
                    <React.Fragment key={log.id}>
                      <tr
                        className={`border-b border-line hover:bg-surface-2 transition-colors ${
                          idx % 2 === 0 ? "bg-surface-2" : "bg-surface-2"
                        }`}
                      >
                        <td className="px-4 py-3 text-sm text-fg-secondary whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span>🕐</span>
                            {new Date(log.createdAt).toLocaleString()}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-fg font-medium">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-sm text-fg-secondary">
                          {log.resourceType}
                          {log.resourceId && (
                            <span className="text-fg-muted">
                              {" "}
                              ({log.resourceId.substring(0, 8)}...)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <SeverityBadge severity={log.severity} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <StatusBadge status={log.status} t={t} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() =>
                                setExpandedRowId(
                                  expandedRowId === log.id ? null : log.id
                                )
                            }
                            className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                          >
                            <span>👁️</span>
                            <span className={`transition-transform inline-block ${
                                expandedRowId === log.id ? "rotate-180" : ""
                              }`}>▼</span>
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Details */}
                      {expandedRowId === log.id && (
                        <tr className="bg-surface-1 border-b border-line">
                          <td colSpan={6} className="px-4 py-4">
                            <div className="space-y-4">
                              {/* Metadata */}
                              {log.metadata && (
                                <div>
                                  <h4 className="text-sm font-semibold text-fg mb-2">
                                    {t('analytics.metadata')}
                                  </h4>
                                  <pre className="bg-surface-2 rounded p-3 text-xs text-fg-secondary overflow-x-auto">
                                    {JSON.stringify(log.metadata, null, 2)}
                                  </pre>
                                </div>
                              )}

                              {/* Changes */}
                              {log.changesBefore && log.changesAfter && (
                                <div>
                                  <h4 className="text-sm font-semibold text-fg mb-2">
                                    {t('analytics.changes')}
                                  </h4>
                                  <div className="grid grid-cols-2 gap-4">
                                    <div>
                                      <p className="text-xs text-fg-muted mb-1">{t('analytics.before')}</p>
                                      <pre className="bg-surface-2 rounded p-3 text-xs text-fg-secondary overflow-x-auto">
                                        {JSON.stringify(log.changesBefore, null, 2)}
                                      </pre>
                                    </div>
                                    <div>
                                      <p className="text-xs text-fg-muted mb-1">{t('analytics.after')}</p>
                                      <pre className="bg-surface-2 rounded p-3 text-xs text-fg-secondary overflow-x-auto">
                                        {JSON.stringify(log.changesAfter, null, 2)}
                                      </pre>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Error Details */}
                              {log.errorMessage && (
                                <div>
                                  <h4 className="text-sm font-semibold text-red-400 mb-2">
                                    {t('analytics.errorLabel')}
                                  </h4>
                                  <p className="text-sm text-fg-secondary bg-surface-2 rounded p-3">
                                    {log.errorMessage}
                                  </p>
                                </div>
                              )}

                              {/* Connection Details */}
                              <div className="border-t border-line pt-4">
                                <p className="text-xs text-fg-muted">
                                  {t('analytics.ip', { ip: log.ipAddress })}
                                </p>
                                {log.userAgent && (
                                  <p className="text-xs text-fg-muted mt-1">
                                    {t('analytics.userAgent', { ua: log.userAgent })}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <div className="text-sm text-fg-muted">
              {t('analytics.pageInfo', {
                current: currentPage + 1,
                total: Math.max(1, totalPages),
                size: pageSize
              })}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                disabled={currentPage === 0}
                className="px-3 py-1 bg-surface-2 text-fg-secondary rounded text-sm font-medium hover:bg-surface-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('analytics.previous')}
              </button>
              <button
                onClick={() =>
                  setCurrentPage(Math.min(totalPages - 1, currentPage + 1))
                }
                disabled={currentPage >= totalPages - 1}
                className="px-3 py-1 bg-surface-2 text-fg-secondary rounded text-sm font-medium hover:bg-surface-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('analytics.next')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
