import { useState } from 'react';
import { Newspaper } from 'lucide-react';
import { cn } from '../utils/helpers';

/**
 * Photo of a legal update. Imported news photos live on the publisher's site, so they can fail to load;
 * then (or when there is no photo) a calm placeholder with the publisher's name is shown instead.
 * No referrer is sent, so publishers don't see admin URLs.
 */
export default function NewsImage({ src, alt = '', label, className }) {
  const [failed, setFailed] = useState(false);
  const usable = src && /^https:\/\//.test(src) && !failed;

  if (!usable) {
    return (
      <div className={cn('flex flex-col items-center justify-center gap-2 bg-linear-to-br from-navy-soft to-surface-sunk text-navy/60', className)}>
        <Newspaper className="h-8 w-8" />
        {label && <span className="max-w-[80%] truncate text-xs font-semibold tracking-wider uppercase">{label}</span>}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('bg-surface-sunk object-cover', className)}
    />
  );
}
