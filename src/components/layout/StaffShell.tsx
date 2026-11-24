import {
  BarChart3,
  FileText,
  LayoutDashboard,
  Menu,
  ScrollText,
  Search,
  Settings,
  UserCheck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { Brandmark } from '@/components/layout/Brandmark'
import { NotificationBell } from '@/components/layout/NotificationBell'
import { UserMenu } from '@/components/layout/UserMenu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { departmentName } from '@/data/departments'
import { useCurrentUser } from '@/hooks/useAuth'
import { BLOCK_META, ROLE_META } from '@/lib/constants'
import { canManageSettings, canViewAnalytics, canViewAuditLogs } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import type { Role } from '@/types'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Omitted items are not rendered at all, not merely disabled. */
  visible?: (role: Role) => boolean
  end?: boolean
}

const PRIMARY: NavItem[] = [
  { to: '/staff/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/staff/complaints', label: 'Complaints', icon: FileText, end: true },
  { to: '/staff/assigned', label: 'My assignments', icon: UserCheck },
]

const OVERSIGHT: NavItem[] = [
  {
    to: '/staff/analytics',
    label: 'Analytics',
    icon: BarChart3,
    visible: canViewAnalytics,
  },
  {
    to: '/staff/audit',
    label: 'Audit logs',
    icon: ScrollText,
    visible: canViewAuditLogs,
  },
  {
    to: '/staff/settings',
    label: 'Settings',
    icon: Settings,
    visible: canManageSettings,
  },
]

/**
 * Staff chrome: persistent sidebar, denser type, a search field in the bar.
 * Operations work is navigation-heavy, so the nav earns its permanent width.
 */
export function StaffShell() {
  const user = useCurrentUser()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')

  const visible = (items: NavItem[]) =>
    items.filter((item) => !item.visible || item.visible(user.role))

  const primary = visible(PRIMARY)
  const oversight = visible(OVERSIGHT)

  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    void navigate(
      trimmed ? `/staff/complaints?q=${encodeURIComponent(trimmed)}` : '/staff/complaints',
    )
  }

  const navBody = (onNavigate?: () => void) => (
    <nav aria-label="Staff sections" className="flex-1 overflow-y-auto px-2.5 py-3">
      <ul className="grid gap-0.5">
        {primary.map((item) => (
          <li key={item.to}>
            <SidebarLink item={item} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>

      {oversight.length > 0 ? (
        <>
          <p className="px-2.5 pt-5 pb-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-ink-400 uppercase">
            Oversight
          </p>
          <ul className="grid gap-0.5">
            {oversight.map((item) => (
              <li key={item.to}>
                <SidebarLink item={item} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </nav>
  )

  return (
    <div className="flex min-h-dvh bg-canvas">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      {/* Persistent sidebar from lg up. */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-ink-200 bg-surface lg:flex">
        <div className="flex h-14 items-center px-4">
          <Brandmark to="/staff/dashboard" size="sm" />
        </div>
        {navBody()}
        <div className="border-t border-ink-100 px-4 py-3">
          <p className="text-[11.5px] font-medium text-ink-600">{ROLE_META[user.role].label}</p>
          <p className="mt-0.5 text-[11px] text-ink-400">
            {user.officerBlock
              ? `${BLOCK_META[user.officerBlock].label} department`
              : user.departmentId
                ? departmentName(user.departmentId)
                : 'All departments'}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-ink-200 bg-surface/95 backdrop-blur-sm">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-5">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden">
                  <Menu aria-hidden="true" />
                  <span className="sr-only">Open navigation</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0">
                <SheetHeader>
                  <SheetTitle>
                    <Brandmark to="/staff/dashboard" size="sm" />
                  </SheetTitle>
                </SheetHeader>
                {navBody(() => {
                  setMenuOpen(false)
                })}
              </SheetContent>
            </Sheet>

            <span className="lg:hidden">
              <Brandmark to="/staff/dashboard" size="sm" />
            </span>

            <form onSubmit={submitSearch} className="relative hidden max-w-sm flex-1 sm:block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                }}
                placeholder="Search complaints, references, students…"
                aria-label="Search complaints"
                className="h-8.5 pl-9 text-[13px]"
              />
            </form>

            <div className="ml-auto flex items-center gap-1.5">
              <NotificationBell to="/staff/dashboard" />
              <UserMenu compact />
            </div>
          </div>
        </header>

        <main id="main" className="flex-1 px-4 py-6 sm:px-5 sm:py-7">
          <div key={location.pathname} className="animate-rise">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
          isActive
            ? 'bg-brand-50 font-medium text-brand-700'
            : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
        )
      }
    >
      <item.icon className="size-4 shrink-0 opacity-90" aria-hidden="true" />
      {item.label}
    </NavLink>
  )

  /* No <SheetClose asChild> here: it merges className as a string and would
     replace NavLink's className function, dropping the row layout. onNavigate
     closes the drawer instead. */
  return link
}
