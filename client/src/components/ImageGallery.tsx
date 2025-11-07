import { useState } from 'react';
import { cn } from '@/lib/utils';

interface ImageGalleryProps {
  images: string[];
  alt: string;
}

export default function ImageGallery({ images, alt }: ImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (!images || images.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="aspect-square rounded-lg border overflow-hidden bg-muted">
        <img
          src={images[selectedIndex]}
          alt={`${alt} - Main view`}
          className="w-full h-full object-cover"
          data-testid="img-main-product"
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((image, index) => (
            <button
              key={index}
              onClick={() => setSelectedIndex(index)}
              className={cn(
                "flex-shrink-0 w-20 h-20 rounded-md overflow-hidden border-2 transition-colors hover-elevate",
                selectedIndex === index
                  ? "border-primary"
                  : "border-transparent"
              )}
              data-testid={`button-thumbnail-${index}`}
            >
              <img
                src={image}
                alt={`${alt} - View ${index + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
