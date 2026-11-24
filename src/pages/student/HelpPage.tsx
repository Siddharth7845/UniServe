import { ArrowRight, Plus } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, SectionLabel } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCurrentUser } from '@/hooks/useAuth'
import {
  APP_NAME,
  COPY,
  LIFECYCLE_STEPS,
  PRIVACY_META,
  STATUS_META,
  STUDENT_PRIVACY_MODES,
} from '@/lib/constants'
import { COMPLAINT_STATUSES } from '@/types'

const FAQS = [
  {
    question: 'Who sees my complaint?',
    answer:
      'Only the officers handling it, plus the grievance cell that oversees every complaint. Other students never see it. What staff can see of your identity depends on the privacy mode you chose when you submitted.',
  },
  {
    question: 'What happens if nobody responds?',
    answer:
      'Each complaint carries a visible deadline. If it passes without a recorded response the complaint is flagged as overdue to the grievance cell, so you do not have to chase it.',
  },
  {
    question: 'Can I add information after submitting?',
    answer:
      'Yes. Open the complaint and use the reply box. Anything you add goes to the officers handling it and is recorded on the timeline.',
  },
  {
    question: 'What does “unsubstantiated” mean?',
    answer: COPY.unsubstantiatedExplainer,
  },
  {
    question: 'What if I disagree with the outcome?',
    answer:
      'When a complaint is marked resolved you are asked whether it is actually resolved. If you say no and explain what is outstanding, the complaint reopens and the Grievance Officer reviews it. You can do this up to twice, within 14 days of the outcome. If you do not reply, a resolved complaint closes automatically after 7 days, and you can still ask for a review until the 14 days are up.',
  },
  {
    question: 'Is submitting anonymously risky for me?',
    answer:
      'No. An anonymous complaint hides your identity from investigation staff. You can still read updates and reply through the complaint page without revealing who you are.',
  },
]

export function StudentHelpPage() {
  const user = useCurrentUser()
  const isTeacher = user.role === 'TEACHER'

  useEffect(() => {
    document.title = `Help · ${APP_NAME}`
  }, [])

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <PageHeader
        title="Help and guidance"
        description={
          isTeacher
            ? 'What happens to a complaint and what each status means.'
            : 'What happens to a complaint, what each privacy option means, and answers to the questions students ask most.'
        }
      />

      <Tabs defaultValue="process">
        <TabsList>
          <TabsTrigger value="process">The process</TabsTrigger>
          {isTeacher ? null : <TabsTrigger value="privacy">Privacy options</TabsTrigger>}
          <TabsTrigger value="statuses">What statuses mean</TabsTrigger>
          <TabsTrigger value="faq">Questions</TabsTrigger>
        </TabsList>

        {/* ------------------------------------------------- the process */}
        <TabsContent value="process">
          <Card>
            <CardContent className="pt-5">
              <SectionLabel className="mb-4">Every complaint follows the same path</SectionLabel>
              <ol className="grid gap-4">
                {LIFECYCLE_STEPS.map((step, index) => (
                  <li key={step.key} className="flex gap-3.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700 tabular-nums">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-ink-900">{step.label}</p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-500">
                        {STATUS_META[step.statuses[0]].studentHint}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ------------------------------------------------------ privacy */}
        {isTeacher ? null : (
        <TabsContent value="privacy">
          <div className="grid gap-3">
            {STUDENT_PRIVACY_MODES.map((mode) => {
              const meta = PRIVACY_META[mode]
              return (
                <Card key={mode}>
                  <CardContent className="flex gap-3.5 pt-5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                      <meta.icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-ink-900">{meta.label}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-600">
                        {meta.description}
                      </p>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-500">
                        {meta.tooltip}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )
            })}

            <div className="rounded-lg border border-info-200 bg-info-50 px-4 py-3.5">
              <p className="text-[12.5px] leading-relaxed text-info-700">
                {COPY.anonymousDisclaimer}
              </p>
            </div>
            <div className="rounded-lg border border-ink-200 bg-surface-sunken px-4 py-3.5">
              <p className="text-[12px] leading-relaxed text-ink-500">{COPY.fabricationNotice}</p>
            </div>
          </div>
        </TabsContent>
        )}

        {/* ----------------------------------------------------- statuses */}
        <TabsContent value="statuses">
          <Card>
            <CardContent className="pt-5">
              <ul className="grid gap-0 divide-y divide-ink-100">
                {COMPLAINT_STATUSES.map((status) => {
                  const meta = STATUS_META[status]
                  return (
                    <li key={status} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="mt-0.5 shrink-0 text-ink-400">
                        <meta.icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-ink-900">{meta.label}</p>
                        <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-500">
                          {meta.description}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------- faq */}
        <TabsContent value="faq">
          <div className="grid gap-2.5">
            {FAQS.map((faq) => (
              <Card key={faq.question}>
                <CardContent className="pt-4">
                  <p className="text-[13.5px] font-semibold text-ink-900">{faq.question}</p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-600">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Card className="border-brand-200 bg-brand-50/40">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-ink-900">Ready to raise something?</p>
            <p className="mt-0.5 text-[12.5px] text-ink-600">
              Six short steps, and you can go back and change any answer before submitting.
            </p>
          </div>
          <Button asChild variant="primary">
            <Link to="/student/complaints/new">
              <Plus aria-hidden="true" />
              Submit a complaint
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
