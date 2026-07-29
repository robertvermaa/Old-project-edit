import { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'wouter';
import {
  useCreateEmailTemplate,
  useUpdateEmailTemplate,
  getGetEmailTemplatesQueryKey,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, Save, Loader2 } from 'lucide-react';

export default function EmailTemplateDetailPage() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isNew = !params.id || params.id === 'new';
  const templateId = isNew ? 0 : Number(params.id);

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const createMutation = useCreateEmailTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetEmailTemplatesQueryKey() });
        toast({ title: 'Template created' });
        setLocation('/email-templates');
      },
    },
  });

  const updateMutation = useUpdateEmailTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetEmailTemplatesQueryKey() });
        toast({ title: 'Template updated' });
      },
    },
  });

  const handleSave = () => {
    if (!name.trim() || !subject.trim() || !body.trim()) {
      toast({ variant: 'destructive', title: 'All fields are required' });
      return;
    }

    const data = { name, subject, body, isDefault };

    if (isNew) {
      createMutation.mutate({ data });
    } else {
      updateMutation.mutate({ id: templateId, data });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      <PageHeader
        title={
          <Link href="/email-templates" className="inline-flex items-center gap-2 hover:text-primary transition-colors">
            <ChevronLeft className="h-5 w-5" />
            {isNew ? 'New Template' : 'Edit Template'}
          </Link>
        }
        action={
          <Button onClick={handleSave} disabled={isPending} data-testid="button-save-template">
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save
              </>
            )}
          </Button>
        }
      />

      <div className="p-8 max-w-3xl">
        <div className="bg-card border border-card-border rounded-lg p-6 space-y-6">
          <div>
            <Label htmlFor="name">Template Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Order Confirmation"
              data-testid="input-template-name"
            />
          </div>

          <div>
            <Label htmlFor="subject">Email Subject</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Your Order #{orderId} is Confirmed"
              data-testid="input-template-subject"
            />
          </div>

          <div>
            <Label htmlFor="body">Email Body</Label>
            <Textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Dear {{customerName}},&#10;&#10;Thank you for your order...&#10;&#10;Available variables: {{customerName}}, {{orderId}}, {{productName}}, {{price}}, {{quantity}}, {{address}}"
              rows={12}
              data-testid="input-template-body"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Available variables: <code>{'{{customerName}}'}</code>, <code>{'{{orderId}}'}</code>, <code>{'{{productName}}'}</code>, <code>{'{{price}}'}</code>, <code>{'{{quantity}}'}</code>, <code>{'{{address}}'}</code>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Switch
              id="is-default"
              checked={isDefault}
              onCheckedChange={setIsDefault}
              data-testid="switch-is-default"
            />
            <Label htmlFor="is-default" className="cursor-pointer">
              Set as default template
            </Label>
          </div>
        </div>
      </div>
    </>
  );
}
