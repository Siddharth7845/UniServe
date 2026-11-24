import { ArrowLeft, MailCheck } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/services/client'
import { requestPasswordReset } from '@/services/auth'
import type { User } from '@/types'

/* Matches the frosted sign-in card these forms sit in. */
const glassInput = 'bg-white/70 backdrop-blur-sm'

const messageOf = (cause: unknown, fallback: string) =>
  cause instanceof ApiError ? cause.message : fallback

function ErrorNote({ id, children }: { id: string; children: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-[12.5px] leading-relaxed text-danger-700"
    >
      {children}
    </p>
  )
}

function DemoCodeNote({ code }: { code: string }) {
  return (
    <p className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 text-[12px] leading-relaxed text-ink-600">
      Demo mode sends no email. Your code is{' '}
      <code className="rounded-xs bg-ink-100 px-1.5 py-0.5 font-mono text-[12px] text-ink-800">{code}</code>
    </p>
  )
}

function CodeInput({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  invalid: boolean
}) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      className={`${glassInput} font-mono tracking-[0.3em] tabular-nums`}
      value={value}
      aria-invalid={invalid ? true : undefined}
      onChange={(event) => {
        onChange(event.target.value.replace(/\D/g, '').slice(0, 6))
      }}
    />
  )
}

/* -------------------------------------------------------- sign-up code */

/** Second half of sign-up: the person types the code that was emailed to them. */
export function VerifyEmailStep({
  email,
  demoCode,
  onVerify,
  onResend,
  onBack,
}: {
  email: string
  demoCode?: string
  onVerify: (code: string) => Promise<void>
  onResend: () => Promise<void>
  onBack: () => void
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(undefined)
    if (code.length !== 6) {
      setError('Enter the 6-digit code from the email.')
      return
    }
    setError(undefined)
    setBusy(true)
    try {
      await onVerify(code)
    } catch (cause) {
      setError(messageOf(cause, 'We could not check that code. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError(undefined)
    setNotice(undefined)
    setResending(true)
    try {
      await onResend()
      setCode('')
      setNotice('A new code is on its way. Earlier codes no longer work.')
    } catch (cause) {
      setError(messageOf(cause, 'We could not send a new code. Please try again.'))
    } finally {
      setResending(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
      <div className="flex gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink-900 text-white">
          <MailCheck className="size-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[14px] font-semibold text-ink-900">Check your email</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-600">
            We sent a 6-digit code to <span className="font-medium text-ink-800">{email}</span>. It
            expires in 10 minutes. Check your spam folder if it has not arrived.
          </p>
        </div>
      </div>

      {demoCode ? <DemoCodeNote code={demoCode} /> : null}

      <Field label="Verification code" htmlFor="verify-code">
        <CodeInput id="verify-code" value={code} onChange={setCode} invalid={Boolean(error)} />
      </Field>

      {error ? <ErrorNote id="verify-error">{error}</ErrorNote> : null}
      {notice ? (
        <p role="status" className="text-[12.5px] text-ink-600">
          {notice}
        </p>
      ) : null}

      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        Verify and create account
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <button
          type="button"
          className="inline-flex items-center gap-1 font-medium text-ink-600 hover:text-ink-900"
          onClick={onBack}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Change details
        </button>
        <button
          type="button"
          disabled={resending}
          className="font-medium text-brand-700 hover:underline disabled:opacity-60"
          onClick={() => void resend()}
        >
          {resending ? 'Sending…' : 'Send a new code'}
        </button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------ forgot password */

/** Email → code + new password → signed in. */
export function ForgotPasswordForm({
  onDone,
  onCancel,
}: {
  onDone: (user: User) => void
  onCancel: () => void
}) {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState<{ message: string; demoCode?: string }>()
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const sendCode = async (event?: FormEvent) => {
    event?.preventDefault()
    setError(undefined)
    if (!email.trim()) {
      setError('Enter the email address on your account.')
      return
    }
    setBusy(true)
    try {
      setSent(await requestPasswordReset(email))
      setCode('')
    } catch (cause) {
      setError(messageOf(cause, 'We could not send a code just now. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = async (event: FormEvent) => {
    event.preventDefault()
    setError(undefined)
    if (code.length !== 6) return setError('Enter the 6-digit code from the email.')
    if (password.length < 8) return setError('Choose a new password of at least eight characters.')
    if (password !== confirm) return setError('The two new passwords do not match.')
    setBusy(true)
    try {
      onDone(await resetPassword(email, code, password))
    } catch (cause) {
      setError(messageOf(cause, 'We could not reset the password. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const back = (
    <button
      type="button"
      className="inline-flex w-fit items-center gap-1 text-[12.5px] font-medium text-ink-600 hover:text-ink-900"
      onClick={onCancel}
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Back to sign in
    </button>
  )

  if (!sent) {
    return (
      <form onSubmit={(event) => void sendCode(event)} noValidate className="grid gap-4">
        <div>
          <p className="text-[14px] font-semibold text-ink-900">Reset your password</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-600">
            Enter the email address on your account and we will send you a 6-digit code.
          </p>
        </div>
        <Field label="Email address" htmlFor="forgot-email">
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            className={glassInput}
            value={email}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              setError(undefined)
            }}
          />
        </Field>
        {error ? <ErrorNote id="forgot-error">{error}</ErrorNote> : null}
        <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
          Send code
        </Button>
        {back}
      </form>
    )
  }

  return (
    <form onSubmit={(event) => void reset(event)} noValidate className="grid gap-4">
      <div>
        <p className="text-[14px] font-semibold text-ink-900">Choose a new password</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-600">{sent.message}</p>
      </div>
      {sent.demoCode ? <DemoCodeNote code={sent.demoCode} /> : null}
      <Field label="Code from the email" htmlFor="reset-code">
        <CodeInput id="reset-code" value={code} onChange={setCode} invalid={Boolean(error)} />
      </Field>
      <Field label="New password" htmlFor="reset-password" hint="At least eight characters.">
        <Input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          className={glassInput}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
          }}
        />
      </Field>
      <Field label="Confirm new password" htmlFor="reset-confirm">
        <Input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          className={glassInput}
          value={confirm}
          onChange={(event) => {
            setConfirm(event.target.value)
          }}
        />
      </Field>
      {error ? <ErrorNote id="reset-error">{error}</ErrorNote> : null}
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        Save password and sign in
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {back}
        <button
          type="button"
          disabled={busy}
          className="text-[12.5px] font-medium text-brand-700 hover:underline disabled:opacity-60"
          onClick={() => void sendCode()}
        >
          Send a new code
        </button>
      </div>
    </form>
  )
}
