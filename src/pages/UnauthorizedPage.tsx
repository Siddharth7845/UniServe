import { ShieldOff } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { BrandGlyph } from '@/components/layout/Brandmark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { APP_NAME, ROLE_META } from '@/lib/constants'

export function UnauthorizedPage() {
  const { user } = useAuth()
  const location = useLocation()
  const attempted = (location.state as { from?: string } | null)?.from

  useEffect(() => {
    document.title = `No access · ${APP_NAME}`
  }, [])

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-6 flex items-center justify-center gap-2.5 text-[15px] font-semibold tracking-tight text-ink-900">
          <BrandGlyph className="size-7" />
          {APP_NAME}
        </div>

        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-ink-100 text-ink-400">
          <ShieldOff className="size-5" aria-hidden="true" />
        </span>

        <h1 className="mt-5 text-[21px] font-semibold tracking-tight text-ink-900">
          You do not have access to this page
        </h1>
        <p className="mx-auto mt-2 max-w-[46ch] text-[13.5px] leading-relaxed text-ink-500">
          {user
            ? `Your account is signed in as ${ROLE_META[user.role].label.toLowerCase()}, which is not permitted to open this section. Access is limited on purpose — complaint records and audit trails are only visible to the roles that need them.`
            : 'Sign in to continue.'}
        </p>

        {attempted ? (
          <p className="mx-auto mt-3 max-w-[44ch] rounded-md bg-ink-100 px-3 py-2 font-mono text-[11.5px] text-ink-500">
            {attempted}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Button asChild variant="primary">
            <Link to={user ? ROLE_META[user.role].home : '/login'}>
              {user ? 'Back to your dashboard' : 'Sign in'}
            </Link>
          </Button>
        </div>

        <p className="mt-6 text-[12px] text-ink-400">
          If you believe you should have access, contact the grievance cell.
        </p>
      </div>
    </div>
  )
}
