import { useState } from 'react';
import { Link } from 'wouter';
import {
  useGetStores,
  useSendPromotionalCampaign,
  useUploadCsv,
} from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, Loader2, Mail, Upload } from 'lucide-react';

const defaultHtml = `<div style="max-width:600px;margin:0 auto;background:#f8fafc;padding:32px;font-family:Arial,sans-serif;color:#172033">
  <div style="background:#2563eb;color:#fff;padding:28px;border-radius:12px;text-align:center">
    <h1 style="margin:0 0 8px">A special offer for you</h1>
    <p style="margin:0">Hi {{recipientName}}, discover something new today.</p>
  </div>
  <div style="background:#fff;padding:28px;margin-top:16px;border-radius:12px">
    <h2>Thank you for being with us</h2>
    <p>We have a new offer prepared for our customers. Visit our store to learn more.</p>
    <a href="https://example.com" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">View offer</a>
  </div>
</div>`;

export default function PromotionalCampaignPage() {
  const { toast } = useToast();
  const { data: stores = [] } = useGetStores();
  const [file, setFile] = useState<File | null>(null);
  const [csvKey, setCsvKey] = useState('');
  const [emailColumn, setEmailColumn] = useState('');
  const [subject, setSubject] = useState('A special offer for you');
  const [htmlContent, setHtmlContent] = useState(defaultHtml);
  const [selectedStoreIds, setSelectedStoreIds] = useState<number[]>([]);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [result, setResult] = useState<{
    totalRecipients: number;
    uniqueRecipients: number;
    sent: number;
    failed: number;
    maxRecipientsPerRequest: number;
  } | null>(null);

  const uploadMutation = useUploadCsv({
    mutation: {
      onSuccess: (data) => {
        setCsvKey(data.csvKey);
        const matchingEmail = data.headers.find(
          (header) => header.toLowerCase().replace(/[\s_-]/g, '') === 'email',
        );
        setEmailColumn(matchingEmail ?? '');
        toast({
          title: matchingEmail ? 'CSV ready' : 'Email column not found',
          description: matchingEmail
            ? `${data.headers.length} columns detected. Duplicate emails will be skipped.`
            : 'Add a column named email and upload again.',
          variant: matchingEmail ? 'default' : 'destructive',
        });
      },
      onError: (error) => toast({
        variant: 'destructive',
        title: 'CSV upload failed',
        description: error instanceof Error ? error.message : 'Could not process CSV file',
      }),
    },
  });

  const sendMutation = useSendPromotionalCampaign({
    mutation: {
      onSuccess: (data) => {
        setResult(data);
        toast({
          title: 'Campaign processed',
          description: `${data.sent} of ${data.uniqueRecipients} unique recipients accepted by Wix.`,
        });
      },
      onError: () => toast({
        variant: 'destructive',
        title: 'Campaign failed',
        description: 'Check the CSV, store assignment, consent confirmation, and Wix permissions.',
      }),
    },
  });

  const upload = () => {
    if (!file) return;
    uploadMutation.mutate({ data: { file } });
  };

  const send = () => {
    if (!csvKey || !emailColumn || !subject.trim() || !htmlContent.trim() || !consentConfirmed) return;
    sendMutation.mutate({
      data: {
        csvKey,
        subject: subject.trim(),
        htmlContent,
        storeIds: selectedStoreIds,
        consentConfirmed,
      },
    });
  };

  return (
    <>
      <PageHeader
        title={
          <Link href="/dashboard" className="inline-flex items-center gap-2 hover:text-primary transition-colors">
            <ChevronLeft className="h-5 w-5" />
            Promotional Campaign
          </Link>
        }
        description="Send a consent-confirmed marketing email through Wix"
        action={
          <Button
            onClick={send}
            disabled={!csvKey || !emailColumn || !subject.trim() || !consentConfirmed || sendMutation.isPending}
            data-testid="button-send-promotional-campaign"
          >
            {sendMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
            {sendMutation.isPending ? 'Sending...' : 'Send Campaign'}
          </Button>
        }
      />

      <div className="p-8 max-w-5xl space-y-6">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Only send to people who have given marketing consent. Wix sends this as a marketing email and manages the unsubscribe link.
          No order, invoice, fake price, or payment record is created.
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="bg-card border border-card-border rounded-lg p-6 space-y-5">
            <h2 className="text-xl font-bold">Recipients</h2>
            <div>
              <Label htmlFor="campaign-csv">CSV file</Label>
              <Input
                id="campaign-csv"
                type="file"
                accept=".csv"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                data-testid="input-promotional-csv"
              />
              {file && <p className="mt-2 text-sm text-muted-foreground">{file.name}</p>}
            </div>
            <Button onClick={upload} disabled={!file || uploadMutation.isPending} variant="outline">
              {uploadMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Upload & Check CSV
            </Button>
            {emailColumn && (
              <p className="text-sm text-emerald-700">Email column detected: <strong>{emailColumn}</strong></p>
            )}

            <div>
              <Label>Stores</Label>
              <p className="text-xs text-muted-foreground mb-2">Selected stores are used in rotation. Leave empty to use all assigned stores.</p>
              <div className="space-y-2">
                {stores.map((store) => (
                  <label key={store.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={selectedStoreIds.includes(store.id)}
                      onCheckedChange={(checked) => setSelectedStoreIds((current) =>
                        checked ? [...current, store.id] : current.filter((id) => id !== store.id),
                      )}
                    />
                    {store.name}
                  </label>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-md border p-3 text-sm">
              <Checkbox checked={consentConfirmed} onCheckedChange={(checked) => setConsentConfirmed(checked === true)} />
              <span>I confirm every recipient in this CSV has agreed to receive marketing emails.</span>
            </label>
          </div>

          <div className="bg-card border border-card-border rounded-lg p-6 space-y-5">
            <h2 className="text-xl font-bold">Email design</h2>
            <div>
              <Label htmlFor="campaign-subject">Subject</Label>
              <Input id="campaign-subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="campaign-html">HTML content</Label>
              <Textarea
                id="campaign-html"
                value={htmlContent}
                onChange={(event) => setHtmlContent(event.target.value)}
                rows={18}
                className="font-mono text-xs"
                data-testid="input-promotional-html"
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Available personalization: <code>{'{{recipientName}}'}</code>. Wix adds the unsubscribe link automatically.
              </p>
            </div>
          </div>
        </div>

        {result && (
          <div className="rounded-lg border bg-card p-6">
            <h2 className="font-bold mb-3">Latest campaign result</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-5 text-sm">
              <div><div className="text-muted-foreground">Recipients</div><strong>{result.totalRecipients}</strong></div>
              <div><div className="text-muted-foreground">Unique</div><strong>{result.uniqueRecipients}</strong></div>
              <div><div className="text-muted-foreground">Accepted</div><strong className="text-emerald-700">{result.sent}</strong></div>
              <div><div className="text-muted-foreground">Failed</div><strong className="text-red-700">{result.failed}</strong></div>
              <div><div className="text-muted-foreground">Wix max/request</div><strong>{result.maxRecipientsPerRequest}</strong></div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}