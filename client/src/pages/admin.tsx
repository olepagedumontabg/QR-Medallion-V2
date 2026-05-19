import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Upload, Database, AlertCircle, CheckCircle2, Loader2, FileUp, PlusCircle, LogIn, LogOut, ShieldAlert, User, History, BarChart3, TrendingUp, FileDown, Shield, FileText, Ruler, BookOpen, ClipboardList, Wrench } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface ImportResult {
  success: boolean;
  recordsProcessed: number;
  recordsImported: number;
  errors: string[];
  warnings?: string[];
  skippedLines?: number;
  timestamp: string;
}

interface AuthStatus {
  isAuthenticated: boolean;
  isAdmin: boolean;
  user: {
    name?: string;
    email?: string;
    picture?: string;
    roles?: string[];
  } | null;
}

interface WebhookLog {
  id: number;
  source: string;
  locale: string | null;
  status: string;
  brand: string | null;
  payloadType: string | null;
  productsCount: number | null;
  localizedProductsCount: number | null;
  assetsCount: number | null;
  documentsCount: number | null;
  errorMessage?: string | null;
  receivedAt: string;
  durationMs: number | null;
}

interface AnalyticsSummary {
  totalLookups: number;
  totalDownloads: number;
  totalWarrantyClicks: number;
  lookupsByBrand: Record<string, number>;
  downloadsByType: Record<string, number>;
  dailyStats: Array<{ date: string; lookups: number; downloads: number; warrantyClicks: number }>;
  period: string;
}

// Helper function to convert milliseconds to MM:SS format
const formatDuration = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

// Helper function to get icon for document type
const getDocumentTypeIcon = (docType: string) => {
  const type = docType.toLowerCase();
  if (type.includes('installation') || type.includes('guide')) {
    return <BookOpen className="h-4 w-4 text-blue-500" />;
  }
  if (type.includes('tech data') || type.includes('specification')) {
    return <ClipboardList className="h-4 w-4 text-green-500" />;
  }
  if (type.includes('drawing') || type.includes('technical')) {
    return <Ruler className="h-4 w-4 text-purple-500" />;
  }
  if (type.includes('manual') || type.includes('user')) {
    return <BookOpen className="h-4 w-4 text-orange-500" />;
  }
  if (type.includes('care') || type.includes('maintenance')) {
    return <Wrench className="h-4 w-4 text-amber-500" />;
  }
  if (type.includes('warranty')) {
    return <Shield className="h-4 w-4 text-teal-500" />;
  }
  return <FileText className="h-4 w-4 text-muted-foreground" />;
};

export default function AdminPage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ftpLoading, setFtpLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [fileLoading, setFileLoading] = useState(false);
  const [manualLoading, setManualLoading] = useState(false);
  const [lastResult, setLastResult] = useState<ImportResult | null>(null);
  
  // Auth state
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  interface FtpStatus {
    configured: boolean;
    missing: string[];
    host: string;
    user: string;
    hasPassword: boolean;
    port: number;
    secure: boolean;
    path: string;
    filenames: string[];
  }
  const [ftpStatus, setFtpStatus] = useState<FtpStatus | null>(null);
  const [ftpStatusLoading, setFtpStatusLoading] = useState(false);

  const [csvContent, setCsvContent] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // Manual entry form state
  const [availableBrands, setAvailableBrands] = useState<string[]>([]);
  const [manualEntry, setManualEntry] = useState({
    brand: '',
    sku: '',
    serialNumber: '',
    dateScanned: new Date().toISOString().split('T')[0],
  });

  // Webhook logs state
  const [webhookLogs, setWebhookLogs] = useState<WebhookLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Analytics state
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsDays, setAnalyticsDays] = useState(30);

  // Check auth status on mount
  useEffect(() => {
    fetch('/api/auth/status')
      .then(res => res.json())
      .then(data => {
        setAuthStatus(data);
        setAuthLoading(false);
      })
      .catch(err => {
        console.error('Failed to check auth status:', err);
        setAuthStatus({ isAuthenticated: false, isAdmin: false, user: null });
        setAuthLoading(false);
      });
  }, []);

  // Fetch available brands and analytics only if authenticated as admin
  useEffect(() => {
    if (authStatus?.isAdmin) {
      fetch('/admin/api/brands')
        .then(res => res.json())
        .then(data => {
          if (data.brands) {
            setAvailableBrands(data.brands);
          }
        })
        .catch(err => console.error('Failed to fetch brands:', err));
      
      // Auto-fetch analytics on load
      fetch(`/admin/api/analytics?days=${analyticsDays}`)
        .then(res => res.json())
        .then(data => setAnalytics(data))
        .catch(err => console.error('Failed to fetch analytics:', err));
    }
  }, [authStatus?.isAdmin]);

  // Fetch webhook logs
  const fetchWebhookLogs = async () => {
    setLogsLoading(true);
    try {
      const response = await fetch('/admin/api/webhook-logs');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      setWebhookLogs(data.logs || []);
    } catch (error) {
      console.error('Failed to fetch webhook logs:', error);
      toast({
        title: 'Error',
        description: 'Failed to load webhook logs',
        variant: 'destructive',
      });
    } finally {
      setLogsLoading(false);
    }
  };

  // Fetch analytics data
  const fetchAnalytics = async (days: number = 30) => {
    setAnalyticsLoading(true);
    try {
      const response = await fetch(`/admin/api/analytics?days=${days}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      setAnalytics(data);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
      toast({
        title: 'Error',
        description: 'Failed to load analytics data',
        variant: 'destructive',
      });
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const handleManualEntry = async () => {
    if (!manualEntry.brand || !manualEntry.sku || !manualEntry.serialNumber || !manualEntry.dateScanned) {
      toast({
        title: 'Missing Fields',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    setManualLoading(true);
    try {
      const response = await fetch('/admin/api/serial-mapping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(manualEntry),
      });

      const result = await response.json();

      if (result.success) {
        toast({
          title: 'Serial Mapping Created',
          description: `Successfully created mapping for ${manualEntry.serialNumber}`,
        });
        // Reset form but keep brand and date
        setManualEntry(prev => ({
          ...prev,
          sku: '',
          serialNumber: '',
        }));
      } else {
        toast({
          title: 'Creation Failed',
          description: result.error || 'Unknown error',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive',
      });
    } finally {
      setManualLoading(false);
    }
  };

  const fetchFtpStatus = async () => {
    setFtpStatusLoading(true);
    try {
      const response = await fetch('/admin/api/ftp/status');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: FtpStatus = await response.json();
      setFtpStatus(data);
    } catch (error) {
      console.error('Failed to fetch FTP status:', error);
    } finally {
      setFtpStatusLoading(false);
    }
  };

  const handleFtpImport = async () => {
    setFtpLoading(true);
    try {
      const response = await fetch('/admin/api/import-from-ftp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await response.json().catch(() => ({ success: false, message: 'Invalid server response' }));

      const totalProcessed = data.totalRecordsProcessed ?? 0;
      const totalImported = data.totalRecordsImported ?? 0;

      const normalized: ImportResult = {
        success: !!data.success,
        recordsProcessed: totalProcessed,
        recordsImported: totalImported,
        errors: data.errors || [],
        warnings: data.warnings || [],
        skippedLines: data.totalSkippedLines ?? 0,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      setLastResult(normalized);

      // Refresh webhook logs so the new entry shows up immediately if user switches to that tab
      fetchWebhookLogs();

      if (normalized.success) {
        toast({
          title: 'Import Successful',
          description: data.message || `Imported ${totalImported} serial numbers`,
        });
      } else {
        toast({
          title: 'Import Failed',
          description: data.message || normalized.errors.join(', ') || 'Unknown error',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Import Error',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive',
      });
    } finally {
      setFtpLoading(false);
    }
  };

  const handleCsvImport = async () => {
    if (!csvContent.trim()) {
      toast({
        title: 'No CSV Content',
        description: 'Please paste CSV content to import',
        variant: 'destructive',
      });
      return;
    }

    setCsvLoading(true);
    try {
      const response = await fetch('/api/import/csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvContent }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error occurred' }));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const result: ImportResult = await response.json();
      setLastResult(result);

      if (result.success) {
        toast({
          title: 'Import Successful',
          description: `Imported ${result.recordsImported} serial numbers`,
        });
        setCsvContent('');
      } else {
        toast({
          title: 'Import Failed',
          description: result.errors?.join(', ') || 'Unknown error',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Import Error',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive',
      });
    } finally {
      setCsvLoading(false);
    }
  };

  const handleFileImport = async () => {
    if (!selectedFile) {
      toast({
        title: 'No File Selected',
        description: 'Please select a CSV file to import',
        variant: 'destructive',
      });
      return;
    }

    setFileLoading(true);
    try {
      const csvContent = await selectedFile.text();

      const response = await fetch('/admin/api/import-serial-mappings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvContent }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error occurred' }));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const result: ImportResult = await response.json();
      setLastResult(result);

      if (result.success) {
        toast({
          title: 'Import Successful',
          description: `Imported ${result.recordsImported} serial mappings`,
        });
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        toast({
          title: 'Import Failed',
          description: result.errors?.join(', ') || 'Unknown error',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Import Error',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive',
      });
    } finally {
      setFileLoading(false);
    }
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Checking authentication...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - show login prompt
  if (!authStatus?.isAuthenticated) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-black text-white h-16 flex items-center px-4">
          <div className="flex items-center gap-3">
            <Database className="h-6 w-6" />
            <h1 className="text-xl font-semibold">Admin Panel</h1>
          </div>
        </header>
        
        <div className="container mx-auto p-4 max-w-md">
          <Card className="mt-20">
            <CardHeader className="text-center">
              <div className="mx-auto w-12 h-12 bg-muted rounded-full flex items-center justify-center mb-4">
                <LogIn className="h-6 w-6" />
              </div>
              <CardTitle>Authentication Required</CardTitle>
              <CardDescription>
                Please log in to access the admin panel
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                className="w-full" 
                size="lg"
                onClick={() => window.location.href = '/auth/login?returnTo=/admin'}
                data-testid="button-login"
              >
                <LogIn className="mr-2 h-4 w-4" />
                Log in with Auth0
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Authenticated but not an admin - show access denied
  if (!authStatus?.isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-black text-white h-16 flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Database className="h-6 w-6" />
            <h1 className="text-xl font-semibold">Admin Panel</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm">{authStatus.user?.email}</span>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.location.href = '/auth/logout'}
              data-testid="button-logout"
              className="text-white border-white hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        
        <div className="container mx-auto p-4 max-w-md">
          <Card className="mt-20 border-destructive">
            <CardHeader className="text-center">
              <div className="mx-auto w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
                <ShieldAlert className="h-6 w-6 text-destructive" />
              </div>
              <CardTitle>Access Denied</CardTitle>
              <CardDescription>
                You don't have permission to access this page. 
                The "QR Medallion Admin" role is required.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Logged in as: {authStatus.user?.email}
              </p>
              <Button 
                variant="outline"
                onClick={() => window.location.href = '/auth/logout'}
                data-testid="button-logout-denied"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Log out
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Authenticated as admin - show full admin panel
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-black text-white h-16 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <Database className="h-6 w-6" />
          <h1 className="text-xl font-semibold">Admin Panel</h1>
        </div>
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            <AvatarImage src={authStatus.user?.picture} alt={authStatus.user?.name} />
            <AvatarFallback>
              <User className="h-4 w-4" />
            </AvatarFallback>
          </Avatar>
          <span className="text-sm hidden sm:inline">{authStatus.user?.name || authStatus.user?.email}</span>
          <Button 
            variant="outline" 
            size="icon"
            onClick={() => window.location.href = '/auth/logout'}
            data-testid="button-logout"
            className="text-white border-white hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="container mx-auto p-4 max-w-4xl">
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Serial Number Import</CardTitle>
            <CardDescription>
              Import serial number to SKU mappings from FTP or CSV
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="analytics" className="w-full">
              <TabsList className="grid w-full grid-cols-6">
                <TabsTrigger value="analytics" data-testid="tab-analytics" onClick={() => fetchAnalytics(analyticsDays)}>
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Analytics
                </TabsTrigger>
                <TabsTrigger value="manual" data-testid="tab-manual">
                  <PlusCircle className="w-4 h-4 mr-2" />
                  Manual Entry
                </TabsTrigger>
                <TabsTrigger value="file" data-testid="tab-file">
                  <FileUp className="w-4 h-4 mr-2" />
                  File Upload
                </TabsTrigger>
                <TabsTrigger value="csv" data-testid="tab-csv">
                  <Upload className="w-4 h-4 mr-2" />
                  CSV Paste
                </TabsTrigger>
                <TabsTrigger value="ftp" data-testid="tab-ftp" onClick={fetchFtpStatus}>
                  <Download className="w-4 h-4 mr-2" />
                  FTP Import
                </TabsTrigger>
                <TabsTrigger value="logs" data-testid="tab-logs" onClick={fetchWebhookLogs}>
                  <History className="w-4 h-4 mr-2" />
                  Logs
                </TabsTrigger>
              </TabsList>

              <TabsContent value="analytics" className="space-y-6">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    View usage metrics for your QR code product lookup app
                  </p>
                  <div className="flex items-center gap-2">
                    <Select
                      value={analyticsDays.toString()}
                      onValueChange={(value) => {
                        const days = parseInt(value);
                        setAnalyticsDays(days);
                        fetchAnalytics(days);
                      }}
                    >
                      <SelectTrigger className="w-32" data-testid="select-analytics-period">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="7">Last 7 days</SelectItem>
                        <SelectItem value="30">Last 30 days</SelectItem>
                        <SelectItem value="90">Last 90 days</SelectItem>
                        <SelectItem value="365">Last year</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => fetchAnalytics(analyticsDays)}
                      disabled={analyticsLoading}
                      data-testid="button-refresh-analytics"
                    >
                      {analyticsLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <TrendingUp className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {analyticsLoading && !analytics ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : analytics ? (
                  <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-4">
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-3">
                            <div className="rounded-full bg-blue-100 dark:bg-blue-900/20 p-3">
                              <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                              <p className="text-2xl font-bold" data-testid="stat-total-lookups">{analytics.totalLookups}</p>
                              <p className="text-sm text-muted-foreground">Product Lookups</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-3">
                            <div className="rounded-full bg-green-100 dark:bg-green-900/20 p-3">
                              <FileDown className="h-5 w-5 text-green-600 dark:text-green-400" />
                            </div>
                            <div>
                              <p className="text-2xl font-bold" data-testid="stat-total-downloads">{analytics.totalDownloads}</p>
                              <p className="text-sm text-muted-foreground">Document Downloads</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-3">
                            <div className="rounded-full bg-purple-100 dark:bg-purple-900/20 p-3">
                              <Shield className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                            </div>
                            <div>
                              <p className="text-2xl font-bold" data-testid="stat-total-warranty">{analytics.totalWarrantyClicks}</p>
                              <p className="text-sm text-muted-foreground">Warranty Claims</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {Object.keys(analytics.lookupsByBrand).length > 0 && (
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">Lookups by Brand</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            {Object.entries(analytics.lookupsByBrand)
                              .sort(([, a], [, b]) => b - a)
                              .map(([brand, count]) => (
                                <div key={brand} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                                  <span className="font-medium">{brand}</span>
                                  <span className="text-muted-foreground">{count}</span>
                                </div>
                              ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {Object.keys(analytics.downloadsByType).length > 0 && (
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">Downloads by Document Type</CardTitle>
                          <CardDescription>Breakdown of downloaded document types</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            {Object.entries(analytics.downloadsByType)
                              .sort(([, a], [, b]) => b - a)
                              .map(([docType, count]) => (
                                <div key={docType} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                                  <div className="flex items-center gap-2">
                                    {getDocumentTypeIcon(docType)}
                                    <span className="font-medium">{docType}</span>
                                  </div>
                                  <span className="text-muted-foreground tabular-nums">{count}</span>
                                </div>
                              ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {analytics.totalLookups === 0 && analytics.totalDownloads === 0 && analytics.totalWarrantyClicks === 0 && (
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          No analytics data recorded yet. Events will appear here as users interact with your app.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                ) : (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      Click the refresh button to load analytics data
                    </AlertDescription>
                  </Alert>
                )}
              </TabsContent>

              <TabsContent value="manual" className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">
                  Manually create a single serial number to SKU mapping
                </p>
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="manual-brand">Brand</Label>
                    <Select
                      value={manualEntry.brand}
                      onValueChange={(value) => setManualEntry({ ...manualEntry, brand: value })}
                    >
                      <SelectTrigger id="manual-brand" data-testid="select-manual-brand">
                        <SelectValue placeholder="Select a brand" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableBrands.map((brand) => (
                          <SelectItem key={brand} value={brand}>
                            {brand}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="manual-sku">SKU</Label>
                    <Input
                      id="manual-sku"
                      data-testid="input-manual-sku"
                      placeholder="e.g., SH40-44-CH-CR"
                      value={manualEntry.sku}
                      onChange={(e) => setManualEntry({ ...manualEntry, sku: e.target.value })}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="manual-serial">Serial Number</Label>
                    <Input
                      id="manual-serial"
                      data-testid="input-manual-serial"
                      placeholder="e.g., S0000000001"
                      value={manualEntry.serialNumber}
                      onChange={(e) => setManualEntry({ ...manualEntry, serialNumber: e.target.value })}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="manual-date">Scanned On</Label>
                    <Input
                      id="manual-date"
                      data-testid="input-manual-date"
                      type="date"
                      value={manualEntry.dateScanned}
                      onChange={(e) => setManualEntry({ ...manualEntry, dateScanned: e.target.value })}
                    />
                  </div>

                  <Button
                    data-testid="button-manual-create"
                    onClick={handleManualEntry}
                    disabled={manualLoading || !manualEntry.brand || !manualEntry.sku || !manualEntry.serialNumber}
                    className="w-full"
                  >
                    {manualLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Create Serial Mapping
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="file" className="space-y-4">
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="file-input">Select CSV File</Label>
                    <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <input
                        ref={fileInputRef}
                        id="file-input"
                        type="file"
                        accept=".csv"
                        className="hidden"
                        data-testid="input-file"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      />
                      <FileUp className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm font-medium">
                        {selectedFile ? selectedFile.name : 'Click to select a CSV file'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Required columns: serial_number, sku, brand, date_scanned
                      </p>
                    </div>
                  </div>

                  <Button
                    data-testid="button-file-import"
                    onClick={handleFileImport}
                    disabled={fileLoading || !selectedFile}
                    className="w-full"
                  >
                    {fileLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        Import from File
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="ftp" className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  FTP credentials and file paths are configured via environment secrets. The nightly cron runs at 11:45 PM EST automatically — use the button below to run it on demand.
                </p>

                {ftpStatusLoading && !ftpStatus ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : ftpStatus ? (
                  <div className="space-y-4">
                    {!ftpStatus.configured && (
                      <Alert variant="destructive" data-testid="alert-ftp-missing">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          Missing required secret{ftpStatus.missing.length > 1 ? 's' : ''}: {ftpStatus.missing.join(', ')}.
                          Set them in the Secrets pane, then reload.
                        </AlertDescription>
                      </Alert>
                    )}

                    <div className="border border-border rounded-md p-4 space-y-3" data-testid="card-ftp-config">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">Active configuration</p>
                        <span
                          className={`text-xs px-2 py-1 rounded font-medium ${
                            ftpStatus.configured
                              ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                              : 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400'
                          }`}
                          data-testid="badge-ftp-status"
                        >
                          {ftpStatus.configured ? 'Ready' : 'Incomplete'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground">Host</p>
                          <p className="font-mono break-all" data-testid="text-ftp-host">
                            {ftpStatus.host || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Port</p>
                          <p className="font-mono">{ftpStatus.port}{ftpStatus.secure ? ' (FTPS)' : ''}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">User</p>
                          <p className="font-mono break-all" data-testid="text-ftp-user">
                            {ftpStatus.user || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Password</p>
                          <p className="font-mono">{ftpStatus.hasPassword ? '••••••••' : 'not set'}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-muted-foreground">Remote path</p>
                          <p className="font-mono break-all" data-testid="text-ftp-path">
                            {ftpStatus.path || '—'}
                          </p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-muted-foreground">
                            File{ftpStatus.filenames.length === 1 ? '' : 's'} ({ftpStatus.filenames.length})
                          </p>
                          {ftpStatus.filenames.length > 0 ? (
                            <ul className="font-mono text-xs space-y-1 mt-1" data-testid="list-ftp-files">
                              {ftpStatus.filenames.map((f) => (
                                <li key={f} className="break-all">• {f}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="font-mono">—</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <Button
                      data-testid="button-ftp-import"
                      onClick={handleFtpImport}
                      disabled={ftpLoading || !ftpStatus.configured}
                      className="w-full"
                    >
                      {ftpLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Running FTP import...
                        </>
                      ) : (
                        <>
                          <Download className="mr-2 h-4 w-4" />
                          Run FTP Import Now
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={fetchFtpStatus}
                      disabled={ftpStatusLoading}
                      data-testid="button-ftp-refresh"
                      className="w-full"
                    >
                      {ftpStatusLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      Refresh status
                    </Button>
                  </div>
                ) : (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>Unable to load FTP configuration.</AlertDescription>
                  </Alert>
                )}
              </TabsContent>

              <TabsContent value="csv" className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">For importing products from Salsify or manual CSV content</p>
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="csv-content">CSV Content</Label>
                    <Textarea
                      id="csv-content"
                      data-testid="textarea-csv-content"
                      placeholder="serial_number,sku,brand&#10;SN-2024-001,SH40-44-CH-CR,Neptune&#10;SN-2024-002,SC-4K-2024,SecureVision"
                      value={csvContent}
                      onChange={(e) => setCsvContent(e.target.value)}
                      rows={10}
                      className="font-mono text-sm"
                    />
                    <p className="text-sm text-muted-foreground">
                      Format: serial_number,sku,brand (one per line)
                    </p>
                  </div>

                  <Button
                    data-testid="button-csv-import"
                    onClick={handleCsvImport}
                    disabled={csvLoading}
                    className="w-full"
                  >
                    {csvLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        Import CSV
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="logs" className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">
                  View recent webhook import activity and status
                </p>
                {logsLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : webhookLogs.length === 0 ? (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>No webhook logs found</AlertDescription>
                  </Alert>
                ) : (
                  <div className="space-y-4">
                    {webhookLogs.map((log) => {
                      const isFtp = log.source === 'ftp';
                      const sourceLabel = isFtp ? 'FTP' : 'Salsify';
                      const statusClass =
                        log.status === 'succeeded'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                          : log.status === 'partial'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400'
                            : log.status === 'importing'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400'
                              : 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
                      return (
                      <div key={log.id} className="border border-border rounded-lg p-4 space-y-2" data-testid={`row-webhook-log-${log.id}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-xs px-2 py-1 rounded font-medium ${
                                  isFtp
                                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400'
                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400'
                                }`}
                                data-testid={`badge-source-${log.id}`}
                              >
                                {sourceLabel}
                              </span>
                              {log.payloadType && (
                                <span className="text-xs bg-muted px-2 py-1 rounded">
                                  {log.payloadType}
                                </span>
                              )}
                              {log.locale && (
                                <span className="text-xs bg-muted px-2 py-1 rounded">
                                  {log.locale}
                                </span>
                              )}
                              <p className="text-sm text-muted-foreground">
                                {new Date(log.receivedAt).toLocaleString()}
                              </p>
                            </div>
                            {isFtp && log.brand && (
                              <p className="text-xs text-muted-foreground mt-1 break-all">
                                Files: {log.brand}
                              </p>
                            )}
                            {log.durationMs && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Duration: {formatDuration(log.durationMs)}
                              </p>
                            )}
                          </div>
                          <div
                            className={`px-3 py-1 rounded-md text-sm font-medium whitespace-nowrap ml-4 ${statusClass}`}
                          >
                            {log.status}
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <div>
                            <p className="text-muted-foreground">{isFtp ? 'Records Imported' : 'Products'}</p>
                            <p className="font-semibold">{log.productsCount || 0}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">{isFtp ? 'Records Processed' : 'Localized'}</p>
                            <p className="font-semibold">{log.localizedProductsCount || 0}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">{isFtp ? 'Files OK' : 'Assets'}</p>
                            <p className="font-semibold">{log.assetsCount || 0}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">{isFtp ? 'Files Failed' : 'Documents'}</p>
                            <p className="font-semibold">{log.documentsCount || 0}</p>
                          </div>
                        </div>
                        {log.errorMessage && (
                          <Alert variant="destructive" className="mt-2">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription className="text-xs">
                              {log.errorMessage}
                            </AlertDescription>
                          </Alert>
                        )}
                      </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            </Tabs>

            {lastResult && (
              <Alert className={`mt-6 ${lastResult.success ? 'border-green-500' : 'border-destructive'}`}>
                {lastResult.success ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-destructive" />
                )}
                <AlertDescription>
                  <div className="space-y-1">
                    <p className="font-medium">
                      {lastResult.success ? 'Import Successful' : 'Import Failed'}
                    </p>
                    <p className="text-sm">
                      Records processed: {lastResult.recordsProcessed}
                    </p>
                    <p className="text-sm">
                      Records imported: {lastResult.recordsImported}
                    </p>
                    {lastResult.skippedLines !== undefined && lastResult.skippedLines > 0 && (
                      <p className="text-sm text-amber-700 dark:text-amber-400" data-testid="text-skipped-lines">
                        Skipped rows (missing required values): {lastResult.skippedLines}
                      </p>
                    )}
                    {lastResult.errors && lastResult.errors.length > 0 && (
                      <div className="mt-2">
                        <p className="text-sm font-medium">Errors:</p>
                        <ul className="text-sm list-disc list-inside">
                          {lastResult.errors.map((error, i) => (
                            <li key={i}>{error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {lastResult.warnings && lastResult.warnings.length > 0 && (
                      <details className="mt-2">
                        <summary className="text-sm font-medium cursor-pointer text-amber-700 dark:text-amber-400">
                          Skipped row details ({lastResult.warnings.length})
                        </summary>
                        <ul className="text-xs list-disc list-inside mt-1 max-h-40 overflow-y-auto">
                          {lastResult.warnings.slice(0, 100).map((w, i) => (
                            <li key={i} className="font-mono">{w}</li>
                          ))}
                          {lastResult.warnings.length > 100 && (
                            <li className="italic">… and {lastResult.warnings.length - 100} more</li>
                          )}
                        </ul>
                      </details>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
