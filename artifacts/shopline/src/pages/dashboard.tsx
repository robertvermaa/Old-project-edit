import { Link } from 'wouter';
import { useGetJobs, useGetMe } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, TrendingUp, AlertCircle, CheckCircle2, Clock, Phone, Save } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { CardDescription } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

export default function DashboardPage() {
  const { data: jobs = [], isLoading } = useGetJobs({ limit: 5 });
  const { data: user } = useGetMe();
  const { toast } = useToast();
  const [supportPhone, setSupportPhone] = useState('');
  const [brandName, setBrandName] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setSupportPhone(user?.supportPhone ?? '');
    setBrandName(user?.brandName ?? '');
  }, [user?.supportPhone, user?.brandName]);

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${import.meta.env.BASE_URL}api/auth/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ supportPhone, brandName }),
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to save');
      toast({ title: 'Receipt settings saved', description: 'New orders will use these details.' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not save settings', description: String(error) });
    } finally {
      setSavingProfile(false);
    }
  };

  const activeJobs = jobs.filter((j) => j.status === 'running' || j.status === 'pending');
  const completedToday = jobs.filter(
    (j) => j.status === 'completed' && new Date(j.updatedAt).toDateString() === new Date().toDateString()
  );

  const totalProcessed = jobs.reduce((sum, j) => sum + j.processedRows, 0);
  const totalFailed = jobs.reduce((sum, j) => sum + j.failedRows, 0);
  const avgSuccessRate = jobs.length > 0
    ? jobs.reduce((sum, j) => sum + (j.successRate || 0), 0) / jobs.length
    : 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of your automation operations"
        action={
          <Link href="/jobs/new">
            <Button data-testid="button-new-job">
              <Plus className="h-4 w-4 mr-2" />
              New Job
            </Button>
          </Link>
        }
      />

      <div className="p-8 space-y-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Phone className="h-4 w-4" /> Order receipt settings</CardTitle>
            <CardDescription>
              These details appear on every professional Wix receipt for your bulk orders.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div className="md:col-span-1">
                <Label htmlFor="brand-name">Brand name</Label>
                <Input id="brand-name" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="Your brand or store name" />
              </div>
              <div className="md:col-span-1">
                <Label htmlFor="support-phone">Order support phone</Label>
                <Input id="support-phone" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} placeholder="+1 555 000 0000" />
              </div>
              <Button onClick={saveProfile} disabled={savingProfile || !supportPhone.trim()}>
                <Save className="h-4 w-4 mr-2" />{savingProfile ? 'Saving...' : 'Save receipt settings'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Add a real support number so customers know where to ask about cancellations or order issues.
            </p>
          </CardContent>
        </Card>
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{activeJobs.length}</span>
                <Clock className="h-4 w-4 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Completed Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{completedToday.length}</span>
                <CheckCircle2 className="h-4 w-4 text-chart-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Orders Processed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{totalProcessed.toLocaleString()}</span>
                <TrendingUp className="h-4 w-4 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Success Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{avgSuccessRate.toFixed(1)}%</span>
                {avgSuccessRate >= 95 ? (
                  <CheckCircle2 className="h-4 w-4 text-chart-2" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-destructive" />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Jobs */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent Jobs</CardTitle>
              <Link href="/jobs">
                <Button variant="ghost" size="sm" data-testid="link-view-all-jobs">
                  View All
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-16 bg-muted animate-pulse rounded" />
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No jobs yet</p>
                <Link href="/jobs/new">
                  <Button className="mt-4" data-testid="button-create-first-job">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Job
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => (
                  <Link key={job.id} href={`/jobs/${job.id}`}>
                    <div
                      className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                      data-testid={`job-${job.id}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold">{job.name}</h3>
                          <Badge
                            variant={
                              job.status === 'completed'
                                ? 'default'
                                : job.status === 'failed'
                                ? 'destructive'
                                : 'secondary'
                            }
                          >
                            {job.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {job.processedRows}/{job.totalRows} rows • {job.successRate?.toFixed(1) || 0}% success
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
