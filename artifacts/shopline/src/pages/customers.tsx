import { useState } from 'react';
import { useGetCustomers } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const { data: customers = [], isLoading } = useGetCustomers({ search, limit: 100 });

  return (
    <>
      <PageHeader
        title="Customers"
        description="All customers from your order jobs"
      />

      <div className="p-8">
        <div className="mb-6">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by email or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              data-testid="input-search-customers"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : customers.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-lg">
            <p className="text-muted-foreground">
              {search ? 'No customers found' : 'No customers yet'}
            </p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">Email</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">Name</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">Phone</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">Address</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-wider">Orders</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-wider">Last Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="hover:bg-accent/50 transition-colors"
                    data-testid={`customer-row-${customer.id}`}
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium">{customer.email}</div>
                    </td>
                    <td className="px-6 py-4">{customer.name || '—'}</td>
                    <td className="px-6 py-4 font-mono text-sm">{customer.phone || '—'}</td>
                    <td className="px-6 py-4 text-sm max-w-xs truncate">
                      {customer.address || '—'}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-semibold">
                      {customer.orderCount}
                    </td>
                    <td className="px-6 py-4 text-right text-sm text-muted-foreground">
                      {customer.lastOrderAt
                        ? formatDistanceToNow(new Date(customer.lastOrderAt), { addSuffix: true })
                        : '—'}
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
