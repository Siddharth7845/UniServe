import { KeyRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { BrandGlyph } from '@/components/layout/Brandmark'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { useAuth, useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME, ROLE_META } from '@/lib/constants'
import { ApiError } from '@/services/client'

const MIN_LENGTH = 8

interface Errors {
  current?: string
  next?: string
  confirm?: string
}

/**
 * Lets any signed-in user choose a new password. Accounts created with a
 * shared starting password (the officer logins) are sent here first and cannot
 * use the rest of the portal until they have done so.
 */
export function ChangePasswordPage() {
  const user = useCurrentUser()
  const { changePassword, signOut } = useAuth()
  const navigate = useNavigate()
  const forced = Boolean(user.mustChangePassword)
  const home = ROLE_META[user.role].home

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    document.title = `Change password · ${APP_NAME}`
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found: Errors = {}
    if (!current) found.current = 'Enter your current password.'
    if (next.length < MIN_LENGTH) found.next = `Use at least ${MIN_LENGTH} characters.`
    else if (next === current) found.next = 'Choose a password different from the current one.'
    if (confirm !== next) found.confirm = 'The two new passwords do not match.'
    setErrors(found)
    setFormError(undefined)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      await changePassword(current, next)
      toast.success('Password changed', { description: 'Use your new password next time you sign in.' })
      void navigate(home, { replace: true })
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5 text-[15px] font-semibold tracking-tight text-ink-900">
          <BrandGlyph className="size-7" />
          {APP_NAME}
        </div>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink-100 text-ink-600">
                <KeyRound className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-[18px] font-semibold tracking-tight text-ink-900">
                  {forced ? 'Choose your own password' : 'Change password'}
                </h1>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
                  {forced
                    ? 'This account was set up with a shared starting password. Choose a private one before you continue.'
                    : `Signed in as ${user.name}.`}
                </p>
              </div>
            </div>

            <form className="mt-5 grid gap-4" noValidate onSubmit={(event) => void submit(event)}>
              <Field label="Current password" htmlFor="pw-current" error={errors.current}>
                <Input
                  id="pw-current"
                  type="password"
                  autoComplete="current-password"
                  value={current}
                  aria-invalid={errors.current ? true : undefined}
                  onChange={(event) => {
                    setCurrent(event.target.value)
                  }}
                />
              </Field>
              <Field
                label="New password"
                htmlFor="pw-new"
                hint={`At least ${MIN_LENGTH} characters. Do not reuse a password you share with anyone.`}
                error={errors.next}
              >
                <Input
                  id="pw-new"
                  type="password"
                  autoComplete="new-password"
                  value={next}
                  aria-invalid={errors.next ? true : undefined}
                  onChange={(event) => {
                    setNext(event.target.value)
                  }}
                />
              </Field>
              <Field label="Confirm new password" htmlFor="pw-confirm" error={errors.confirm}>
                <Input
                  id="pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  aria-invalid={errors.confirm ? true : undefined}
                  onChange={(event) => {
                    setConfirm(event.target.value)
                  }}
                />
              </Field>

              {formError ? (
                <p role="alert" className="text-[12.5px] font-medium text-danger-600">
                  {formError}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {forced ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      signOut()
                      void navigate('/', { replace: true })
                    }}
                  >
                    Sign out
                  </Button>
                ) : (
                  <Button asChild variant="ghost">
                    <Link to={home}>Cancel</Link>
                  </Button>
                )}
                <Button type="submit" variant="primary" loading={saving}>
                  Save new password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
