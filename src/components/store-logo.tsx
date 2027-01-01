"use client";

import { useState } from "react";

const DEFAULT_LOGO = "/icons/logo/access-logo.jpeg";

export function StoreLogo({
  src,
  alt,
  className,
  fallbackClassName,
}: {
  src?: string | null;
  alt: string;
  className: string;
  fallbackClassName?: string;
}) {
  const initial = src || DEFAULT_LOGO;
  const [current, setCurrent] = useState(initial);
  const [useFallback, setUseFallback] = useState(false);

  // If src prop changes between renders, reset via key at call site when needed.
  if (useFallback) {
    return (
      <div className={fallbackClassName || className} aria-label={alt}>
        {alt.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={current}
      alt={alt}
      className={className}
      onError={() => {
        if (current !== DEFAULT_LOGO) {
          setCurrent(DEFAULT_LOGO);
        } else {
          setUseFallback(true);
        }
      }}
    />
  );
}
