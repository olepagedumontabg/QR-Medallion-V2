import { CheckCircle2 } from 'lucide-react';

interface FeaturesListProps {
  features: string[];
}

export default function FeaturesList({ features }: FeaturesListProps) {
  if (!features || features.length === 0) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {features.map((feature, index) => (
        <div
          key={index}
          className="flex items-center gap-2"
          data-testid={`feature-${index}`}
        >
          <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
          <span className="text-sm">{feature}</span>
        </div>
      ))}
    </div>
  );
}
