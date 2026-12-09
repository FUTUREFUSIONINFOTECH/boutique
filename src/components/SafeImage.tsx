import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveBoutiqueImageUrl } from '../data/seedData';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackLabel?: string;
  draggable?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = '',
  style,
  fallbackLabel,
  draggable = false,
}: SafeImageProps) {
  const resolvedSrc = resolveBoutiqueImageUrl(src);
  const [failed, setFailed] = useState(false);

  // Retry when a product/category image URL changes (e.g. editing a product).
  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 b360-surface-strong b360-muted select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-6 h-6 opacity-50" />
        <span className="text-xs text-center px-4 max-w-[180px] truncate">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="eager"
      decoding="async"
      draggable={draggable}
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
