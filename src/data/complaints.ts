import type { Complaint } from '@/types'

/**
 * Complaints the app starts with: none.
 *
 * Every complaint is created by a student through the submission form and
 * lives in memory for the session. The sample records that used to sit here
 * now live in `data/__fixtures__/complaints.ts`, where the test suite loads
 * them deliberately rather than the whole app inheriting them.
 */
export const complaints: Complaint[] = []
