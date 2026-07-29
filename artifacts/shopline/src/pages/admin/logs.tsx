import { useState } from 'react';
import { useGetAdminLogs } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Search } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function AdminLogsPage() {
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');

  const { data: logs = [], isLoading } = useGetAdminLogs({
    search,
    level: level || undefined,
    category: category || undefined,
    limit: 100,
  });

  return (
    <>
      <PageHeader
        title="System Logs"
        description="Application activity and errors"
      />

      <div className="p-8">
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              data-testid="input-search-logs"
            />
          </div>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger className="w-40" data-testid="select-level">
              <SelectValue placeholder="All levels" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All levels</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warn">Warning</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-40" data-testid="select-category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All categories</SelectItem>
              <SelectItem value="job">Job</SelectItem>
              <SelectItem value="order">Order</SelectItem>
              <SelectItem value="store">Store</SelectItem>
              <SelectItem value="auth">Auth</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-lg">
            <p className="text-muted-foreground">No logs found</p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Level</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Message</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold uppercase">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-accent/50" data-testid={`log-row-${log.id}`}>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.level === 'error'
                            ? 'destructive'
                            : log.level === 'warn'
                            ? 'secondary'
                            : 'outline'
                        }
                      >
                        {log.level}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{log.category}</Badge>
                    </td>
                    <td className="px-4 py-3 text-sm max-w-2xl">
                      <div className="truncate">{log.message}</div>
                      {log.jobId && (
                        <span className="text-xs text-muted-foreground">Job #{log.jobId}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-muted-foreground">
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
