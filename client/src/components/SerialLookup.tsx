import { useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface SerialLookupProps {
  onLookup: (serial: string) => void;
}

export default function SerialLookup({ onLookup }: SerialLookupProps) {
  const [serial, setSerial] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (serial.trim()) {
      onLookup(serial.trim());
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md p-8 space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-title">
            Product Lookup
          </h1>
          <p className="text-muted-foreground" data-testid="text-subtitle">
            Enter a serial number to view product details
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Enter serial number"
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              className="pl-10"
              data-testid="input-serial"
            />
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!serial.trim()}
            data-testid="button-lookup"
          >
            Lookup Product
          </Button>
        </form>

        <div className="pt-4 border-t space-y-2">
          <p className="text-sm text-muted-foreground text-center">
            Try these serial numbers:
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSerial('Olitest1337')}
              data-testid="button-example-1"
            >
              Olitest1337
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSerial('Marctest1337')}
              data-testid="button-example-2"
            >
              Marctest1337
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
