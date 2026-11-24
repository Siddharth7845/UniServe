import { UserCheck } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { ComplaintTable } from '@/components/complaints/ComplaintTable'
import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME, STATUS_META } from '@/lib/constants'
import { listComplaints } from '@/services/complaints'

export function StaffAssignedPage() {
  const user = useCurrentUser()

  useEffect(() => {
    document.title = `My assignments · ${APP_NAME}`
  }, [])

  const result = useAsync(
    () => listComplaints(user, { assignedToId: user.id, pageSize: 50, sort: 'due' }),
    [user.id],
  )

  const items = result.data?.items ?? []
  const open = items.filter((complaint) => STATUS_META[complaint.status].open)
  const done = items.filter((complaint) => !STATUS_META[complaint.status].open)

  return (
    <div className="grid gap-5">
      <PageHeader
        title="My assignments"
        description={`Complaints allocated to you personally, soonest deadline first.`}
      />

      {result.state === 'error' ? (
        <ErrorState error={result.error} onRetry={result.reload} context="your assignments" />
      ) : result.isFirstLoad ? (
        <Card>
          <LoadingRegion label="Loading your assignments" className="p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="mt-3 flex items-center gap-4 first:mt-0">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 flex-1" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-3.5 w-12" />
              </div>
            ))}
          </LoadingRegion>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="Nothing assigned to you"
          description="When the grievance cell routes a complaint to you it will appear here, with its deadline."
          action={
            <Button asChild variant="secondary">
              <Link to="/staff/complaints">Browse the full queue</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          <section className="min-w-0">
            <h2 className="mb-2.5 text-[15px] font-semibold text-ink-900">
              Open
              <span className="ml-2 rounded-xs bg-ink-100 px-2 py-0.5 text-[11.5px] font-normal text-ink-600 tabular-nums">
                {open.length}
              </span>
            </h2>
            {open.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                compact
                title="Nothing open"
                description="Everything assigned to you has been resolved or closed."
              />
            ) : (
              <Card className="overflow-hidden">
                <ComplaintTable complaints={open} variant="staff" />
              </Card>
            )}
          </section>

          {done.length > 0 ? (
            <section className="min-w-0">
              <h2 className="mb-2.5 text-[15px] font-semibold text-ink-900">
                Resolved and closed
                <span className="ml-2 rounded-xs bg-ink-100 px-2 py-0.5 text-[11.5px] font-normal text-ink-600 tabular-nums">
                  {done.length}
                </span>
              </h2>
              <Card className="overflow-hidden">
                <ComplaintTable complaints={done} variant="staff" />
              </Card>
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
