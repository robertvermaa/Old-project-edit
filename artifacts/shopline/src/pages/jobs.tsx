import { useState } from 'react';
import { Link } from 'wouter';
import { useGetJobs } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Plus, Search } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function JobsPage() {
  const [search, setSearch] = useState('');
  const { data: jobs = [], isLoading } = useGetJobs();

  const filteredJobs = jobs.filter((job) =>
    job.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Manage bulk order creation jobs"
        action={
          <Link href="/jobs/new">
            <Button data-testid="button-new-job">
              <Plus className="h-4 w-4 mr-2" />
              New Job
            </Button>
          </Link>
        }
      />

      <div className="p-8">
        <div className="mb-6">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search jobs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              data-testid="input-search-jobs"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-lg">
            <p className="text-muted-foreground">
              {search ? 'No jobs found' : 'No jobs yet'}
            </p>
            {!search && (
              <Link href="/jobs/new">
                <Button className="mt-4" data-testid="button-create-first-job">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Job
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">Name</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">Status</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-wider">Progress</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-wider">Success Rate</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-wider">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredJobs.map((job) => (
                  <tr
                    key={job.id}
                    className="hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => (window.location.href = `/jobs/${job.id}`)}
                    data-testid={`job-row-${job.id}`}
                  >
                    <td className="px-6 py-4">
                      <div className="font-semibold">{job.name}</div>
                      <div className="text-sm text-muted-foreground font-mono">ID: {job.id}</div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        variant={
                          job.status === 'completed'
                            ? 'default'
                            : job.status === 'failed'
                            ? 'destructive'
                            : job.status === 'running'
                            ? 'secondary'
                            : 'outline'
                        }
                      >
                        {job.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="font-mono font-semibold">
                        {job.processedRows}/{job.totalRows}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {((job.processedRows / job.totalRows) * 100).toFixed(1)}%
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="font-mono font-semibold">
                        {job.successRate?.toFixed(1) || 0}%
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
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
