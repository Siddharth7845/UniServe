import { Lock, ShieldCheck } from 'lucide-react'
import { useEffect } from 'react'

import { PageHeader } from '@/components/layout/PageHeader'
import { Avatar } from '@/components/ui/avatar'
import { Card, CardContent, SectionLabel } from '@/components/ui/card'
import { departmentName } from '@/data/departments'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME } from '@/lib/constants'
import type { ReactNode } from 'react'

export function StudentProfilePage() {
  const user = useCurrentUser()
  const isTeacher = user.role === 'TEACHER'

  useEffect(() => {
    document.title = `Profile · ${APP_NAME}`
  }, [])

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <PageHeader
        title="Your profile"
        description={
          isTeacher
            ? 'Details come from the account you created. Contact the administration to correct anything here.'
            : 'Details come from the college student record. Contact the registrar’s office to correct anything here.'
        }
      />

      <Card>
        <CardContent className="pt-5">
          <div className="flex items-center gap-4">
            <Avatar initials={user.initials} size="lg" name={user.name} />
            <div className="min-w-0">
              <p className="text-[17px] font-semibold text-ink-900">{user.name}</p>
              <p className="text-[13px] text-ink-500">
                {isTeacher ? user.designation : user.programme}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid gap-4 border-t border-ink-100 pt-5 sm:grid-cols-2">
            {isTeacher ? (
              <>
                <Row label="Employee ID" mono>
                  {user.employeeId ?? '—'}
                </Row>
                <Row label="College email">{user.email}</Row>
                <Row label="Designation">{user.designation ?? '—'}</Row>
                <Row label="Department">{user.department ?? '—'}</Row>
                <Row label="Phone">{user.phone ?? 'Not on record'}</Row>
              </>
            ) : (
              <>
                <Row label="Student ID" mono>
                  {user.studentId ?? '—'}
                </Row>
                <Row label="College email">{user.email}</Row>
                <Row label="Year of study">{user.year ? `Year ${user.year}` : '—'}</Row>
                <Row label="Department">
                  {user.departmentId ? departmentName(user.departmentId) : '—'}
                </Row>
                <Row label="Hostel">{user.hostelBlock ?? 'Day scholar'}</Row>
                <Row label="Phone">{user.phone ?? 'Not on record'}</Row>
              </>
            )}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4">
          <SectionLabel className="mb-3">How your details are used</SectionLabel>
          <ul className="grid gap-3">
            {isTeacher ? (
              <Bullet icon={<ShieldCheck className="size-4" aria-hidden="true" />}>
                Complaints you submit are linked to your name and employee ID, so the
                administration can follow up with you.
              </Bullet>
            ) : (
              <Bullet icon={<ShieldCheck className="size-4" aria-hidden="true" />}>
                Your name is attached to a complaint only as far as the privacy mode you chose
                allows. On an anonymous complaint it is not shown to investigation staff at all.
              </Bullet>
            )}
            <Bullet icon={<Lock className="size-4" aria-hidden="true" />}>
              Staff cannot browse student records from this portal. They see a complainant only
              through a complaint they are entitled to handle.
            </Bullet>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4">
          <SectionLabel className="mb-1">Notifications</SectionLabel>
          <p className="mb-3 text-[12.5px] text-ink-500">
            You are notified here, under the bell at the top of the page, whenever:
          </p>
          <ul className="grid list-disc gap-1.5 pl-5 text-[12.5px] leading-relaxed text-ink-600">
            <li>your complaint is assigned, escalated, resolved or changes status;</li>
            <li>the team replies or asks you for more information.</li>
          </ul>
          <p className="mt-3 text-[12px] text-ink-400">
            Important ones — the team asking you something, an outcome, an escalation or a closure
            — are also emailed to {user.email}. SMS is not available.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function Row({
  label,
  children,
  mono = false,
}: {
  label: string
  children: ReactNode
  mono?: boolean
}) {
  return (
    <div>
      <dt className="text-[11.5px] font-medium text-ink-400">{label}</dt>
      <dd className={`mt-0.5 text-[13px] text-ink-800${mono ? ' font-mono tabular-nums' : ''}`}>
        {children}
      </dd>
    </div>
  )
}

function Bullet({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700">
        {icon}
      </span>
      <span className="text-[12.5px] leading-relaxed text-ink-600">{children}</span>
    </li>
  )
}
