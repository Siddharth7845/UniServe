import { Compass } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { BrandGlyph } from '@/components/layout/Brandmark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { APP_NAME, ROLE_META } from '@/lib/constants'

export function NotFoundPage() {
  const { user } = useAuth()
  const home = user ? ROLE_META[user.role].home : '/login'

  useEffect(() => {
    document.title = `Page not found · ${APP_NAME}`
  }, [])

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-6 flex items-center justify-center gap-2.5 text-[15px] font-semibold tracking-tight text-ink-900">
          <BrandGlyph className="size-7" />
          {APP_NAME}
        </div>

        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-ink-100 text-ink-400">
          <Compass className="size-5" aria-hidden="true" />
        </span>

        <h1 className="mt-5 text-[21px] font-semibold tracking-tight text-ink-900">
          We could not find that page
        </h1>
        <p className="mx-auto mt-2 max-w-[44ch] text-[13.5px] leading-relaxed text-ink-500">
          The link may be out of date, or the complaint it pointed to may have been closed. Nothing
          has been lost — your complaints are all still on your list.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Button asChild variant="primary">
            <Link to={home}>Go to {user ? 'your dashboard' : 'sign in'}</Link>
          </Button>
          {user?.role === 'STUDENT' || user?.role === 'TEACHER' ? (
            <Button asChild variant="secondary">
              <Link to="/student/complaints">View my complaints</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
