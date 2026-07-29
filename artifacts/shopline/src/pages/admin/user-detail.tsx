import { useState, useEffect } from 'react';
import { useParams, Link } from 'wouter';
import {
  useGetAdminUser,
  useUpdateAdminUser,
  useGetAdminUserStores,
  useAssignAdminUserStore,
  useUnassignAdminUserStore,
  useGetAdminStores,
  getGetAdminUserQueryKey,
  getGetAdminUserStoresQueryKey,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, Save, Plus, X } from 'lucide-react';

export default function AdminUserDetailPage() {
  const params = useParams();
  const userId = Number(params.id);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useGetAdminUser(userId);
  const { data: assignedStores = [] } = useGetAdminUserStores(userId);
  const { data: allStores = [] } = useGetAdminStores();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('user');
  const [planName, setPlanName] = useState('starter');
  const [dailyOrderLimit, setDailyOrderLimit] = useState(100);
  const [concurrentJobs, setConcurrentJobs] = useState(3);
  const [orderConcurrency, setOrderConcurrency] = useState(5);
  const [orderDelayMs, setOrderDelayMs] = useState(1000);

  useEffect(() => {
    if (user) {
      setEmail(user.email);
      setName(user.name);
      setRole(user.role);
      if (user.subscription) {
        setPlanName(user.subscription.planName);
        setDailyOrderLimit(user.subscription.dailyOrderLimit);
        setConcurrentJobs(user.subscription.concurrentJobs);
        setOrderConcurrency(user.subscription.orderConcurrency);
        setOrderDelayMs(user.subscription.orderDelayMs);
      }
    }
  }, [user]);

  const updateMutation = useUpdateAdminUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminUserQueryKey(userId) });
        toast({ title: 'User updated' });
      },
    },
  });

  const assignMutation = useAssignAdminUserStore({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminUserStoresQueryKey(userId) });
        toast({ title: 'Store assigned' });
      },
    },
  });

  const unassignMutation = useUnassignAdminUserStore({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminUserStoresQueryKey(userId) });
        toast({ title: 'Store unassigned' });
      },
    },
  });

  const handleSave = () => {
    updateMutation.mutate({
      id: userId,
      data: {
        email,
        name,
        role,
        planName,
        dailyOrderLimit,
        concurrentJobs,
        orderConcurrency,
        orderDelayMs,
      },
    });
  };

  const handleAssignStore = (storeId: number) => {
    assignMutation.mutate({ id: userId, data: { storeId } });
  };

  const handleUnassignStore = (storeId: number) => {
    unassignMutation.mutate({ id: userId, storeId });
  };

  const unassignedStores = allStores.filter(
    (s) => !assignedStores.some((as) => as.id === s.id)
  );

  if (isLoading || !user) {
    return (
      <div className="p-8">
        <div className="space-y-4">
          <div className="h-20 bg-muted animate-pulse rounded" />
          <div className="h-96 bg-muted animate-pulse rounded" />
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={
          <Link href="/admin/users" className="inline-flex items-center gap-2 hover:text-primary transition-colors">
            <ChevronLeft className="h-5 w-5" />
            {user.name}
          </Link>
        }
        description={user.email}
        action={
          <Button onClick={handleSave} disabled={updateMutation.isPending} data-testid="button-save-user">
            <Save className="h-4 w-4 mr-2" />
            Save Changes
          </Button>
        }
      />

      <div className="p-8 space-y-6 max-w-4xl">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle>User Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="input-email"
                />
              </div>
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="input-name"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="role">Role</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger id="role" data-testid="select-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <div className="pt-2">
                  <Badge variant={user.status === 'active' ? 'default' : 'destructive'}>
                    {user.status}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Subscription Limits */}
        <Card>
          <CardHeader>
            <CardTitle>Subscription & Limits</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="plan">Plan Name</Label>
              <Input
                id="plan"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                data-testid="input-plan"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="dailyLimit">Daily Order Limit</Label>
                <Input
                  id="dailyLimit"
                  type="number"
                  value={dailyOrderLimit}
                  onChange={(e) => setDailyOrderLimit(Number(e.target.value))}
                  data-testid="input-daily-limit"
                />
              </div>
              <div>
                <Label htmlFor="concurrentJobs">Concurrent Jobs</Label>
                <Input
                  id="concurrentJobs"
                  type="number"
                  value={concurrentJobs}
                  onChange={(e) => setConcurrentJobs(Number(e.target.value))}
                  data-testid="input-concurrent-jobs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="orderConcurrency">Order Concurrency</Label>
                <Input
                  id="orderConcurrency"
                  type="number"
                  value={orderConcurrency}
                  onChange={(e) => setOrderConcurrency(Number(e.target.value))}
                  data-testid="input-order-concurrency"
                />
              </div>
              <div>
                <Label htmlFor="orderDelay">Order Delay (ms)</Label>
                <Input
                  id="orderDelay"
                  type="number"
                  value={orderDelayMs}
                  onChange={(e) => setOrderDelayMs(Number(e.target.value))}
                  data-testid="input-order-delay"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Assigned Stores */}
        <Card>
          <CardHeader>
            <CardTitle>Assigned Stores</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {assignedStores.map((store) => (
                <div
                  key={store.id}
                  className="flex items-center justify-between p-3 border border-border rounded-lg"
                  data-testid={`assigned-store-${store.id}`}
                >
                  <div>
                    <div className="font-semibold">{store.name}</div>
                    <div className="text-sm text-muted-foreground">{store.url}</div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUnassignStore(store.id)}
                    disabled={unassignMutation.isPending}
                    data-testid={`button-unassign-${store.id}`}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Remove
                  </Button>
                </div>
              ))}
              {assignedStores.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No stores assigned yet
                </p>
              )}
            </div>

            {unassignedStores.length > 0 && (
              <div className="mt-4 pt-4 border-t border-border">
                <Label>Assign Store</Label>
                <div className="flex gap-2 mt-2">
                  <Select onValueChange={(v) => handleAssignStore(Number(v))}>
                    <SelectTrigger data-testid="select-assign-store">
                      <SelectValue placeholder="Select a store" />
                    </SelectTrigger>
                    <SelectContent>
                      {unassignedStores.map((store) => (
                        <SelectItem key={store.id} value={String(store.id)}>
                          {store.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
