import { useState, useEffect } from 'react';
import {
  useGetAdminEmailSettings,
  useUpdateAdminEmailSettings,
  getGetAdminEmailSettingsQueryKey,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Save } from 'lucide-react';

export default function AdminEmailSettingsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useGetAdminEmailSettings();

  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [receiptEnabled, setReceiptEnabled] = useState(true);

  useEffect(() => {
    if (settings) {
      setSmtpHost(settings.smtpHost || '');
      setSmtpPort(settings.smtpPort || 587);
      setSmtpUser(settings.smtpUser || '');
      setSmtpFrom(settings.smtpFrom || '');
      setSmtpSecure(settings.smtpSecure);
      setReceiptEnabled(settings.receiptEnabled);
    }
  }, [settings]);

  const updateMutation = useUpdateAdminEmailSettings({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminEmailSettingsQueryKey() });
        toast({ title: 'Email settings updated' });
      },
    },
  });

  const handleSave = () => {
    updateMutation.mutate({
      data: {
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass: smtpPass || undefined,
        smtpFrom,
        smtpSecure,
        receiptEnabled,
      },
    });
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="h-96 bg-muted animate-pulse rounded-lg" />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Email Settings"
        description="Configure SMTP and receipt settings"
        action={
          <Button onClick={handleSave} disabled={updateMutation.isPending} data-testid="button-save-settings">
            <Save className="h-4 w-4 mr-2" />
            Save Settings
          </Button>
        }
      />

      <div className="p-8 max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle>SMTP Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="smtpHost">SMTP Host</Label>
                <Input
                  id="smtpHost"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.example.com"
                  data-testid="input-smtp-host"
                />
              </div>
              <div>
                <Label htmlFor="smtpPort">SMTP Port</Label>
                <Input
                  id="smtpPort"
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value))}
                  data-testid="input-smtp-port"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="smtpUser">SMTP User</Label>
              <Input
                id="smtpUser"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="user@example.com"
                data-testid="input-smtp-user"
              />
            </div>

            <div>
              <Label htmlFor="smtpPass">SMTP Password</Label>
              <Input
                id="smtpPass"
                type="password"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="Leave blank to keep current"
                data-testid="input-smtp-pass"
              />
            </div>

            <div>
              <Label htmlFor="smtpFrom">From Address</Label>
              <Input
                id="smtpFrom"
                type="email"
                value={smtpFrom}
                onChange={(e) => setSmtpFrom(e.target.value)}
                placeholder="noreply@example.com"
                data-testid="input-smtp-from"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Switch
                id="smtpSecure"
                checked={smtpSecure}
                onCheckedChange={setSmtpSecure}
                data-testid="switch-smtp-secure"
              />
              <Label htmlFor="smtpSecure" className="cursor-pointer">
                Use TLS/SSL
              </Label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Switch
                id="receiptEnabled"
                checked={receiptEnabled}
                onCheckedChange={setReceiptEnabled}
                data-testid="switch-receipt-enabled"
              />
              <Label htmlFor="receiptEnabled" className="cursor-pointer">
                Enable receipt emails
              </Label>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
