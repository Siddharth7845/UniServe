import { ExternalLink, Menu } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import { Brandmark } from '@/components/layout/Brandmark'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/hooks/useAuth'
import { INSTITUTION, ROLE_META, UNIFOUND_URL } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface PublicNavItem {
  label: string
  /** Internal route. Omitted for the external Unifound link. */
  to?: string
  /** External address, opened in a new tab. */
  href?: string
}

/** The same five entries everywhere, in the order the brief asks for. */
const NAV: PublicNavItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Student', to: '/login/student' },
  { label: 'Staff', to: '/login/staff' },
  { label: 'Unifound', href: UNIFOUND_URL },
  { label: 'Admin', to: '/login/admin' },
]

const linkClass = (active: boolean) =>
  cn(
    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13.5px] transition-colors duration-150',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
    active
      ? 'bg-ink-900 font-medium text-white'
      : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
  )

/**
 * Top bar for the public pages: the home page and the three sign-in pages.
 * Brand on the far left, then Home, Student, Staff, Unifound and Admin.
 */
export function PublicNavbar() {
  const { user } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  const isActive = (item: PublicNavItem) =>
    item.to === '/' ? location.pathname === '/' : item.to ? location.pathname === item.to : false

  return (
    <header className="sticky top-0 z-40 border-b border-ink-200 bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Brandmark to="/" withTagline />

        <nav aria-label="Main" className="ml-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.label}>
                {item.href ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass(false)}
                  >
                    {item.label}
                    <ExternalLink className="size-3" aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <NavLink
                    to={item.to ?? '/'}
                    end
                    aria-current={isActive(item) ? 'page' : undefined}
                    className={linkClass(isActive(item))}
                  >
                    {item.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {user ? (
          <Button asChild variant="primary" size="sm" className="ml-2 hidden md:inline-flex">
            <Link to={ROLE_META[user.role].home}>Open my portal</Link>
          </Button>
        ) : null}

        <div className="ml-auto md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu aria-hidden="true" />
                <span className="sr-only">Open navigation</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>
                  <Brandmark to="/" size="sm" />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex-1 overflow-y-auto p-3">
                <ul className="grid gap-0.5">
                  {NAV.map((item) => (
                    <li key={item.label}>
                      {/* No <SheetClose asChild>: it would turn NavLink's className
                          function into a string. Each link closes the menu itself. */}
                      {item.href ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setOpen(false)
                          }}
                          className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-ink-600 hover:bg-ink-100 hover:text-ink-900"
                        >
                          {item.label}
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <NavLink
                          onClick={() => {
                            setOpen(false)
                          }}
                          to={item.to ?? '/'}
                          end
                          className={({ isActive: active }) =>
                            cn(
                              'flex items-center rounded-md px-3 py-2.5 text-sm transition-colors',
                              active
                                ? 'bg-ink-900 font-medium text-white'
                                : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
                            )
                          }
                        >
                          {item.label}
                        </NavLink>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
              <p className="border-t border-ink-100 px-4 py-3 text-[11.5px] text-ink-400">
                {INSTITUTION}
              </p>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
