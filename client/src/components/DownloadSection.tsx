import { FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface DownloadFile {
  name: string;
  type: string;
  size: string;
}

interface DownloadSectionProps {
  title: string;
  files: DownloadFile[];
}

export default function DownloadSection({ title, files }: DownloadSectionProps) {
  if (!files || files.length === 0) return null;

  const handleDownload = (fileName: string) => {
    console.log('Downloading:', fileName);
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold" data-testid="text-section-title">
        {title}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {files.map((file, index) => (
          <Card
            key={index}
            className="p-4 flex items-center justify-between gap-4"
            data-testid={`card-file-${index}`}
          >
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <FileText className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate" data-testid={`text-file-name-${index}`}>
                  {file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {file.type} • {file.size}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleDownload(file.name)}
              data-testid={`button-download-${index}`}
            >
              <Download className="h-4 w-4" />
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
