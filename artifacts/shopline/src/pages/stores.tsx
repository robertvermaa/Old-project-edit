import { useGetStores } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, AlertCircle, CheckCircle2, Clock } from 'lucide-react';

export default function StoresPage() {
  const { data: stores = [], isLoading } = useGetStores();

  return (
    <>
      <PageHeader
        title="Stores"
        description="Wix stores assigned to your account"
      />

      <div className="p-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-40 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : stores.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No stores assigned yet</p>
              <p className="text-sm text-muted-foreground mt-2">Contact your administrator to assign stores</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stores.map((store) => (
              <Card key={store.id} data-testid={`store-${store.id}`}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-lg">{store.name}</h3>
                      <a
                        href={store.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline inline-flex items-center gap-1 mt-1"
                      >
                        {store.url}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Status</span>
                      <Badge
                        variant={
                          store.status === 'active'
                            ? 'default'
                            : store.status === 'disabled'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {store.status === 'active' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                        {store.status === 'disabled' && <AlertCircle className="h-3 w-3 mr-1" />}
                        {store.status === 'pending' && <Clock className="h-3 w-3 mr-1" />}
                        {store.status}
                      </Badge>
                    </div>

                    {store.successRate !== null && store.successRate !== undefined && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Success Rate</span>
                        <span className="text-sm font-mono font-semibold">
                          {store.successRate.toFixed(1)}%
                        </span>
                      </div>
                    )}

                    {store.rateLimitStatus && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Rate Limit</span>
                        <Badge variant="outline" className="font-mono text-xs">
                          {store.rateLimitStatus}
                        </Badge>
                      </div>
                    )}

                    {store.disabledReason && (
                      <div className="mt-3 p-2 bg-destructive/10 border border-destructive/20 rounded text-xs text-destructive">
                        {store.disabledReason}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
