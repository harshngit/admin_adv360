import { cn } from '../../utils/helpers';

// The emblem is mostly navy, so on dark backgrounds it sits on a light "seal" to stay legible.
// Inset comes from shrinking the image (not % padding, which CSS measures against the parent's width).
const PLATES = {
  dark: {
    box: 'dark:rounded-full dark:bg-white dark:ring-1 dark:ring-gold/40',
    img: 'h-full w-full dark:h-[88%] dark:w-[88%]',
  },
  always: {
    box: 'rounded-full bg-white ring-1 ring-gold/40 shadow-card',
    img: 'h-[88%] w-[88%]',
  },
  none: { box: '', img: 'h-full w-full' },
};

/**
 * The Advo360 emblem.
 * plate: 'dark' (light backing only in dark mode, default) | 'always' (on navy or photos) | 'none'
 */
export function LogoMark({ className, plate = 'dark' }) {
  const p = PLATES[plate] || PLATES.dark;
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center overflow-hidden', p.box, className || 'h-10 w-10')}>
      <img
        src="/logo.png"
        alt="Advo360"
        width="256"
        height="256"
        draggable="false"
        className={cn('object-contain select-none', p.img)}
      />
    </span>
  );
}

export default function Logo({ subtitle = 'Admin console', light = false, plate, className, large = false }) {
  return (
    <div className={cn('flex items-center', large ? 'gap-4' : 'gap-3', className)}>
      <LogoMark plate={plate ?? (light ? 'always' : 'dark')} className={large ? 'h-14 w-14' : undefined} />
      <div className="min-w-0 leading-tight">
        <p className={cn('font-semibold tracking-tight', large ? 'text-lg' : 'text-[15px]', light ? 'text-white' : 'text-ink')}>Advocate 360</p>
        {subtitle && <p className={cn('text-xs', light ? 'text-white/50' : 'text-ink-3')}>{subtitle}</p>}
      </div>
    </div>
  );
}
