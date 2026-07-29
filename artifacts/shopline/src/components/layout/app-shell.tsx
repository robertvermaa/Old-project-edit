import { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/lib/auth';
import {
  LayoutDashboard,
  Store,
  Briefcase,
  Users,
  Mail,
  Send,
  Settings,
  LogOut,
  BarChart3,
  Package,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Stores', href: '/stores', icon: <Store className="h-4 w-4" /> },
  { label: 'Jobs', href: '/jobs', icon: <Briefcase className="h-4 w-4" /> },
  { label: 'Customers', href: '/customers', icon: <Users className="h-4 w-4" /> },
  { label: 'Email Templates', href: '/email-templates', icon: <Mail className="h-4 w-4" /> },
  { label: 'Promotional Campaign', href: '/promotional-campaign', icon: <Send className="h-4 w-4" /> },
];

const adminNavItems: NavItem[] = [
  { label: 'Admin Dashboard', href: '/admin/dashboard', icon: <ShieldAlert className="h-4 w-4" />, adminOnly: true },
  { label: 'Analytics', href: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" />, adminOnly: true },
  { label: 'Stores', href: '/admin/stores', icon: <Store className="h-4 w-4" />, adminOnly: true },
  { label: 'Users', href: '/admin/users', icon: <Users className="h-4 w-4" />, adminOnly: true },
  { label: 'Products', href: '/admin/catalog-products', icon: <Package className="h-4 w-4" />, adminOnly: true },
  { label: 'Customers', href: '/admin/customers', icon: <Users className="h-4 w-4" />, adminOnly: true },
  { label: 'Logs', href: '/admin/logs', icon: <FileText className="h-4 w-4" />, adminOnly: true },
  { label: 'Audit', href: '/admin/audit-logs', icon: <FileText className="h-4 w-4" />, adminOnly: true },
  { label: 'Email Settings', href: '/admin/email-settings', icon: <Settings className="h-4 w-4" />, adminOnly: true },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout, isAdmin } = useAuth();

  const allNavItems = isAdmin ? [...navItems, ...adminNavItems] : navItems;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r border-sidebar-border bg-sidebar flex flex-col">
        <div className="p-6 border-b border-sidebar-border">
          <h1 className="text-xl font-bold tracking-tight text-sidebar-foreground">
            OrderFlow
          </h1>
          <p className="text-xs text-muted-foreground mt-1 font-mono">AUTOMATION CONTROL</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {allNavItems.map((item) => {
            const isActive = location === item.href || location.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
                )}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={logout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
