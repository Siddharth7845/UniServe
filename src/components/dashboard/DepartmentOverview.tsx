import { Link } from 'react-router-dom'

import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BLOCK_META } from '@/lib/constants'
import type { DepartmentOverviewRow } from '@/types'

/**
 * The Grievance Officer's view of every department at a glance: who the
 * officer is and how that department's complaints are progressing.
 */
export function DepartmentOverview({ rows }: { rows: DepartmentOverviewRow[] }) {
  return (
    <Card className="overflow-hidden">
      <Table caption="Complaint progress by department">
        <TableHeader>
          <TableRow>
            <TableHead>Department</TableHead>
            <TableHead>Officer</TableHead>
            <TableHead className="w-[5rem] text-right">Total</TableHead>
            <TableHead className="w-[5rem] text-right">Open</TableHead>
            <TableHead className="w-[5.5rem] text-right">Overdue</TableHead>
            <TableHead className="w-[5.5rem] text-right">Resolved</TableHead>
            <TableHead className="w-[6.5rem] text-right">Transferred</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.block}>
              <TableCell className="font-medium text-ink-900">
                <Link
                  to={`/staff/complaints?block=${row.block}`}
                  className="rounded-xs underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  {BLOCK_META[row.block].label}
                </Link>
              </TableCell>
              <TableCell className="text-[12.5px] text-ink-600">{row.officerName ?? '—'}</TableCell>
              <TableCell className="text-right tabular-nums">{row.total}</TableCell>
              <TableCell className="text-right tabular-nums">{row.open}</TableCell>
              <TableCell
                className={`text-right tabular-nums ${row.overdue > 0 ? 'font-medium text-danger-600' : ''}`}
              >
                {row.overdue}
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.resolved}</TableCell>
              <TableCell className="text-right tabular-nums">
                <Link
                  to={`/staff/complaints?block=${row.block}&transferred=1`}
                  className="rounded-xs underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  {row.transferred}
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
