import { ArrowRight, CheckCircle2, ExternalLink, GraduationCap, Lock, ShieldCheck, Timer, UserCog, Briefcase } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { PublicNavbar } from '@/components/layout/PublicNavbar'
import {
  APP_NAME,
  APP_TAGLINE,
  INSTITUTION,
  INSTITUTION_CREST,
  UNIFOUND_URL,
} from '@/lib/constants'

const PORTALS = [
  {
    to: '/login/student',
    icon: GraduationCap,
    title: 'Student',
    copy: 'Raise a complaint, choose how your identity is handled, and follow it to resolution.',
  },
  {
    to: '/login/staff',
    icon: Briefcase,
    title: 'Staff',
    copy: 'Teachers can report lab, technical and classroom problems and track the response.',
  },
  {
    to: '/login/admin',
    icon: UserCog,
    title: 'Admin',
    copy: 'Review, assign, respond to and close complaints, and print complaint reports.',
  },
]

const PROMISES = [
  { icon: Timer, label: 'Tracked', copy: 'Every complaint has a status, an owner and a deadline.' },
  { icon: ShieldCheck, label: 'Private', copy: 'Students can file normally or anonymously.' },
  { icon: CheckCircle2, label: 'Answerable', copy: 'Every response and action is recorded.' },
]

export function HomePage() {
  useEffect(() => {
    document.title = `${APP_NAME} · ${APP_TAGLINE}`
  }, [])

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-canvas">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgb(17_17_17/0.04)_1px,transparent_1px),linear-gradient(90deg,rgb(17_17_17/0.04)_1px,transparent_1px)] bg-[size:56px_56px]" />
        <div className="absolute -top-56 -left-40 size-[48rem] rounded-full bg-ink-300/45 blur-3xl" />
        <div className="absolute top-[10%] -right-48 size-[44rem] rounded-full bg-ink-300/40 blur-3xl" />
        <img
          src={INSTITUTION_CREST}
          alt=""
          className="absolute top-1/2 -right-24 w-[38rem] max-w-none -translate-y-1/2 opacity-[0.1] select-none"
        />
      </div>

      <PublicNavbar />

      <main className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col px-6 py-12 sm:px-10 lg:py-16">
        <div className="max-w-[40rem]">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink-200 bg-surface/80 px-3 py-1 text-[12px] font-medium text-ink-600">
            <Lock className="size-3" aria-hidden="true" />
            {INSTITUTION}
          </p>
          <h1 className="mt-5 text-[36px] leading-[1.06] tracking-tight text-balance text-ink-900 sm:text-[48px] lg:text-[56px]">
            Your concern.
            <br />
            Our responsibility.
          </h1>
          <p className="mt-4 max-w-[34rem] text-[15.5px] leading-relaxed text-pretty text-ink-500">
            A secure platform for raising, tracking and resolving concerns across the college —
            from classrooms and labs to workshops and hostels.
          </p>
        </div>

        <ul className="mt-10 grid gap-4 sm:grid-cols-3">
          {PORTALS.map((portal) => (
            <li key={portal.title}>
              <Link
                to={portal.to}
                className="group flex h-full flex-col rounded-2xl border border-ink-200 bg-surface/90 p-5 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-ink-900 text-white">
                  <portal.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="mt-4 text-[16px] font-semibold text-ink-900">{portal.title}</span>
                <span className="mt-1.5 flex-1 text-[13px] leading-relaxed text-ink-500">
                  {portal.copy}
                </span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-800">
                  Continue
                  <ArrowRight
                    className="size-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <a
          href={UNIFOUND_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-ink-200 bg-surface/80 px-4 py-2.5 text-[13px] font-medium text-ink-700 transition-colors hover:border-ink-300 hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Lost something on campus? Open Unifound
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>

        <ul className="mt-12 grid gap-4 sm:grid-cols-3">
          {PROMISES.map((promise) => (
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
      </main>

      <footer className="relative border-t border-ink-200 bg-surface/80">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-4 sm:px-10">
          <img
            src={INSTITUTION_CREST}
            alt=""
            width={32}
            height={32}
            className="size-9 shrink-0 object-contain"
          />
          <p className="text-[12px] text-ink-500">{INSTITUTION} · Grievance Cell · official portal</p>
        </div>
      </footer>
    </div>
  )
}
