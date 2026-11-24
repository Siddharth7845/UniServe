import { blockTypeOf } from '@/lib/constants'
import { notifyStoreChange } from '@/services/client'
import type { ListParams, StaffStats, StudentStats } from '@/services/complaints.mock'
import { api, queryString, rememberPeople } from '@/services/http'
import type { PersonRef } from '@/services/http'
import type {
  Attachment,
  BlockId,
  SimilarComplaint,
  ComplaintAnalytics,
  ComplaintDraft,
  ComplaintStatus,
  ComplaintView,
  DepartmentOverviewRow,
  Outcome,
  Paginated,
  Priority,
  User,
} from '@/types'

/**
 * The real-API twin of `complaints.mock.ts`. Same function names and results, so
 * no page knows which one it is using. The first argument (the signed-in user)
 * is kept for that reason; the server works out who is asking from the token.
 */

interface OneResponse {
  complaint: ComplaintView
  people: PersonRef[]
}

interface ListResponse extends Paginated<ComplaintView> {
  people: PersonRef[]
}

/** Runs a change, then tells the screens to refresh themselves. */
async function change(path: string, body: unknown): Promise<ComplaintView> {
  const data = await api<OneResponse>('POST', path, body)
  rememberPeople(data.people)
  notifyStoreChange()
  return data.complaint
}

const enc = encodeURIComponent

export async function listComplaints(
  _viewer: User,
  params: ListParams = {},
): Promise<Paginated<ComplaintView>> {
  const data = await api<ListResponse>('GET', `/complaints${queryString({ ...params })}`)
  rememberPeople(data.people)
  const { people: _people, ...page } = data
  return page
}

export async function getComplaint(_viewer: User, idOrReference: string): Promise<ComplaintView> {
  const data = await api<OneResponse>('GET', `/complaints/${enc(idOrReference)}`)
  rememberPeople(data.people)
  return data.complaint
}

export function getStudentStats(_viewer: User): Promise<StudentStats> {
  return api<StudentStats>('GET', '/stats/student')
}

export function getStaffStats(_viewer: User): Promise<StaffStats> {
  return api<StaffStats>('GET', '/stats/staff')
}

export async function getDepartmentOverview(_viewer: User): Promise<DepartmentOverviewRow[]> {
  const data = await api<{ rows: DepartmentOverviewRow[] }>('GET', '/stats/departments')
  return data.rows
}

export function getAnalytics(
  _viewer: User,
  options: { month?: string } = {},
): Promise<ComplaintAnalytics> {
  return api<ComplaintAnalytics>('GET', `/stats/analytics${queryString({ month: options.month })}`)
}

export async function createComplaint(draft: ComplaintDraft, _student: User): Promise<ComplaintView> {
  const { attachments, complaintType, confirmed: _confirmed, ...rest } = draft
  const typeLabel =
    draft.block && complaintType ? blockTypeOf(draft.block, complaintType)?.label : undefined

  return change('/complaints', {
    ...rest,
    typeLabel,
    attachmentIds: attachments.map((attachment) => attachment.id),
  })
}

export function addMessage(
  _viewer: User,
  idOrReference: string,
  body: string,
  options: { isInfoRequest?: boolean; attachments?: Attachment[] } = {},
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/messages`, {
    body,
    isInfoRequest: options.isInfoRequest,
    attachmentIds: options.attachments?.map((attachment) => attachment.id),
  })
}

export function addInternalNote(
  _viewer: User,
  idOrReference: string,
  body: string,
  restricted = false,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/notes`, { body, restricted })
}

export function assignComplaint(
  _viewer: User,
  idOrReference: string,
  departmentId: string,
  officerId?: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/assign`, { departmentId, officerId })
}

export function changeStatus(
  _viewer: User,
  idOrReference: string,
  status: ComplaintStatus,
  detail?: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/status`, { status, detail })
}

export function changePriority(
  _viewer: User,
  idOrReference: string,
  priority: Priority,
  reason?: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/priority`, { priority, reason })
}

export function recordOutcome(
  _viewer: User,
  idOrReference: string,
  outcome: Outcome,
  options: {
    findings: string
    justification?: string
    reviewerId?: string
    resolutionSummary?: string
  },
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/outcome`, { outcome, ...options })
}

export function closeComplaint(
  _viewer: User,
  idOrReference: string,
  note?: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/close`, { note })
}

export function confirmResolution(
  _viewer: User,
  idOrReference: string,
  rating?: 1 | 2 | 3 | 4 | 5,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/confirm`, { rating })
}

export function requestReview(
  _viewer: User,
  idOrReference: string,
  reason: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/review`, { reason })
}

export function answerQuestion(
  _viewer: User,
  idOrReference: string,
  questionId: string,
  answer: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/answer`, { questionId, answer })
}

export function addInvestigationAction(
  _viewer: User,
  idOrReference: string,
  action: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/actions`, { action })
}

export function askQuestion(
  _viewer: User,
  idOrReference: string,
  question: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/questions`, { question })
}

export function transferToGrievanceOfficer(
  _viewer: User,
  idOrReference: string,
  reason: string,
): Promise<ComplaintView> {
  return change(`/complaints/${enc(idOrReference)}/transfer`, { reason })
}

export async function similarComplaints(
  _viewer: User,
  query: { block: BlockId; typeLabel?: string; title: string },
): Promise<SimilarComplaint[]> {
  const data = await api<{ items: SimilarComplaint[] }>('GET', `/complaints/similar${queryString(query)}`)
  return data.items
}

export async function supportComplaint(
  _viewer: User,
  reference: string,
): Promise<{ reference: string; reports: number }> {
  const data = await api<{ reference: string; reports: number }>('POST', `/complaints/${enc(reference)}/support`, {})
  notifyStoreChange()
  return data
}
