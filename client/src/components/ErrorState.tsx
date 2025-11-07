import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  onNewSearch: () => void;
}

export default function ErrorState({ message, onRetry, onNewSearch }: ErrorStateProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md p-8 space-y-6 text-center">
        <div className="flex justify-center">
          <div className="rounded-full bg-destructive/10 p-3">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-semibold" data-testid="text-error-title">
            Product Not Found
          </h2>
          <p className="text-muted-foreground" data-testid="text-error-message">
            {message}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {onRetry && (
            <Button onClick={onRetry} data-testid="button-retry">
              Try Again
            </Button>
          )}
          <Button
            variant="outline"
            onClick={onNewSearch}
            data-testid="button-new-search"
          >
            New Search
          </Button>
        </div>
      </Card>
    </div>
  );
}
