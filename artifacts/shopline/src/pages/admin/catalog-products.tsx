import { useState } from 'react';
import {
  useGetAdminCatalogProducts,
  useCreateAdminCatalogProduct,
  useDeleteAdminCatalogProduct,
  usePushAdminCatalogProduct,
  useGetAdminStores,
  getGetAdminCatalogProductsQueryKey,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, Send } from 'lucide-react';

export default function AdminCatalogProductsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: products = [], isLoading } = useGetAdminCatalogProducts();
  const { data: stores = [] } = useGetAdminStores();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isPushOpen, setIsPushOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [selectedStoreIds, setSelectedStoreIds] = useState<number[]>([]);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [sku, setSku] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const createMutation = useCreateAdminCatalogProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminCatalogProductsQueryKey() });
        toast({ title: 'Product created' });
        setIsCreateOpen(false);
        setName('');
        setPrice('');
        setSku('');
        setImageUrl('');
      },
    },
  });

  const deleteMutation = useDeleteAdminCatalogProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminCatalogProductsQueryKey() });
        toast({ title: 'Product deleted' });
      },
    },
  });

  const pushMutation = usePushAdminCatalogProduct({
    mutation: {
      onSuccess: (result) => {
        toast({
          title: 'Push complete',
          description: `Pushed to ${result.pushed} store(s). ${result.errors.length} error(s).`,
        });
        setIsPushOpen(false);
        setSelectedStoreIds([]);
      },
    },
  });

  const handleCreate = () => {
    if (!name.trim() || !price.trim()) {
      toast({ variant: 'destructive', title: 'Name and price are required' });
      return;
    }
    createMutation.mutate({ data: { name, price, sku, imageUrl } });
  };

  const handlePush = () => {
    if (!selectedProductId || selectedStoreIds.length === 0) {
      toast({ variant: 'destructive', title: 'Select at least one store' });
      return;
    }
    pushMutation.mutate({ id: selectedProductId, data: { storeIds: selectedStoreIds } });
  };

  return (
    <>
      <PageHeader
        title="Catalog Products"
        description="Manage product catalog"
        action={
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-product">
                <Plus className="h-4 w-4 mr-2" />
                New Product
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Product</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div>
                  <Label htmlFor="name">Product Name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Premium Widget"
                    data-testid="input-product-name"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="price">Price</Label>
                    <Input
                      id="price"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="29.99"
                      data-testid="input-product-price"
                    />
                  </div>
                  <div>
                    <Label htmlFor="sku">SKU</Label>
                    <Input
                      id="sku"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="WID-001"
                      data-testid="input-product-sku"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="imageUrl">Image URL</Label>
                  <Input
                    id="imageUrl"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    data-testid="input-product-image"
                  />
                </div>
                <Button onClick={handleCreate} disabled={createMutation.isPending} className="w-full" data-testid="button-create-product">
                  {createMutation.isPending ? 'Creating...' : 'Create Product'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="p-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-lg">
            <p className="text-muted-foreground">No products yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product) => (
              <div key={product.id} className="border border-border rounded-lg overflow-hidden" data-testid={`product-${product.id}`}>
                {product.imageUrl && (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-48 object-cover bg-muted"
                  />
                )}
                <div className="p-4 space-y-3">
                  <div>
                    <h3 className="font-bold text-lg">{product.name}</h3>
                    <p className="text-sm text-muted-foreground font-mono">{product.sku}</p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold tabular-nums">${product.price}</span>
                    {product.compareAtPrice && (
                      <span className="text-sm text-muted-foreground line-through">
                        ${product.compareAtPrice}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setSelectedProductId(product.id);
                        setIsPushOpen(true);
                      }}
                      data-testid={`button-push-${product.id}`}
                    >
                      <Send className="h-4 w-4 mr-1" />
                      Push
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteMutation.mutate({ id: product.id })}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${product.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Push Dialog */}
      <Dialog open={isPushOpen} onOpenChange={setIsPushOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Push Product to Stores</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <Label>Select Stores</Label>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {stores.map((store) => (
                <div key={store.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`push-store-${store.id}`}
                    checked={selectedStoreIds.includes(store.id)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedStoreIds([...selectedStoreIds, store.id]);
                      } else {
                        setSelectedStoreIds(selectedStoreIds.filter((id) => id !== store.id));
                      }
                    }}
                    data-testid={`checkbox-push-store-${store.id}`}
                  />
                  <Label htmlFor={`push-store-${store.id}`} className="cursor-pointer">
                    {store.name}
                  </Label>
                </div>
              ))}
            </div>
            <Button onClick={handlePush} disabled={pushMutation.isPending} className="w-full" data-testid="button-push-product">
              {pushMutation.isPending ? 'Pushing...' : 'Push Product'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
