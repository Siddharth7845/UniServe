import { useEffect } from 'react'

import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { handlingDepartments } from '@/data/departments'
import { APP_NAME, CATEGORY_META, CATEGORY_ORDER } from '@/lib/constants'
import {
  AUTO_CLOSE_AFTER_DAYS,
  DUE_SOON_HOURS,
  REOPEN_POLICY,
  RESPONSE_WINDOW_ROWS,
} from '@/lib/deadlines'

export function StaffSettingsPage() {
  useEffect(() => {
    document.title = `Settings · ${APP_NAME}`
  }, [])

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Settings"
        description="Response windows, routing rules and privacy policy for the whole portal. These are fixed in this version; ask the portal maintainer to change them."
      />

      <Tabs defaultValue="sla">
        <TabsList>
          <TabsTrigger value="sla">Response windows</TabsTrigger>
          <TabsTrigger value="routing">Routing</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
        </TabsList>

        {/* ------------------------------------------------------- SLAs */}
        <TabsContent value="sla">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Response windows</CardTitle>
                <CardDescription>
                  A new complaint must get a first response the complainant can see within the
                  first window. After that, the deadline becomes the resolution window, counted
                  from when the complaint arrived (or was reassigned or reopened). Handlers are
                  reminded {DUE_SOON_HOURS} hours before a deadline; if a department misses one,
                  the complaint moves to the Grievance Officer automatically. A resolved complaint
                  with no reply from the complainant closes after {AUTO_CLOSE_AFTER_DAYS} days, and
                  can be reopened up to {REOPEN_POLICY.maxReopens} times within{' '}
                  {REOPEN_POLICY.windowDays} days of the outcome.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Table caption="First response and resolution windows for each block">
                <TableHeader>
                  <TableRow>
                    <TableHead>Block</TableHead>
                    <TableHead className="w-[11rem]">First response</TableHead>
                    <TableHead className="w-[11rem]">Resolution</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {RESPONSE_WINDOW_ROWS.map((row) => (
                    <TableRow key={row.label}>
                      <TableCell className="text-[13px] font-medium text-ink-800">
                        {row.label}
                      </TableCell>
                      <TableCell>
                        <Hours value={row.window.firstResponse} />
                      </TableCell>
                      <TableCell>
                        <Hours value={row.window.resolution} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------- routing */}
        <TabsContent value="routing">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Default routing by category</CardTitle>
                <CardDescription>
                  Where a new complaint goes before an administrator screens it. Sensitive
                  categories bypass departments entirely.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-0 divide-y divide-ink-100">
                {CATEGORY_ORDER.map((category) => {
                  const meta = CATEGORY_META[category]
                  const target = handlingDepartments.find(
                    (department) => department.id === meta.defaultDepartmentId,
                  )

                  return (
                    <li
                      key={category}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-ink-100 text-ink-600">
                          <meta.icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium text-ink-800">
                            {meta.label}
                          </span>
                          <span className="block text-[11.5px] text-ink-400">{meta.hint}</span>
                        </span>
                      </span>

                      <span className="flex items-center gap-2">
                        {meta.sensitive ? (
                          <span className="rounded-xs border border-ink-200 bg-surface px-2 py-0.5 text-[11.5px] font-medium text-ink-700">
                            Grievance cell only
                          </span>
                        ) : null}
                        <span className="text-[12.5px] text-ink-600">
                          {target?.name ?? 'Grievance Cell'}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------- privacy */}
        <TabsContent value="privacy">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Privacy policy</CardTitle>
                <CardDescription>
                  These rules are enforced in the service layer, not just the interface.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-0 divide-y divide-ink-100">
                {[
                  {
                    label: 'Allow anonymous submissions',
                    hint: 'Students can submit without their identity being available to investigation staff.',
                    on: true,
                    locked: true,
                  },
                  {
                    label: 'Hide anonymous identity from administrators too',
                    hint: 'No role can surface an anonymous complainant through this interface.',
                    on: true,
                    locked: true,
                  },
                  {
                    label: 'Record every confidential identity view in the audit log',
                    hint: 'Each time a confidential complainant’s identity is opened, a sensitive entry is written.',
                    on: true,
                    locked: true,
                  },
                  {
                    label: 'Require senior confirmation for malicious findings',
                    hint: 'A “malicious / fabricated” outcome needs a justification, evidence and a named reviewer.',
                    on: true,
                    locked: true,
                  },
                  {
                    label: 'Let students see internal notes',
                    hint: 'Internal notes are stripped before a student view is built, so this cannot be enabled.',
                    on: false,
                    locked: true,
                  },
                ].map((setting) => (
                  <li
                    key={setting.label}
                    className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-ink-800">
                        {setting.label}
                      </span>
                      <span className="block text-[12px] leading-relaxed text-ink-500">
                        {setting.hint}
                      </span>
                      {setting.locked ? (
                        <span className="mt-1 inline-block text-[11px] font-medium text-ink-400">
                          Fixed in this version
                        </span>
                      ) : null}
                    </span>
                    <Switch
                      defaultChecked={setting.on}
                      disabled={setting.locked}
                      aria-label={setting.label}
                    />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Hours({ value }: { value: number }) {
  return <span className="text-[13px] text-ink-700 tabular-nums">{value} hours</span>
}
