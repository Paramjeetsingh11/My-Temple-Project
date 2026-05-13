'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Building2 } from 'lucide-react';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  fallbackType?: 'temple' | 'user' | 'general';
}

export function ImageWithFallback({ 
  src, 
  alt, 
  className = "", 
  width, 
  height,
  fallbackType = 'temple' 
}: ImageWithFallbackProps) {
  const [error, setError] = useState(false);

  const renderFallback = () => (
    <div className={`bg-gray-100 flex items-center justify-center border ${className}`} style={{ width, height }}>
      {fallbackType === 'temple' ? (
        <Building2 className="text-gray-400 w-1/2 h-1/2" />
      ) : (
        <div className="text-gray-400 font-medium">No Image</div>
      )}
    </div>
  );

  if (error || !src) {
    return renderFallback();
  }

  // If width and height are provided, use Next.js Image
  if (width && height) {
    return (
      <Image
        src={src}
        alt={alt}
        className={className}
        width={width}
        height={height}
        onError={() => setError(true)}
        unoptimized={src.startsWith('http')} // Often necessary for external URLs in dev
      />
    );
  }

  // Fallback to standard img for flexible layouts where width/height aren't fixed
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setError(true)}
    />
  );
}

export default ImageWithFallback;
