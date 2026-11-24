import { CheckCircle2, Lock, ShieldCheck, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { PublicNavbar } from '@/components/layout/PublicNavbar'
import { COLLEGE_EMAIL_DOMAIN, USE_API } from '@/config'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hooks/useAuth'
import {
  APP_NAME,
  APP_TAGLINE,
  COPY,
  INSTITUTION,
  INSTITUTION_CREST,
  ROLE_META,
} from '@/lib/constants'
import { ApiError } from '@/services/client'
import { STAFF_LOGINS } from '@/services/auth'
import type { RegistrationResult } from '@/services/auth'
import { ForgotPasswordForm, VerifyEmailStep } from '@/pages/auth/EmailCodeForms'
import { PROGRAMMES, findProgramme, ordinalYear, suggestBatch } from '@/lib/programmes'
import { canAccessPath } from '@/lib/permissions'
import { cn } from '@/lib/utils'

export type LoginPortal = 'student' | 'staff' | 'admin'

interface PortalCopy {
  title: string
  identifierLabel: string
  identifierHint?: string
  identifierError: string
  privateCopy: string
  canRegister: boolean
}

const PORTAL_COPY: Record<LoginPortal, PortalCopy> = {
  student: {
    title: 'Student sign-in',
    identifierLabel: 'URN (University Roll No.)',
    identifierHint: 'Your URN is your username, for example 2315179.',
    identifierError: 'Enter your URN (University Roll No.).',
    privateCopy: 'Normal or anonymous — your choice.',
    canRegister: true,
  },
  staff: {
    title: 'Staff sign-in',
    identifierLabel: 'College email or employee ID',
    identifierHint: 'Teaching and technical staff sign in here.',
    identifierError: 'Enter your college email or employee ID.',
    privateCopy: 'Only the people handling a complaint can see it.',
    canRegister: true,
  },
  admin: {
    title: 'Administration sign-in',
    identifierLabel: 'Admin username',
    identifierError: 'Enter your admin username.',
    privateCopy: 'Every action on a complaint is recorded.',
    canRegister: false,
  },
}

const PROMISES = (privateCopy: string) => [
  { icon: Timer, label: 'Tracked', copy: 'Every complaint has a status, an owner and a deadline.' },
  { icon: ShieldCheck, label: 'Private', copy: privateCopy },
  { icon: CheckCircle2, label: 'Answerable', copy: 'Every complaint carries a visible deadline.' },
]

const EMPTY_STUDENT = {
  urn: '',
  name: '',
  email: '',
  course: '',
  branch: '',
  year: '',
  section: '',
  batch: '',
  phone: '',
  password: '',
}

const EMPTY_TEACHER = {
  name: '',
  employeeId: '',
  department: '',
  designation: '',
  email: '',
  phone: '',
  password: '',
}

const TEACHER_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Applied Science',
  'Electrical & Electronics / Electronics & Communication',
  'Mechanical Engineering',
  'Civil Engineering',
  'Workshop',
]

const TEACHER_DESIGNATIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Lab Technician',
  'Workshop Instructor',
  'Other staff',
]

/* Inputs sit on frosted glass rather than a solid card, so they take a
   translucent fill. Everything else uses the app's normal light tokens. */
const glassInput = 'bg-white/70 backdrop-blur-sm'

export function LoginPage({ portal }: { portal: LoginPortal }) {
  const { user, signIn, signInTeacher, signInStaff, register, registerTeacher } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const copy = PORTAL_COPY[portal]

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [student, setStudent] = useState(EMPTY_STUDENT)
  const [teacher, setTeacher] = useState(EMPTY_TEACHER)

  const [error, setError] = useState<string>()
  const [signupError, setSignupError] = useState<string>()
  const [busy, setBusy] = useState(false)
  /** Set once a sign-up code has been emailed; the form then asks for the code. */
  const [pendingVerification, setPendingVerification] = useState<{
    email: string
    demoCode?: string
  }>()
  const [forgotOpen, setForgotOpen] = useState(false)

  useEffect(() => {
    document.title = `${copy.title} · ${APP_NAME}`
    setIdentifier('')
    setPassword('')
    setError(undefined)
    setSignupError(undefined)
    setPendingVerification(undefined)
    setForgotOpen(false)
  }, [copy.title])

  if (user) {
    /* Return to the page that asked for sign-in only if this user may open it:
       after a sign-out it can be the previous person's page. */
    const from = (location.state as { from?: string } | null)?.from
    const back = from && canAccessPath(user.role, from) ? from : ROLE_META[user.role].home
    return <Navigate to={back} replace />
  }

  const message = (cause: unknown, fallback: string) =>
    cause instanceof ApiError ? cause.message : fallback

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(undefined)

    if (!identifier.trim()) {
      setError(copy.identifierError)
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }

    setBusy(true)
    try {
      const next =
        portal === 'admin'
          ? await signInStaff(identifier, password)
          : portal === 'staff'
            ? await signInTeacher(identifier, password)
            : await signIn(identifier, password)
      void navigate(ROLE_META[next.role].home, { replace: true })
    } catch (cause) {
      setError(message(cause, 'We could not sign you in just now. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  /** Without a code this emails one; with a code it creates the account. */
  const sendSignup = async (code?: string): Promise<RegistrationResult> =>
    portal === 'staff' ? registerTeacher({ ...teacher, code }) : register({ ...student, code })

  const submitSignup = async (event: FormEvent) => {
    event.preventDefault()
    setSignupError(undefined)
    setBusy(true)
    try {
      const result = await sendSignup()
      if (result.status === 'verify') {
        setPendingVerification({ email: result.email, demoCode: result.demoCode })
      } else {
        void navigate(ROLE_META[result.user.role].home, { replace: true })
      }
    } catch (cause) {
      setSignupError(message(cause, 'We could not create that account. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const setStudentField = (key: keyof typeof EMPTY_STUDENT) => (value: string) => {
    setStudent((current) => ({ ...current, [key]: value }))
    setSignupError(undefined)
  }

  /**
   * Course, branch and year move together: changing the course clears a branch
   * it does not have and a year past its length, and the batch is suggested
   * from the year until the student types their own.
   */
  const setStudy = (key: 'course' | 'branch' | 'year') => (value: string) => {
    setStudent((current) => {
      const next = { ...current, [key]: value }
      const programme = findProgramme(next.course)
      if (key === 'course') {
        if (!programme?.branches?.includes(next.branch)) next.branch = ''
        if (programme && Number(next.year) > programme.years) next.year = ''
        if (programme?.years === 1) next.year = '1'
      }
      const previousSuggestion = (() => {
        const before = findProgramme(current.course)
        return before && current.year ? suggestBatch(before, Number(current.year)) : ''
      })()
      if (programme && next.year && (!current.batch || current.batch === previousSuggestion)) {
        next.batch = suggestBatch(programme, Number(next.year))
      }
      return next
    })
    setSignupError(undefined)
  }
  const chosenProgramme = findProgramme(student.course)

  const setTeacherField = (key: keyof typeof EMPTY_TEACHER) => (value: string) => {
    setTeacher((current) => ({ ...current, [key]: value }))
    setSignupError(undefined)
  }

  /* ---------------------------------------------------------- sign in */
  const signInForm = (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {portal === 'admin' ? (
        <p className="font-display text-[13px] font-bold tracking-tight text-ink-900">
          {copy.title}
        </p>
      ) : null}

      <Field
        label={copy.identifierLabel}
        htmlFor="identifier"
        hint={copy.identifierHint ? <span className="text-ink-600">{copy.identifierHint}</span> : undefined}
      >
        <Input
          id="identifier"
          name="identifier"
          autoComplete={portal === 'admin' ? 'off' : 'username'}
          inputMode={portal === 'student' ? 'numeric' : undefined}
          className={glassInput}
          value={identifier}
          onChange={(event) => {
            setIdentifier(event.target.value)
            setError(undefined)
          }}
          aria-invalid={error ? true : undefined}
        />
      </Field>

      <div className="grid gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="password" className="text-[13px] font-medium text-ink-700 select-none">
            Password
          </label>
          {portal !== 'admin' || USE_API ? (
            <button
              type="button"
              className="rounded-xs text-[12px] font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              onClick={() => {
                setError(undefined)
                setForgotOpen(true)
              }}
            >
              Forgot password?
            </button>
          ) : null}
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={portal === 'admin' ? 'off' : 'current-password'}
          className={glassInput}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setError(undefined)
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'signin-error' : undefined}
        />
      </div>

      {error ? (
        <p
          id="signin-error"
          role="alert"
          className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-[12.5px] leading-relaxed text-danger-700"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        Sign in
      </Button>

      {/* Demo only: a live site must not publish its officer usernames. */}
      {portal === 'admin' && !USE_API ? (
        <ul className="grid gap-1.5 border-t border-ink-200/70 pt-3">
          {STAFF_LOGINS.map((entry) => (
            <li key={entry.username} className="flex items-baseline justify-between gap-3 text-[11.5px]">
              <span className="text-ink-500">{entry.label}</span>
              <code className="rounded-xs bg-ink-100 px-1.5 py-0.5 font-mono text-[11px] text-ink-700">
                {entry.username}
              </code>
            </li>
          ))}
        </ul>
      ) : null}

      {portal === 'staff' && !USE_API ? (
        <p className="border-t border-ink-200/70 pt-3 text-[11.5px] leading-relaxed text-ink-500">
          Demo account: <code className="rounded-xs bg-ink-100 px-1.5 py-0.5 font-mono text-[11px] text-ink-700">T1001</code>{' '}
          with any password of six or more characters.
        </p>
      ) : null}
    </form>
  )

  /* -------------------------------------------------- forgot password */
  const forgotForm = (
    <ForgotPasswordForm
      onDone={(signedIn) => {
        void navigate(ROLE_META[signedIn.role].home, { replace: true })
      }}
      onCancel={() => {
        setForgotOpen(false)
      }}
    />
  )

  /* -------------------------------------------------- student sign up */
  const studentSignup = (
    <form onSubmit={submitSignup} noValidate className="grid gap-3">
      <Field label="URN (University Roll No.)" htmlFor="su-urn" hint="This becomes your username.">
        <Input
          id="su-urn"
          inputMode="numeric"
          autoComplete="username"
          className={glassInput}
          value={student.urn}
          onChange={(event) => {
            setStudentField('urn')(event.target.value)
          }}
        />
      </Field>

      <Field label="Full name" htmlFor="su-name">
        <Input
          id="su-name"
          autoComplete="name"
          className={glassInput}
          value={student.name}
          onChange={(event) => {
            setStudentField('name')(event.target.value)
          }}
        />
      </Field>

      <Field
        label="College email"
        htmlFor="su-email"
        hint={`We will send a code to this address. Must end in @${COLLEGE_EMAIL_DOMAIN}`}
      >
        <Input
          id="su-email"
          type="email"
          autoComplete="email"
          className={glassInput}
          value={student.email}
          onChange={(event) => {
            setStudentField('email')(event.target.value)
          }}
        />
      </Field>

      <Field label="Course" htmlFor="su-course">
        <Select value={student.course} onValueChange={setStudy('course')}>
          <SelectTrigger id="su-course" className={glassInput}>
            <SelectValue placeholder="Select your course" />
          </SelectTrigger>
          <SelectContent>
            {(['UG', 'PG', 'Doctoral'] as const).map((level) => (
              <SelectGroup key={level}>
                <SelectLabel>
                  {level === 'UG' ? 'Undergraduate' : level === 'PG' ? 'Postgraduate' : 'Doctoral'}
                </SelectLabel>
                {PROGRAMMES.filter((programme) => programme.level === level).map((programme) => (
                  <SelectItem key={programme.id} value={programme.id}>
                    {programme.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {chosenProgramme?.branches ? (
        <Field label={chosenProgramme.branchLabel ?? 'Branch'} htmlFor="su-branch">
          <Select value={student.branch} onValueChange={setStudy('branch')}>
            <SelectTrigger id="su-branch" className={glassInput}>
              <SelectValue
                placeholder={`Select your ${(chosenProgramme.branchLabel ?? 'branch').toLowerCase()}`}
              />
            </SelectTrigger>
            <SelectContent>
              {chosenProgramme.branches.map((branch) => (
                <SelectItem key={branch} value={branch}>
                  {branch}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Year of study" htmlFor="su-year">
          <Select
            value={student.year}
            onValueChange={setStudy('year')}
            disabled={!chosenProgramme}
          >
            <SelectTrigger id="su-year" className={glassInput}>
              <SelectValue placeholder={chosenProgramme ? 'Select year' : 'Choose course first'} />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: chosenProgramme?.years ?? 0 }, (_, index) => index + 1).map(
                (year) => (
                  <SelectItem key={year} value={String(year)}>
                    {ordinalYear(year)}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Batch" htmlFor="su-batch">
          <Input
            id="su-batch"
            inputMode="numeric"
            placeholder="2023-2027"
            className={glassInput}
            value={student.batch}
            onChange={(event) => {
              setStudentField('batch')(event.target.value)
            }}
          />
        </Field>
      </div>

      <Field label="Section (if any)" htmlFor="su-section" hint="For example D2. Leave blank if your class has none.">
        <Input
          id="su-section"
          className={glassInput}
          value={student.section}
          onChange={(event) => {
            setStudentField('section')(event.target.value)
          }}
        />
      </Field>

      <Field label="Phone number" htmlFor="su-phone">
        <Input
          id="su-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          className={glassInput}
          value={student.phone}
          onChange={(event) => {
            setStudentField('phone')(event.target.value)
          }}
        />
      </Field>

      <Field label="Password" htmlFor="su-password" hint="At least eight characters.">
        <Input
          id="su-password"
          type="password"
          autoComplete="new-password"
          className={glassInput}
          value={student.password}
          onChange={(event) => {
            setStudentField('password')(event.target.value)
          }}
          aria-describedby={signupError ? 'signup-error' : undefined}
        />
      </Field>

      <SignupFooter error={signupError} busy={busy} />
    </form>
  )

  /* -------------------------------------------------- teacher sign up */
  const teacherSignup = (
    <form onSubmit={submitSignup} noValidate className="grid gap-3">
      <Field label="Full name" htmlFor="tu-name">
        <Input
          id="tu-name"
          autoComplete="name"
          className={glassInput}
          value={teacher.name}
          onChange={(event) => {
            setTeacherField('name')(event.target.value)
          }}
        />
      </Field>

      <Field label="Employee ID" htmlFor="tu-employee" hint="Issued by the college, for example T1042.">
        <Input
          id="tu-employee"
          autoComplete="username"
          className={glassInput}
          value={teacher.employeeId}
          onChange={(event) => {
            setTeacherField('employeeId')(event.target.value)
          }}
        />
      </Field>

      <Field label="Department" htmlFor="tu-department">
        <Select
          value={teacher.department}
          onValueChange={(next) => {
            setTeacherField('department')(next)
          }}
        >
          <SelectTrigger id="tu-department" className={glassInput}>
            <SelectValue placeholder="Select department" />
          </SelectTrigger>
          <SelectContent>
            {TEACHER_DEPARTMENTS.map((department) => (
              <SelectItem key={department} value={department}>
                {department}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field label="Designation" htmlFor="tu-designation">
        <Select
          value={teacher.designation}
          onValueChange={(next) => {
            setTeacherField('designation')(next)
          }}
        >
          <SelectTrigger id="tu-designation" className={glassInput}>
            <SelectValue placeholder="Select designation" />
          </SelectTrigger>
          <SelectContent>
            {TEACHER_DESIGNATIONS.map((designation) => (
              <SelectItem key={designation} value={designation}>
                {designation}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field
        label="College email"
        htmlFor="tu-email"
        hint={`We will send a code to this address. Must end in @${COLLEGE_EMAIL_DOMAIN}`}
      >
        <Input
          id="tu-email"
          type="email"
          autoComplete="email"
          className={glassInput}
          value={teacher.email}
          onChange={(event) => {
            setTeacherField('email')(event.target.value)
          }}
        />
      </Field>

      <Field label="Phone number" htmlFor="tu-phone">
        <Input
          id="tu-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          className={glassInput}
          value={teacher.phone}
          onChange={(event) => {
            setTeacherField('phone')(event.target.value)
          }}
        />
      </Field>

      <Field label="Password" htmlFor="tu-password" hint="At least eight characters.">
        <Input
          id="tu-password"
          type="password"
          autoComplete="new-password"
          className={glassInput}
          value={teacher.password}
          onChange={(event) => {
            setTeacherField('password')(event.target.value)
          }}
          aria-describedby={signupError ? 'signup-error' : undefined}
        />
      </Field>

      <SignupFooter error={signupError} busy={busy} />
    </form>
  )

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-canvas">
      {/* `overflow-hidden` on the backdrop wrapper: the pools sit at negative
          offsets and would otherwise extend the page's scroll width. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgb(17_17_17/0.04)_1px,transparent_1px),linear-gradient(90deg,rgb(17_17_17/0.04)_1px,transparent_1px)] bg-[size:56px_56px]" />
        <div className="absolute -top-56 -left-40 size-[48rem] rounded-full bg-ink-300/45 blur-3xl" />
        <div className="absolute top-[10%] -right-48 size-[44rem] rounded-full bg-ink-300/40 blur-3xl" />
        <div className="absolute -bottom-64 left-[26%] size-[40rem] rounded-full bg-ink-200/60 blur-3xl" />
        <img
          src={INSTITUTION_CREST}
          alt=""
          className="absolute top-1/2 -left-24 w-[40rem] max-w-none -translate-y-1/2 opacity-[0.07] select-none sm:-left-10"
        />
        <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_42%,rgb(255_255_255/0.5)_0%,transparent_62%)]" />
      </div>

      <PublicNavbar />

      <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col px-6 py-6 sm:px-10 lg:py-8">
        <div className="grid flex-1 grid-cols-1 items-start gap-10 py-6 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-16 lg:py-8">
          <div className="max-w-[34rem]">
            <h1 className="text-[34px] leading-[1.08] tracking-tight text-balance text-ink-900 sm:text-[44px] lg:text-[52px]">
              Your concern.
              <br />
              Our responsibility.
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-pretty text-ink-500">
              A secure platform for raising, tracking and resolving concerns across the college.
            </p>

            <ul className="mt-9 grid gap-4">
              {PROMISES(copy.privateCopy).map((promise) => (
                <li key={promise.label} className="flex gap-3">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-ink-900 text-white">
                    <promise.icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-medium text-ink-800">
                      {promise.label}
                    </span>
                    <span className="block text-[13px] leading-relaxed text-ink-500">
                      {promise.copy}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="w-full">
            <div
              className={cn(
                'accent-top rounded-2xl border border-white/80 p-6 pt-7 shadow-lg ring-1 ring-ink-900/5',
                'bg-surface/92',
                'supports-[backdrop-filter:blur(0px)]:bg-white/60',
                'supports-[backdrop-filter:blur(0px)]:backdrop-blur-2xl',
                'supports-[backdrop-filter:blur(0px)]:backdrop-saturate-150',
              )}
            >
              {copy.canRegister ? (
                <Tabs defaultValue="signin" key={portal}>
                  <TabsList>
                    <TabsTrigger value="signin" className="text-ink-600">
                      Sign in
                    </TabsTrigger>
                    <TabsTrigger value="signup" className="text-ink-600">
                      Create account
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="signin">{forgotOpen ? forgotForm : signInForm}</TabsContent>
                  <TabsContent value="signup">
                    {pendingVerification ? (
                      <VerifyEmailStep
                        email={pendingVerification.email}
                        demoCode={pendingVerification.demoCode}
                        onVerify={async (code) => {
                          const result = await sendSignup(code)
                          if (result.status === 'created') {
                            void navigate(ROLE_META[result.user.role].home, { replace: true })
                          }
                        }}
                        onResend={async () => {
                          const result = await sendSignup()
                          if (result.status === 'verify') {
                            setPendingVerification({ email: result.email, demoCode: result.demoCode })
                          }
                        }}
                        onBack={() => {
                          setPendingVerification(undefined)
                        }}
                      />
                    ) : portal === 'staff' ? (
                      teacherSignup
                    ) : (
                      studentSignup
                    )}
                  </TabsContent>
                </Tabs>
              ) : forgotOpen ? (
                forgotForm
              ) : (
                signInForm
              )}

              <p className="mt-5 flex gap-2.5 rounded-lg border border-info-200 bg-info-50/80 px-3 py-2.5 text-[12.5px] leading-relaxed text-info-700">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {COPY.privacyReassurance}
              </p>
            </div>

            <p className="mt-4 text-center text-[11.5px] text-ink-500">{APP_TAGLINE}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <img
            src={INSTITUTION_CREST}
            alt=""
            width={40}
            height={40}
            className="size-11 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="text-[12.5px] leading-snug font-medium text-ink-700">{INSTITUTION}</p>
            <p className="text-[11.5px] text-ink-500">Grievance Cell · official portal</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function SignupFooter({ error, busy }: { error?: string; busy: boolean }) {
  return (
    <>
      {error ? (
        <p
          id="signup-error"
          role="alert"
          className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-[12.5px] leading-relaxed text-danger-700"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="primary" size="lg" loading={busy} className="mt-1 w-full">
        Continue
      </Button>

      <p className="text-[11.5px] leading-relaxed text-ink-500">
        {USE_API
          ? 'Next we email you a 6-digit code to confirm the address is yours.'
          : 'Demo mode: no email is sent — the code is shown on the next screen. Accounts last until you reload.'}
      </p>
    </>
  )
}
