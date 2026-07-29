import { useGetAdminAuditLogs } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';

export default function AdminAuditLogsPage() {
  const { data: logs = [], isLoading } = useGetAdminAuditLogs({ limit: 100 });

  return (
    <>
      <PageHeader
        title="Audit Logs"
        description="User actions and system changes"
      />

      <div className="p-8">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-lg">
            <p className="text-muted-foreground">No audit logs yet</p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">User</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">Action</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">Resource</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">Resource ID</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-accent/50" data-testid={`audit-log-row-${log.id}`}>
                    <td className="px-6 py-4">
                      <span className="font-mono text-sm">User #{log.userId || 'system'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="outline">{log.action}</Badge>
                    </td>
                    <td className="px-6 py-4 text-sm">{log.resourceType}</td>
                    <td className="px-6 py-4 font-mono text-sm">{log.resourceId || '—'}</td>
                    <td className="px-6 py-4 text-right text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
