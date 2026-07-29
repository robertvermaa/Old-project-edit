import { useGetAdminDashboard } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Store, Briefcase, TrendingUp, CheckCircle2, XCircle } from 'lucide-react';

export default function AdminDashboardPage() {
  const { data: dashboard, isLoading } = useGetAdminDashboard();

  if (isLoading || !dashboard) {
    return (
      <div className="p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        description="Platform overview and system health"
      />

      <div className="p-8 space-y-8">
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{dashboard.totalUsers}</span>
                <Users className="h-4 w-4 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Stores</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{dashboard.totalStores}</span>
                <Store className="h-4 w-4 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{dashboard.activeJobs}</span>
                <Briefcase className="h-4 w-4 text-chart-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Orders Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{dashboard.ordersToday.toLocaleString()}</span>
                <TrendingUp className="h-4 w-4 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Order Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Successful Orders Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-chart-2">
                  {dashboard.successOrdersToday.toLocaleString()}
                </span>
                <CheckCircle2 className="h-5 w-5 text-chart-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Failed Orders Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-destructive">
                  {dashboard.failedOrdersToday.toLocaleString()}
                </span>
                <XCircle className="h-5 w-5 text-destructive" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Store Health */}
        <Card>
          <CardHeader>
            <CardTitle>Store Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {dashboard.storeHealth.map((item) => (
                <div
                  key={item.status}
                  className="border border-border rounded-lg p-4"
                  data-testid={`store-health-${item.status}`}
                >
                  <Badge
                    variant={
                      item.status === 'active'
                        ? 'default'
                        : item.status === 'disabled'
                        ? 'destructive'
                        : 'secondary'
                    }
                    className="mb-2"
                  >
                    {item.status}
                  </Badge>
                  <div className="text-2xl font-bold tabular-nums">{item.count}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
