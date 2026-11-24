import { Link } from 'react-router-dom'

import { APP_NAME } from '@/lib/constants'
import { cn } from '@/lib/utils'

/**
 * The UniServe mark: the "U" monogram inside a shield (a safe place to raise a
 * concern), on a black tile. Drawn on a 32 grid so it stays crisp from the
 * 16px favicon up to larger badges. `public/favicon.svg` is the same drawing;
 * keep the two in step.
 */
export function BrandGlyph({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-[28%] text-white',
        'bg-[linear-gradient(150deg,#3a3a3a_0%,#111_55%,#000_100%)]',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.25)]',
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="size-[82%]" aria-hidden="true">
        <path
          d="M16 4.6 25.2 8.1v7.2c0 5.6-3.9 10.1-9.2 12.1-5.3-2-9.2-6.5-9.2-12.1V8.1L16 4.6Z"
          fill="currentColor"
        />
        <path
          d="M11.5 10.6v4.9a4.5 4.5 0 0 0 9 0v-4.9"
          fill="none"
          stroke="#111"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

/** The mark plus the name. `withTagline` adds the institution line beneath (public pages). */
export function Brandmark({
  to = '/',
  size = 'md',
  withTagline = false,
  className,
}: {
  to?: string
  size?: 'sm' | 'md'
  withTagline?: boolean
  className?: string
}) {
  const uni = APP_NAME.slice(0, 3)
  const rest = APP_NAME.slice(3)

  return (
    <Link
      to={to}
      aria-label={`${APP_NAME} home`}
      className={cn(
        'group flex shrink-0 items-center gap-2.5 rounded-md text-ink-900',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
        className,
      )}
    >
      <BrandGlyph
        className={cn(
          'transition-transform duration-200 ease-out group-hover:-rotate-3 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:transform-none',
          size === 'sm' ? 'size-7' : withTagline ? 'size-9' : 'size-8',
        )}
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn('tracking-[-0.02em]', size === 'sm' ? 'text-[15px]' : 'text-[17px]')}
          aria-hidden="true"
        >
          <span className="font-bold">{uni}</span>
          <span className="font-medium text-ink-600">{rest}</span>
        </span>
        {withTagline ? (
          <span
            className="mt-1 hidden text-[10.5px] font-medium tracking-[0.08em] text-ink-500 uppercase sm:block"
            aria-hidden="true"
          >
            GNDEC · Grievance Portal
          </span>
        ) : null}
      </span>
    </Link>
  )
}
