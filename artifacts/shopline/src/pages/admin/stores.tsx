import { useState } from 'react';
import {
  useGetAdminStores,
  useCreateAdminStore,
  useDeleteAdminStore,
  useVerifyAdminStore,
  getGetAdminStoresQueryKey,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Plus, CheckCircle, Trash2, Shield } from 'lucide-react';

export default function AdminStoresPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: stores = [], isLoading } = useGetAdminStores();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [accountId, setAccountId] = useState('');
  const [siteId, setSiteId] = useState('');

  const createMutation = useCreateAdminStore({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminStoresQueryKey() });
        toast({ title: 'Store created' });
        setIsDialogOpen(false);
        setName('');
        setUrl('');
        setApiToken('');
        setAccountId('');
        setSiteId('');
      },
    },
  });

  const deleteMutation = useDeleteAdminStore({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminStoresQueryKey() });
        toast({ title: 'Store deleted' });
      },
    },
  });

  const verifyMutation = useVerifyAdminStore({
    mutation: {
      onSuccess: (result) => {
        if (result.valid) {
          toast({ title: 'Store verified', description: `Connected to ${result.shopName}` });
        } else {
          toast({ variant: 'destructive', title: 'Verification failed', description: result.error || 'Invalid token' });
        }
      },
    },
  });

  const handleCreate = () => {
    if (!name.trim() || !url.trim() || !apiToken.trim()) {
      toast({ variant: 'destructive', title: 'All fields are required' });
      return;
    }
    createMutation.mutate({ data: { name, url, apiToken, accountId: accountId || undefined, siteId: siteId || undefined } });
  };

  return (
    <>
      <PageHeader
        title="Stores"
        description="Manage all platform stores"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-store">
                <Plus className="h-4 w-4 mr-2" />
                New Store
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Store</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div>
                  <Label htmlFor="name">Store Name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="My Store"
                    data-testid="input-store-name"
                  />
                </div>
                <div>
                  <Label htmlFor="url">Store URL</Label>
                  <Input
                    id="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://mystore.wixsite.com"
                    data-testid="input-store-url"
                  />
                </div>
                <div>
                  <Label htmlFor="apiToken">Wix API Token</Label>
                  <Input
                    id="apiToken"
                    type="password"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="sk_xxxxx"
                    data-testid="input-store-token"
                  />
                </div>
                <div>
                  <Label htmlFor="accountId">Wix Account ID</Label>
                  <Input
                    id="accountId"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    placeholder="Required for Wix API keys"
                    data-testid="input-store-account-id"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Needed when the token was generated in Wix API Keys Manager.
                  </p>
                </div>
                <div>
                  <Label htmlFor="siteId">Wix Site ID</Label>
                  <Input
                    id="siteId"
                    value={siteId}
                    onChange={(e) => setSiteId(e.target.value)}
                    placeholder="Required for site-level API calls"
                    data-testid="input-store-site-id"
                  />
                </div>
                <Button onClick={handleCreate} disabled={createMutation.isPending} className="w-full" data-testid="button-create-store">
                  {createMutation.isPending ? 'Creating...' : 'Create Store'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="p-8">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : stores.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-lg">
            <p className="text-muted-foreground">No stores yet</p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">Name</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">URL</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase">Status</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase">Assigned Users</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stores.map((store) => (
                  <tr key={store.id} className="hover:bg-accent/50" data-testid={`store-row-${store.id}`}>
                    <td className="px-6 py-4 font-semibold">{store.name}</td>
                    <td className="px-6 py-4">
                      <a
                        href={store.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline text-sm"
                      >
                        {store.url}
                      </a>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={store.status === 'active' ? 'default' : 'destructive'}>
                        {store.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right font-mono">
                      {store.assignedUsersCount || 0}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => verifyMutation.mutate({ id: store.id })}
                          disabled={verifyMutation.isPending}
                          data-testid={`button-verify-${store.id}`}
                        >
                          <Shield className="h-4 w-4 mr-1" />
                          Verify
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => deleteMutation.mutate({ id: store.id })}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-${store.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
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
