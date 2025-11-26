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
      <Card className="w-full max-w-md md:max-w-lg lg:max-w-xl p-8 md:p-10 space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight" data-testid="text-title">
            Product Lookup
          </h1>
          <p className="text-muted-foreground md:text-base" data-testid="text-subtitle">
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
      </Card>
    </div>
  );
}
