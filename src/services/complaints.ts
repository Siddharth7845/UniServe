import { USE_API } from '@/config'
import * as mock from '@/services/complaints.mock'
import * as remote from '@/services/complaints.remote'

/**
 * Every page imports its complaint functions from here. With `VITE_API_URL`
 * set they go to the real backend; otherwise they run on the in-browser demo
 * data (which is also what the tests exercise).
 */
export type { ListParams, StaffStats, StudentStats } from '@/services/complaints.mock'

const impl = USE_API ? remote : mock

export const listComplaints = impl.listComplaints
export const getComplaint = impl.getComplaint
export const getStudentStats = impl.getStudentStats
export const getStaffStats = impl.getStaffStats
export const getDepartmentOverview = impl.getDepartmentOverview
export const getAnalytics = impl.getAnalytics
export const createComplaint = impl.createComplaint
export const addMessage = impl.addMessage
export const addInternalNote = impl.addInternalNote
export const assignComplaint = impl.assignComplaint
export const changeStatus = impl.changeStatus
export const changePriority = impl.changePriority
export const recordOutcome = impl.recordOutcome
export const closeComplaint = impl.closeComplaint
export const confirmResolution = impl.confirmResolution
export const requestReview = impl.requestReview
export const answerQuestion = impl.answerQuestion
export const addInvestigationAction = impl.addInvestigationAction
export const askQuestion = impl.askQuestion
export const transferToGrievanceOfficer = impl.transferToGrievanceOfficer
export const similarComplaints = impl.similarComplaints
export const supportComplaint = impl.supportComplaint
