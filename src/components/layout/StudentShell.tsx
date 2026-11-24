import { FilePlus2, HelpCircle, ListChecks, Menu, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

import { Brandmark } from '@/components/layout/Brandmark'
import { NotificationBell } from '@/components/layout/NotificationBell'
import { UserMenu } from '@/components/layout/UserMenu'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { INSTITUTION, INSTITUTION_CREST } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const NAV: NavItem[] = [
  { to: '/student/complaints', label: 'My complaints', icon: ListChecks },
  { to: '/student/complaints/new', label: 'Submit complaint', icon: FilePlus2 },
  { to: '/student/help', label: 'Help', icon: HelpCircle },
]

/**
 * Student chrome: a single horizontal bar. Students visit a handful of pages,
 * so a sidebar would spend permanent width on navigation they rarely need.
 */
export function StudentShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-ink-200 bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              {/* The horizontal nav needs ~1024px before its labels stop
                  wrapping, so the sheet covers everything below lg. */}
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu aria-hidden="true" />
                <span className="sr-only">Open navigation</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>
                  <Brandmark to="/student/complaints" size="sm" />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex-1 overflow-y-auto p-3">
                <ul className="grid gap-0.5">
                  {NAV.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        onClick={() => {
                          setMenuOpen(false)
                        }}
                        to={item.to}
                        end={item.to === '/student/complaints'}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors',
                            isActive
                              ? 'bg-brand-50 font-medium text-brand-700'
                              : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
                          )
                        }
                      >
                        <item.icon className="size-4" aria-hidden="true" />
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                  <li>
                    <NavLink
                      onClick={() => {
                        setMenuOpen(false)
                      }}
                      to="/student/profile"
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors',
                          isActive
                            ? 'bg-brand-50 font-medium text-brand-700'
                            : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
                        )
                      }
                    >
                      <User className="size-4" aria-hidden="true" />
                      Profile
                    </NavLink>
                  </li>
                </ul>
              </nav>
              <p className="border-t border-ink-100 px-4 py-3 text-[11.5px] text-ink-400">
                {INSTITUTION}
              </p>
            </SheetContent>
          </Sheet>

          <Brandmark to="/student/complaints" />

          <nav aria-label="Main" className="ml-4 hidden lg:block">
            <ul className="flex items-center gap-0.5">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/student/complaints'}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-md px-3 py-1.5 text-[13.5px] transition-colors duration-150',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
                        isActive
                          ? 'bg-brand-50 font-medium text-brand-700'
                          : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <NotificationBell to="/student/notifications" />
            <UserMenu />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Keyed on pathname so each route mounts fresh and animates in once. */}
        <div key={location.pathname} className="animate-rise">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-ink-200 bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11.5px] text-ink-400 sm:px-6">
          <p className="flex items-center gap-2">
            <img
              src={INSTITUTION_CREST}
              alt=""
              width={18}
              height={18}
              className="size-5 shrink-0 object-contain"
            />
            {INSTITUTION} · Grievance Cell
          </p>
          <p className="flex items-center gap-3">
            <Link to="/student/help" className="transition-colors hover:text-ink-700">
              Help
            </Link>
            <span aria-hidden="true">·</span>
            <span>Your complaint information is only visible to authorised personnel.</span>
          </p>
        </div>
      </footer>
    </div>
  )
}
