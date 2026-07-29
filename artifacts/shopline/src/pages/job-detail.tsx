import { useState } from 'react';
import { useParams, Link } from 'wouter';
import {
  useGetJob,
  useGetJobOrders,
  usePauseJob,
  useResumeJob,
  useCancelJob,
  getGetJobQueryKey,
  getGetJobOrdersQueryKey,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Pause, Play, X, ChevronLeft, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function JobDetailPage() {
  const params = useParams();
  const jobId = params.id ? Number(params.id) : 0;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const { data: job, isLoading } = useGetJob(jobId);
  const { data: orders = [] } = useGetJobOrders(jobId, {
    status: statusFilter === 'all' ? undefined : statusFilter,
  });

  const pauseMutation = usePauseJob({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(jobId) });
        toast({ title: 'Job paused' });
      },
    },
  });

  const resumeMutation = useResumeJob({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(jobId) });
        toast({ title: 'Job resumed' });
      },
    },
  });

  const cancelMutation = useCancelJob({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(jobId) });
        toast({ title: 'Job cancelled', variant: 'destructive' });
      },
    },
  });

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="space-y-4">
          <div className="h-20 bg-muted animate-pulse rounded" />
          <div className="h-40 bg-muted animate-pulse rounded" />
          <div className="h-96 bg-muted animate-pulse rounded" />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Job not found</p>
      </div>
    );
  }

  const progressPercent = (job.processedRows / job.totalRows) * 100;

  return (
    <>
      <PageHeader
        title={
          <Link href="/jobs" className="inline-flex items-center gap-2 hover:text-primary transition-colors">
            <ChevronLeft className="h-5 w-5" />
            {job.name}
          </Link>
        }
        description={`Job ID: ${job.id}`}
        action={
          <div className="flex gap-2">
            {job.status === 'running' && (
              <Button
                variant="outline"
                onClick={() => pauseMutation.mutate({ id: jobId })}
                disabled={pauseMutation.isPending}
                data-testid="button-pause-job"
              >
                <Pause className="h-4 w-4 mr-2" />
                Pause
              </Button>
            )}
            {job.status === 'paused' && (
              <Button
                variant="outline"
                onClick={() => resumeMutation.mutate({ id: jobId })}
                disabled={resumeMutation.isPending}
                data-testid="button-resume-job"
              >
                <Play className="h-4 w-4 mr-2" />
                Resume
              </Button>
            )}
            {(job.status === 'running' || job.status === 'paused') && (
              <Button
                variant="destructive"
                onClick={() => cancelMutation.mutate({ id: jobId })}
                disabled={cancelMutation.isPending}
                data-testid="button-cancel-job"
              >
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            )}
          </div>
        }
      />

      <div className="p-8 space-y-6">
        {/* Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-card border border-card-border rounded-lg p-4">
            <div className="text-sm text-muted-foreground mb-1">Status</div>
            <Badge
              variant={
                job.status === 'completed'
                  ? 'default'
                  : job.status === 'failed'
                  ? 'destructive'
                  : 'secondary'
              }
              className="text-base"
            >
              {job.status}
            </Badge>
          </div>

          <div className="bg-card border border-card-border rounded-lg p-4">
            <div className="text-sm text-muted-foreground mb-1">Progress</div>
            <div className="text-2xl font-bold font-mono">
              {job.processedRows}/{job.totalRows}
            </div>
            <Progress value={progressPercent} className="mt-2" />
          </div>

          <div className="bg-card border border-card-border rounded-lg p-4">
            <div className="text-sm text-muted-foreground mb-1">Success Rate</div>
            <div className="text-2xl font-bold font-mono">
              {job.successRate?.toFixed(1) || 0}%
            </div>
          </div>

          <div className="bg-card border border-card-border rounded-lg p-4">
            <div className="text-sm text-muted-foreground mb-1">Orders/Min</div>
            <div className="text-2xl font-bold font-mono">
              {job.ordersPerMinute?.toFixed(1) || 0}
            </div>
            {job.eta && (
              <div className="text-xs text-muted-foreground mt-1">
                ETA: {Math.round(job.eta / 60)}m
              </div>
            )}
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-card border border-card-border rounded-lg">
          <div className="border-b border-border p-4">
            <Tabs value={statusFilter} onValueChange={setStatusFilter}>
              <TabsList>
                <TabsTrigger value="all" data-testid="tab-all-orders">All</TabsTrigger>
                <TabsTrigger value="success" data-testid="tab-success-orders">Success</TabsTrigger>
                <TabsTrigger value="failed" data-testid="tab-failed-orders">Failed</TabsTrigger>
                <TabsTrigger value="pending" data-testid="tab-pending-orders">Pending</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="overflow-x-auto">
            {orders.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                No orders {statusFilter !== 'all' ? `with status "${statusFilter}"` : 'yet'}
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-muted/30 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Row</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Customer</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Product</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Store</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold uppercase">Order ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-accent/30" data-testid={`order-row-${order.id}`}>
                      <td className="px-4 py-3 font-mono text-sm">{order.rowNumber}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-sm">{order.customerName}</div>
                        <div className="text-xs text-muted-foreground">{order.email}</div>
                      </td>
                      <td className="px-4 py-3 text-sm">{order.productName}</td>
                      <td className="px-4 py-3 text-sm">{order.storeName || 'N/A'}</td>
                      <td className="px-4 py-3">
                        {order.status === 'success' && (
                          <CheckCircle2 className="h-4 w-4 text-chart-2" />
                        )}
                        {order.status === 'failed' && (
                          <XCircle className="h-4 w-4 text-destructive" />
                        )}
                        {order.status === 'pending' && (
                          <Clock className="h-4 w-4 text-muted-foreground" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {order.platformOrderId ? (
                          <code className="text-xs bg-muted px-2 py-1 rounded">
                            {order.platformOrderId}
                          </code>
                        ) : order.errorMessage ? (
                          <span className="text-xs text-destructive">{order.errorMessage}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
