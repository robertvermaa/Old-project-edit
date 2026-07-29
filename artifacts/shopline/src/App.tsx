import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Router as WouterRouter, Redirect } from 'wouter';
import { AuthProvider, useAuth } from '@/lib/auth';
import { AppShell } from '@/components/layout/app-shell';

import LoginPage from '@/pages/login';
import DashboardPage from '@/pages/dashboard';
import StoresPage from '@/pages/stores';
import JobsPage from '@/pages/jobs';
import JobDetailPage from '@/pages/job-detail';
import JobNewPage from '@/pages/job-new';
import CustomersPage from '@/pages/customers';
import EmailTemplatesPage from '@/pages/email-templates';
import EmailTemplateDetailPage from '@/pages/email-template-detail';
import PromotionalCampaignPage from '@/pages/promotional-campaign';
import AdminDashboardPage from '@/pages/admin/dashboard';
import AdminAnalyticsPage from '@/pages/admin/analytics';
import AdminStoresPage from '@/pages/admin/stores';
import AdminUsersPage from '@/pages/admin/users';
import AdminUserDetailPage from '@/pages/admin/user-detail';
import AdminCatalogProductsPage from '@/pages/admin/catalog-products';
import AdminCustomersPage from '@/pages/admin/customers';
import AdminLogsPage from '@/pages/admin/logs';
import AdminAuditLogsPage from '@/pages/admin/audit-logs';
import AdminEmailSettingsPage from '@/pages/admin/email-settings';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ children, adminOnly }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  if (adminOnly && user.role !== 'admin') {
    return <Redirect to="/dashboard" />;
  }

  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />

      <Route path="/">
        {() => (
          <ProtectedRoute>
            <Redirect to="/dashboard" />
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/dashboard">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <DashboardPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/stores">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <StoresPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/jobs">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <JobsPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/jobs/new">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <JobNewPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/jobs/:id">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <JobDetailPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/customers">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <CustomersPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/email-templates">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <EmailTemplatesPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/email-templates/:id">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <EmailTemplateDetailPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/promotional-campaign">
        {() => (
          <ProtectedRoute>
            <AppShell>
              <PromotionalCampaignPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      {/* Admin Routes */}
      <Route path="/admin/dashboard">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminDashboardPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/analytics">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminAnalyticsPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/stores">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminStoresPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/users">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminUsersPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/users/:id">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminUserDetailPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/catalog-products">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminCatalogProductsPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/customers">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminCustomersPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/logs">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminLogsPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/audit-logs">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminAuditLogsPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/admin/email-settings">
        {() => (
          <ProtectedRoute adminOnly>
            <AppShell>
              <AdminEmailSettingsPage />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
