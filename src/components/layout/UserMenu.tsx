import { ChevronDown, HelpCircle, KeyRound, LogOut, Settings, User as UserIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { Avatar } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { departmentName } from '@/data/departments'
import { useAuth, useCurrentUser } from '@/hooks/useAuth'
import { BLOCK_META, ROLE_META } from '@/lib/constants'
import { canManageSettings, isComplainant } from '@/lib/permissions'
import { cn } from '@/lib/utils'

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const user = useCurrentUser()
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const isStudent = user.role === 'STUDENT'
  const complainant = isComplainant(user.role)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'flex items-center gap-2 rounded-md py-1 pr-1.5 pl-1 transition-colors duration-150',
          'hover:bg-ink-100',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
        )}
      >
        <Avatar
          initials={user.initials}
          size={compact ? 'sm' : 'md'}
          tone={complainant ? 'brand' : 'muted'}
        />
        {!compact ? (
          <span className="hidden text-left lg:block">
            <span className="block text-[13px] leading-tight font-medium text-ink-800">
              {user.name}
            </span>
            <span className="block text-[11px] leading-tight text-ink-500">
              {ROLE_META[user.role].label}
            </span>
          </span>
        ) : null}
        <ChevronDown className="size-3.5 text-ink-400" aria-hidden="true" />
        <span className="sr-only">Open account menu</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="min-w-[15rem]">
        <div className="px-2.5 py-2.5">
          <p className="text-[13px] font-semibold text-ink-900">{user.name}</p>
          <p className="mt-0.5 text-[11.5px] text-ink-500">{user.email}</p>
          <p className="mt-1.5 text-[11.5px] text-ink-500">
            {user.title ?? ROLE_META[user.role].label}
            {user.role === 'TEACHER' && user.department ? ` · ${user.department}` : ''}
            {user.officerBlock ? ` · ${BLOCK_META[user.officerBlock].label}` : ''}
            {user.departmentId && !complainant && !user.officerBlock
              ? ` · ${departmentName(user.departmentId)}`
              : ''}
          </p>
          {isStudent && user.studentId ? (
            <p className="mt-1 font-mono text-[11px] text-ink-400 tabular-nums">
              {user.studentId} · Year {user.year}
            </p>
          ) : null}
        </div>

        <DropdownMenuSeparator />

        {complainant ? (
          <>
            <DropdownMenuItem asChild>
              <Link to="/student/profile">
                <UserIcon aria-hidden="true" />
                Your profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/student/help">
                <HelpCircle aria-hidden="true" />
                Help and guidance
              </Link>
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild>
              <Link to="/staff/assigned">
                <UserIcon aria-hidden="true" />
                My assignments
              </Link>
            </DropdownMenuItem>
            {canManageSettings(user.role) ? (
              <DropdownMenuItem asChild>
                <Link to="/staff/settings">
                  <Settings aria-hidden="true" />
                  Settings
                </Link>
              </DropdownMenuItem>
            ) : null}
          </>
        )}

        <DropdownMenuSeparator />

        <DropdownMenuLabel>Session</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to="/account/password">
            <KeyRound aria-hidden="true" />
            Change password
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          destructive
          onSelect={() => {
            signOut()
            void navigate('/', { replace: true })
          }}
        >
          <LogOut aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
