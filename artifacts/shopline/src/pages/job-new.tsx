import { useState } from 'react';
import { useLocation } from 'wouter';
import { useUploadCsv, useCreateJob, useGetStores } from '@workspace/api-client-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, Upload, Loader2 } from 'lucide-react';
import { Link } from 'wouter';

export default function JobNewPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  
  // Step 1 state
  const [file, setFile] = useState<File | null>(null);
  const [csvKey, setCsvKey] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});

  // Step 2 state
  const [jobName, setJobName] = useState('');
  const [selectedStoreIds, setSelectedStoreIds] = useState<number[]>([]);

  const { data: stores = [] } = useGetStores();

  const uploadMutation = useUploadCsv({
    mutation: {
      onSuccess: (data) => {
        setCsvKey(data.csvKey);
        setHeaders(data.headers);
        setPreviewRows(data.previewRows);
        
        // Auto-map columns if they match expected names
        const autoMapping: Record<string, string> = {};
        const fieldMap: Record<string, string> = {
          customerName: 'customerName',
          email: 'email',
          address: 'address',
          productName: 'productName',
          price: 'price',
          quantity: 'quantity',
          storeId: 'storeId',
        };
        
        data.headers.forEach((header) => {
          const normalized = header.toLowerCase().replace(/[\s_-]+/g, '');
          Object.entries(fieldMap).forEach(([key, value]) => {
            const aliases: Record<string, string[]> = {
              customerName: ['name', 'customer', 'customername', 'customerfullname'],
              email: ['email', 'emailaddress'],
              productName: ['product', 'productname', 'item', 'itemname'],
              price: ['price', 'amount', 'total'],
              quantity: ['quantity', 'qty'],
              address: ['address', 'address1', 'street'],
              storeId: ['store', 'storeid'],
            };
            if ((aliases[key] ?? [key]).some((alias) => normalized === alias || normalized.includes(alias))) {
              autoMapping[value] = header;
            }
          });
        });
        
        setColumnMapping(autoMapping);
        setStep(2);
        toast({ title: 'CSV uploaded successfully' });
      },
      onError: (error) => {
        toast({
          variant: 'destructive',
          title: 'CSV upload failed',
          description: error instanceof Error ? error.message : 'Could not process CSV file',
        });
      },
    },
  });

  const createMutation = useCreateJob({
    mutation: {
      onSuccess: (job) => {
        toast({ title: 'Job created successfully' });
        setLocation(`/jobs/${job.id}`);
      },
      onError: () => {
        toast({ variant: 'destructive', title: 'Failed to create job' });
      },
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleUpload = () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    uploadMutation.mutate({ data: { file } });
  };

  const handleCreateJob = () => {
    if (!jobName.trim()) {
      toast({ variant: 'destructive', title: 'Job name required' });
      return;
    }
    
    createMutation.mutate({
      data: {
        name: jobName,
        csvKey,
        storeIds: selectedStoreIds,
        columnMapping,
      },
    });
  };

  const requiredFields = ['customerName', 'email', 'productName', 'price'];
  const allMapped = requiredFields.every((field) => columnMapping[field]);

  return (
    <>
      <PageHeader
        title={
          <Link href="/jobs" className="inline-flex items-center gap-2 hover:text-primary transition-colors">
            <ChevronLeft className="h-5 w-5" />
            New Job
          </Link>
        }
        description={`Step ${step} of 2`}
      />

      <div className="p-8 max-w-4xl">
        {step === 1 ? (
          <div className="space-y-6">
            <div className="bg-card border border-card-border rounded-lg p-6">
              <h2 className="text-xl font-bold mb-4">Upload CSV File</h2>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="csv-file">CSV File</Label>
                  <Input
                    id="csv-file"
                    type="file"
                    accept=".csv"
                    onChange={handleFileChange}
                    data-testid="input-csv-file"
                  />
                  {file && (
                    <p className="text-sm text-muted-foreground mt-2">
                      Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>

                <Button
                  onClick={handleUpload}
                  disabled={!file || uploadMutation.isPending}
                  data-testid="button-upload-csv"
                >
                  {uploadMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload & Preview
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Column Mapping */}
            <div className="bg-card border border-card-border rounded-lg p-6">
              <h2 className="text-xl font-bold mb-4">Map CSV Columns</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {requiredFields.map((field) => (
                  <div key={field}>
                    <Label htmlFor={`map-${field}`}>
                      {field} <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={columnMapping[field] || ''}
                      onValueChange={(value) =>
                        setColumnMapping((prev) => ({ ...prev, [field]: value }))
                      }
                    >
                      <SelectTrigger id={`map-${field}`} data-testid={`select-${field}`}>
                        <SelectValue placeholder="Select column" />
                      </SelectTrigger>
                      <SelectContent>
                        {headers.map((header) => (
                          <SelectItem key={header} value={header}>
                            {header}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
                
                {['quantity', 'address', 'storeId'].map((field) => (
                  <div key={field}>
                  <Label htmlFor={`map-${field}`}>{field} {field === 'quantity' ? '(optional, defaults to 1)' : ''}</Label>
                    <Select
                      value={columnMapping[field] || ''}
                      onValueChange={(value) =>
                        setColumnMapping((prev) => ({ ...prev, [field]: value }))
                      }
                    >
                      <SelectTrigger id={`map-${field}`}>
                        <SelectValue placeholder="Select column (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        {headers.map((header) => (
                          <SelectItem key={header} value={header}>
                            {header}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>

              {/* Preview */}
              {previewRows.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-semibold mb-3">Preview (first 3 rows)</h3>
                  <div className="overflow-x-auto border border-border rounded">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          {headers.map((header) => (
                            <th key={header} className="px-3 py-2 text-left font-semibold">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {previewRows.map((row, i) => (
                          <tr key={i}>
                            {row.map((cell, j) => (
                              <td key={j} className="px-3 py-2">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Job Configuration */}
            <div className="bg-card border border-card-border rounded-lg p-6">
              <h2 className="text-xl font-bold mb-4">Job Configuration</h2>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="job-name">
                    Job Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="job-name"
                    value={jobName}
                    onChange={(e) => setJobName(e.target.value)}
                    placeholder="e.g. Holiday Campaign Orders"
                    data-testid="input-job-name"
                  />
                </div>

                <div>
                  <Label>Select Stores (optional — blank means use all assigned active stores)</Label>
                  <div className="space-y-2 mt-2">
                    {stores.map((store) => (
                      <div key={store.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`store-${store.id}`}
                          checked={selectedStoreIds.includes(store.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedStoreIds([...selectedStoreIds, store.id]);
                            } else {
                              setSelectedStoreIds(selectedStoreIds.filter((id) => id !== store.id));
                            }
                          }}
                          data-testid={`checkbox-store-${store.id}`}
                        />
                        <Label htmlFor={`store-${store.id}`} className="cursor-pointer">
                          {store.name}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(1)} data-testid="button-back">
                Back
              </Button>
              <Button
                onClick={handleCreateJob}
                disabled={!allMapped || !jobName.trim() || createMutation.isPending}
                data-testid="button-create-job"
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Job'
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
