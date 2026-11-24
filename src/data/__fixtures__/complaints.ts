import { daysAgo, hoursAgo, hoursFromNow } from '@/lib/dates'
import type { Complaint } from '@/types'

/**
 * Seed complaints.
 *
 * Timestamps are anchored to the moment the module loads so the demo always
 * reads as live ("2 hours ago", "Due in 14h") rather than drifting stale.
 */

const now = new Date()
const ago = (hours: number) => hoursAgo(hours, now)
const ahead = (hours: number) => hoursFromNow(hours, now)
const days = (count: number) => daysAgo(count, now)

export const complaints: Complaint[] = [
  /* ==================================================================== */
  /* CMP-2026-00142 — the reference journey: hostel water supply          */
  /* ==================================================================== */
  {
    id: 'cmp-00142',
    reference: 'CMP-2026-00142',
    title: 'Water supply issue in Hostel Block B',
    description:
      'There has been no water supply on the third and fourth floors of Hostel Block B between 6 AM and 10 AM for the past five days. This is the window when most of us get ready for morning classes, so a lot of students are either missing the first lecture or leaving without bathing.\n\nThe overhead tank appears to be filled only once at night and it runs out by early morning. We raised it verbally with the floor caretaker twice last week and were told the motor timing would be changed, but nothing has changed so far.',
    category: 'HOSTEL',
    status: 'INVESTIGATION',
    priority: 'HIGH',
    privacy: 'CONFIDENTIAL',
    studentId: 'stu-aarav',
    submittedAt: ago(50),
    updatedAt: ago(2),
    incidentAt: days(6),
    location: 'Hostel Block B, 3rd and 4th floor',
    involvedParties: 'Block B caretaker, hostel maintenance staff',
    hasHappenedBefore: true,
    witnesses: 'YES',
    assignedDepartmentId: 'dept-hostel',
    assignedToId: 'staff-neha',
    dueAt: ahead(14),
    attachments: [
      {
        id: 'att-142-1',
        filename: 'block-b-empty-tank.jpg',
        mimeType: 'image/jpeg',
        size: 1_842_000,
        uploadedAt: ago(50),
        uploadedById: 'stu-aarav',
      },
      {
        id: 'att-142-2',
        filename: 'floor-signatures.pdf',
        mimeType: 'application/pdf',
        size: 412_000,
        uploadedAt: ago(50),
        uploadedById: 'stu-aarav',
      },
    ],
    timeline: [
      {
        id: 'tl-142-1',
        type: 'SUBMITTED',
        label: 'Complaint submitted',
        detail: 'Received by the Grievance Cell and queued for screening.',
        at: ago(50),
        actorId: 'stu-aarav',
      },
      {
        id: 'tl-142-2',
        type: 'SCREENED',
        label: 'Screening completed',
        detail:
          'Verified as a hostel maintenance matter affecting multiple residents. Priority set to High.',
        at: ago(49),
        actorId: 'staff-rahul',
      },
      {
        id: 'tl-142-3',
        type: 'PRIORITY_CHANGED',
        label: 'Priority set to High',
        detail: 'Affects daily attendance for a full floor of residents.',
        at: ago(49),
        actorId: 'staff-rahul',
      },
      {
        id: 'tl-142-4',
        type: 'ASSIGNED',
        label: 'Assigned to Hostel Administration',
        detail: 'Neha Kapoor, Hostel Administration Officer, is handling this complaint.',
        at: ago(48),
        actorId: 'staff-rahul',
      },
      {
        id: 'tl-142-5',
        type: 'INVESTIGATION_STARTED',
        label: 'Investigation in progress',
        detail: 'Site inspection carried out and pump records requested from Maintenance.',
        at: ago(26),
        actorId: 'staff-neha',
      },
      {
        id: 'tl-142-6',
        type: 'NOTE_ADDED',
        label: 'Internal note added',
        at: ago(25),
        actorId: 'staff-neha',
        internal: true,
      },
      {
        id: 'tl-142-7',
        type: 'STATUS_CHANGED',
        label: 'Update shared with student',
        detail: 'Interim arrangement put in place while the pump is repaired.',
        at: ago(2),
        actorId: 'staff-neha',
      },
    ],
    messages: [
      {
        id: 'msg-142-1',
        authorId: 'staff-rahul',
        authorRole: 'ADMINISTRATOR',
        body: 'Thank you for reporting this. Your complaint has been assigned to the Hostel Administration. We are reviewing the issue and will inspect the Block B pump and tank schedule today.',
        at: ago(48),
      },
      {
        id: 'msg-142-2',
        authorId: 'stu-aarav',
        authorRole: 'STUDENT',
        body: 'Thank you. The issue is still occurring this morning — there was no water again between 6 and 9 AM.',
        at: ago(27),
      },
      {
        id: 'msg-142-3',
        authorId: 'staff-neha',
        authorRole: 'ADMINISTRATOR',
        body: 'I inspected Block B this afternoon along with the maintenance supervisor. The booster pump for the upper floors is running at reduced capacity and needs a part replaced. The order has been placed and the technician is scheduled for tomorrow morning.\n\nIn the meantime, the tank will be filled twice — at 11 PM and again at 4:30 AM — so that the morning supply holds. Please tell me if tomorrow morning is still dry.',
        at: ago(2),
      },
    ],
    internalNotes: [
      {
        id: 'note-142-1',
        authorId: 'staff-neha',
        body: 'Booster pump #2 impeller worn. Maintenance has confirmed a replacement part is in stock at the central store. Labour to be arranged through the AMC vendor — no additional sanction needed.',
        at: ago(25),
      },
      {
        id: 'note-142-2',
        authorId: 'staff-neha',
        body: 'Third similar report from Block B in this quarter (see CMP-2026-00128 for mess-related follow-up). Recommend a preventive maintenance schedule review for Block B once this is closed.',
        at: ago(24),
      },
      {
        id: 'note-142-3',
        authorId: 'staff-rahul',
        body: 'Complainant identity held by the Grievance Cell only. Do not share the name with block staff — the caretaker is named in the complaint.',
        at: ago(48),
        restricted: true,
      },
    ],
    investigation: {
      startedAt: ago(26),
      leadInvestigatorId: 'staff-neha',
      questions: [
        {
          id: 'q-142-1',
          question: 'Are the lower floors of Block B also affected, or only the 3rd and 4th?',
          askedAt: ago(26),
          answer: 'Only the 3rd and 4th floors. Ground and 1st floor have water normally.',
          answeredAt: ago(24),
        },
      ],
      actionsTaken: [
        {
          id: 'act-142-1',
          action: 'Site inspection of Block B tank and booster pump',
          at: ago(26),
          byId: 'staff-neha',
        },
        {
          id: 'act-142-2',
          action: 'Pump running logs for the last 10 days requested from Maintenance',
          at: ago(25),
          byId: 'staff-neha',
        },
        {
          id: 'act-142-3',
          action: 'Interim double-filling schedule issued to hostel staff',
          at: ago(2),
          byId: 'staff-neha',
        },
      ],
      findings:
        'Reduced booster-pump capacity confirmed. The single overnight fill cannot sustain morning demand on the upper floors. Part replacement scheduled; interim schedule in place.',
    },
  },

  /* ==================================================================== */
  /* CMP-2026-00138 — action required: exam marks                         */
  /* ==================================================================== */
  {
    id: 'cmp-00138',
    reference: 'CMP-2026-00138',
    title: 'Practical exam marks not updated on the student portal',
    description:
      'My Data Structures practical marks for the May 2026 examination are still showing as "NA" on the student portal, while my classmates can see theirs. I have already collected the internal award sheet from the department and it shows 47/50.\n\nThis is blocking my scholarship renewal application because the portal generates the SGPA sheet from these marks.',
    category: 'EXAMINATION',
    status: 'ACTION_REQUIRED',
    priority: 'MEDIUM',
    privacy: 'NORMAL',
    studentId: 'stu-aarav',
    submittedAt: days(5),
    updatedAt: ago(20),
    incidentAt: days(9),
    location: 'Student portal / Examination Cell',
    hasHappenedBefore: false,
    witnesses: 'NO',
    assignedDepartmentId: 'dept-exam-cell',
    assignedToId: 'staff-meera',
    dueAt: ahead(28),
    attachments: [
      {
        id: 'att-138-1',
        filename: 'portal-screenshot.png',
        mimeType: 'image/png',
        size: 288_400,
        uploadedAt: days(5),
        uploadedById: 'stu-aarav',
      },
    ],
    timeline: [
      {
        id: 'tl-138-1',
        type: 'SUBMITTED',
        label: 'Complaint submitted',
        at: days(5),
        actorId: 'stu-aarav',
      },
      {
        id: 'tl-138-2',
        type: 'SCREENED',
        label: 'Screening completed',
        detail: 'Routed to the Examination Cell as a records correction request.',
        at: days(5),
        actorId: 'staff-rahul',
      },
      {
        id: 'tl-138-3',
        type: 'ASSIGNED',
        label: 'Assigned to Examination Cell',
        at: days(4),
        actorId: 'staff-rahul',
      },
      {
        id: 'tl-138-4',
        type: 'INFO_REQUESTED',
        label: 'Additional information requested',
        detail: 'A scan of the internal award sheet is needed to match the records.',
        at: ago(20),
        actorId: 'staff-meera',
      },
    ],
    messages: [
      {
        id: 'msg-138-1',
        authorId: 'staff-meera',
        authorRole: 'ADMINISTRATOR',
        body: 'We have located your record. The practical award for your batch was uploaded but one section failed validation, which is why your marks are blank.\n\nTo correct it we need a scan or clear photograph of the internal award sheet you collected from the department, showing the subject code and your roll number. Could you attach it here?',
        at: ago(20),
        isInfoRequest: true,
      },
    ],
    internalNotes: [
      {
        id: 'note-138-1',
        authorId: 'staff-meera',
        body: 'Batch upload CS-DS-PR-MAY26 shows 3 rows rejected on roll-number mismatch. Same fix will likely apply to two other students in the same section — check before closing.',
        at: ago(21),
      },
    ],
  },

  /* ==================================================================== */
  /* CMP-2026-00151 — freshly submitted, in screening                     */
  /* ==================================================================== */
  {
    id: 'cmp-00151',
    reference: 'CMP-2026-00151',
    title: 'Late fee charged despite paying before the deadline',
    description:
      'I paid my semester fee on 18 August through the college payment gateway and have the transaction receipt. The portal has still added a late fee of ₹1,500 to my account and is now blocking my hall ticket download.',
    category: 'FEES',
    status: 'UNDER_REVIEW',
    priority: 'MEDIUM',
    privacy: 'NORMAL',
    studentId: 'stu-aarav',
    submittedAt: ago(6),
    updatedAt: ago(5),
    incidentAt: days(8),
    location: 'Fee portal / Finance Office',
    hasHappenedBefore: false,
    witnesses: 'NO',
    dueAt: ahead(42),
    attachments: [
      {
        id: 'att-151-1',
        filename: 'fee-receipt-18aug.pdf',
        mimeType: 'application/pdf',
        size: 96_300,
        uploadedAt: ago(6),
        uploadedById: 'stu-aarav',
      },
    ],
    timeline: [
      {
        id: 'tl-151-1',
        type: 'SUBMITTED',
        label: 'Complaint submitted',
        at: ago(6),
        actorId: 'stu-aarav',
      },
      {
        id: 'tl-151-2',
        type: 'STATUS_CHANGED',
        label: 'Screening started',
        detail: 'The Grievance Cell is checking which department should handle this.',
        at: ago(5),
        actorId: 'staff-rahul',
      },
    ],
    messages: [],
    internalNotes: [],
  },

  /* ==================================================================== */
  /* CMP-2026-00121 — resolved, waiting for the student to confirm        */
  /* ==================================================================== */
  {
    id: 'cmp-00121',
    reference: 'CMP-2026-00121',
    title: 'Wi-Fi drops repeatedly in the Library reading hall',
    description:
      'The Wi-Fi in the first-floor reading hall disconnects every few minutes. It reconnects on its own but any download or online test gets interrupted. It works normally in the ground-floor stacks area, so it seems specific to the reading hall.',
    category: 'IT',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    privacy: 'NORMAL',
    studentId: 'stu-aarav',
    submittedAt: days(12),
    updatedAt: days(3),
    incidentAt: days(14),
    location: 'Central Library, first-floor reading hall',
    hasHappenedBefore: true,
    witnesses: 'YES',
    assignedDepartmentId: 'dept-it',
    assignedToId: 'staff-arjun',
    dueAt: days(8),
    resolvedAt: days(3),
    resolutionSummary:
      'The reading-hall access point was overloaded because a second access point on the same floor had failed. The failed unit was replaced and channel allocation was rebalanced. Signal strength and client counts have been stable for the last four days.',
    attachments: [],
    timeline: [
      { id: 'tl-121-1', type: 'SUBMITTED', label: 'Complaint submitted', at: days(12), actorId: 'stu-aarav' },
      { id: 'tl-121-2', type: 'SCREENED', label: 'Screening completed', at: days(12), actorId: 'staff-rahul' },
      { id: 'tl-121-3', type: 'ASSIGNED', label: 'Assigned to IT Services', at: days(11), actorId: 'staff-rahul' },
      {
        id: 'tl-121-4',
        type: 'INVESTIGATION_STARTED',
        label: 'Investigation in progress',
        detail: 'Access-point logs pulled for the reading hall.',
        at: days(10),
        actorId: 'staff-arjun',
      },
      {
        id: 'tl-121-5',
        type: 'OUTCOME_RECORDED',
        label: 'Outcome recorded: Resolved',
        detail: 'Faulty access point replaced and channels rebalanced.',
        at: days(3),
        actorId: 'staff-arjun',
      },
      {
        id: 'tl-121-6',
        type: 'RESOLVED',
        label: 'Marked as resolved',
        detail: 'Awaiting your confirmation that the issue is fixed.',
        at: days(3),
        actorId: 'staff-arjun',
      },
    ],
    messages: [
      {
        id: 'msg-121-1',
        authorId: 'staff-arjun',
        authorRole: 'ADMINISTRATOR',
        body: 'Confirmed from the controller logs — one of the two access points on that floor had failed, so all reading-hall clients were crowding onto a single unit. We have replaced the failed access point and rebalanced the channels.\n\nPlease try it over the next couple of days and let us know if it is stable.',
        at: days(3),
      },
    ],
    internalNotes: [
      {
        id: 'note-121-1',
        authorId: 'staff-arjun',
        body: 'AP-LIB-1F-02 dead on PoE port 14. Switch port tested fine. Unit swapped from spares; RMA raised with the vendor.',
        at: days(4),
      },
    ],
    investigation: {
      startedAt: days(10),
      leadInvestigatorId: 'staff-arjun',
      questions: [],
      actionsTaken: [
        { id: 'act-121-1', action: 'Pulled 7 days of controller logs for library APs', at: days(10), byId: 'staff-arjun' },
        { id: 'act-121-2', action: 'Replaced failed access point AP-LIB-1F-02', at: days(4), byId: 'staff-arjun' },
        { id: 'act-121-3', action: 'Rebalanced 2.4/5 GHz channel allocation on the floor', at: days(4), byId: 'staff-arjun' },
      ],
      findings: 'Single-AP overload caused by an undetected hardware failure on the second unit.',
      outcome: 'RESOLVED',
      outcomeRecordedAt: days(3),
      outcomeRecordedById: 'staff-arjun',
    },
  },

  /* ==================================================================== */
  /* CMP-2026-00087 — closed and rated, the archive case                  */
  /* ==================================================================== */
  {
    id: 'cmp-00087',
    reference: 'CMP-2026-00087',
    title: 'Projector in Lecture Hall 4 not working',
    description:
      'The ceiling projector in Lecture Hall 4 has not powered on for the last two weeks. Faculty have been dictating slides instead, which is slowing down the syllabus for two subjects.',
    category: 'INFRASTRUCTURE',
    status: 'CLOSED',
    priority: 'LOW',
    privacy: 'NORMAL',
    studentId: 'stu-aarav',
    submittedAt: days(48),
    updatedAt: days(39),
    incidentAt: days(56),
    location: 'Academic Block A, Lecture Hall 4',
    hasHappenedBefore: false,
    witnesses: 'YES',
    assignedDepartmentId: 'dept-infrastructure',
    assignedToId: 'staff-suresh',
    dueAt: days(44),
    resolvedAt: days(41),
    closedAt: days(39),
    resolutionSummary:
      'The projector lamp module had failed. A replacement lamp was fitted and the unit was tested with two lectures before closing the complaint.',
    satisfactionRating: 5,
    attachments: [],
    timeline: [
      { id: 'tl-087-1', type: 'SUBMITTED', label: 'Complaint submitted', at: days(48), actorId: 'stu-aarav' },
      { id: 'tl-087-2', type: 'SCREENED', label: 'Screening completed', at: days(48), actorId: 'staff-rahul' },
      { id: 'tl-087-3', type: 'ASSIGNED', label: 'Assigned to Estate & Maintenance', at: days(47), actorId: 'staff-rahul' },
      { id: 'tl-087-4', type: 'RESOLVED', label: 'Marked as resolved', at: days(41), actorId: 'staff-suresh' },
      {
        id: 'tl-087-5',
        type: 'CLOSED',
        label: 'Complaint closed',
        detail: 'Closed after the student confirmed the projector was working.',
        at: days(39),
        actorId: 'staff-rahul',
      },
    ],
    messages: [
      {
        id: 'msg-087-1',
        authorId: 'staff-suresh',
        authorRole: 'ADMINISTRATOR',
        body: 'The lamp module was replaced on Tuesday and the projector has been tested. Please confirm if it is working during your classes this week.',
        at: days(41),
      },
      {
        id: 'msg-087-2',
        authorId: 'stu-aarav',
        authorRole: 'STUDENT',
        body: 'It worked in both lectures today. Thank you for sorting it out.',
        at: days(40),
      },
    ],
    internalNotes: [],
    investigation: {
      leadInvestigatorId: 'staff-suresh',
      questions: [],
      actionsTaken: [{ id: 'act-087-1', action: 'Lamp module replaced and unit tested', at: days(41), byId: 'staff-suresh' }],
      outcome: 'RESOLVED',
      outcomeRecordedAt: days(41),
      outcomeRecordedById: 'staff-suresh',
    },
  },

  /* ==================================================================== */
  /* Other students — the staff queue                                     */
  /* ==================================================================== */
  {
    id: 'cmp-00150',
    reference: 'CMP-2026-00150',
    title: 'Senior students pressuring first years near the sports complex',
    description:
      'A group of senior students has been stopping first-year students on the path behind the sports complex in the evenings, asking them to do things like carry bags, buy food and stand in a line while being recorded on a phone. It happened again two evenings ago at about 7:30 PM.\n\nI am reporting this anonymously because the seniors involved are in the same hostel wing and I am worried about being identified.',
    category: 'HARASSMENT',
    status: 'INVESTIGATION',
    priority: 'CRITICAL',
    privacy: 'ANONYMOUS',
    studentId: 'stu-simran',
    submittedAt: ago(30),
    updatedAt: ago(4),
    incidentAt: days(2),
    location: 'Path behind the sports complex',
    involvedParties: 'A group of 4–5 senior students, description provided in evidence',
    hasHappenedBefore: true,
    witnesses: 'PREFER_NOT_TO_SAY',
    assignedDepartmentId: 'dept-grievance-cell',
    assignedToId: 'staff-kavita',
    dueAt: ahead(6),
    attachments: [
      {
        id: 'att-150-1',
        filename: 'incident-account.pdf',
        mimeType: 'application/pdf',
        size: 154_000,
        uploadedAt: ago(30),
        uploadedById: 'stu-simran',
      },
    ],
    timeline: [
      { id: 'tl-150-1', type: 'SUBMITTED', label: 'Complaint submitted', at: ago(30) },
      {
        id: 'tl-150-2',
        type: 'SCREENED',
        label: 'Screening completed',
        detail: 'Escalated to the Internal Committee under the anti-ragging policy.',
        at: ago(29),
        actorId: 'staff-rahul',
      },
      { id: 'tl-150-3', type: 'PRIORITY_CHANGED', label: 'Priority set to Critical', at: ago(29), actorId: 'staff-rahul' },
      { id: 'tl-150-4', type: 'ASSIGNED', label: 'Assigned to Grievance Cell', at: ago(29), actorId: 'staff-rahul' },
      {
        id: 'tl-150-5',
        type: 'INVESTIGATION_STARTED',
        label: 'Investigation in progress',
        detail: 'Security camera footage requested and evening patrol increased.',
        at: ago(28),
        actorId: 'staff-kavita',
      },
      { id: 'tl-150-6', type: 'NOTE_ADDED', label: 'Internal note added', at: ago(4), actorId: 'staff-kavita', internal: true },
    ],
    messages: [
      {
        id: 'msg-150-1',
        authorId: 'staff-kavita',
        authorRole: 'ADMINISTRATOR',
        body: 'Thank you for reporting this. You do not need to reveal who you are to continue this conversation.\n\nWe have requested the security camera footage for that path for the last two weeks and evening patrols there have been increased from today. If you are able to tell us the approximate dates and times of earlier incidents, that will help us match the footage — but please only share what you are comfortable sharing.',
        at: ago(28),
      },
      {
        id: 'msg-150-2',
        authorRole: 'STUDENT',
        authorLabel: 'You (anonymous)',
        body: 'It also happened last Thursday around the same time, and once the week before on a Saturday evening.',
        at: ago(6),
      },
      {
        id: 'msg-150-3',
        authorId: 'staff-kavita',
        authorRole: 'ADMINISTRATOR',
        body: 'That is very helpful, thank you. We have narrowed the footage request to those two evenings and the committee will meet tomorrow to review what we have.',
        at: ago(4),
      },
    ],
    internalNotes: [
      {
        id: 'note-150-1',
        authorId: 'staff-kavita',
        body: 'Anti-ragging committee convened for tomorrow 11 AM. Security has pulled footage for the two dates given. Wing warden briefed without naming the complainant.',
        at: ago(4),
        restricted: true,
      },
    ],
    investigation: {
      startedAt: ago(28),
      leadInvestigatorId: 'staff-kavita',
      questions: [
        {
          id: 'q-150-1',
          question: 'Can you recall approximate dates and times of the earlier incidents?',
          askedAt: ago(28),
          answer: 'Last Thursday around 7:30 PM, and a Saturday evening the week before.',
          answeredAt: ago(6),
        },
      ],
      actionsTaken: [
        { id: 'act-150-1', action: 'Security camera footage requested for the sports complex path', at: ago(28), byId: 'staff-kavita' },
        { id: 'act-150-2', action: 'Evening security patrol on that route increased', at: ago(27), byId: 'staff-kavita' },
        { id: 'act-150-3', action: 'Anti-ragging committee meeting scheduled', at: ago(4), byId: 'staff-kavita' },
      ],
    },
  },

  {
    id: 'cmp-00144',
    reference: 'CMP-2026-00144',
    title: 'Merit scholarship refund not credited after two months',
    description:
      'My merit scholarship refund for the even semester was approved in June but has not been credited to my account. The Finance Office has asked me to check with the bank twice; the bank says no credit has been attempted against my account.',
    category: 'FEES',
    status: 'INVESTIGATION',
    priority: 'HIGH',
    privacy: 'NORMAL',
    studentId: 'stu-ishaan',
    submittedAt: days(7),
    updatedAt: ago(30),
    incidentAt: days(60),
    location: 'Finance Office',
    hasHappenedBefore: false,
    witnesses: 'NO',
    assignedDepartmentId: 'dept-finance',
    assignedToId: 'staff-deepak',
    dueAt: ago(6),
    attachments: [
      {
        id: 'att-144-1',
        filename: 'scholarship-approval-letter.pdf',
        mimeType: 'application/pdf',
        size: 221_000,
        uploadedAt: days(7),
        uploadedById: 'stu-ishaan',
      },
      {
        id: 'att-144-2',
        filename: 'bank-statement-june-aug.pdf',
        mimeType: 'application/pdf',
        size: 508_000,
        uploadedAt: days(7),
        uploadedById: 'stu-ishaan',
      },
    ],
    timeline: [
      { id: 'tl-144-1', type: 'SUBMITTED', label: 'Complaint submitted', at: days(7), actorId: 'stu-ishaan' },
      { id: 'tl-144-2', type: 'SCREENED', label: 'Screening completed', at: days(7), actorId: 'staff-rahul' },
      { id: 'tl-144-3', type: 'ASSIGNED', label: 'Assigned to Finance Office', at: days(6), actorId: 'staff-rahul' },
      { id: 'tl-144-4', type: 'INVESTIGATION_STARTED', label: 'Investigation in progress', at: days(4), actorId: 'staff-deepak' },
    ],
    messages: [
      {
        id: 'msg-144-1',
        authorId: 'staff-deepak',
        authorRole: 'ADMINISTRATOR',
        body: 'We have traced your file. The refund was included in the June disbursement batch but the batch was returned by the bank because of a mismatch in the IFSC code held on record. We are correcting the record and the refund will move in the next disbursement cycle.',
        at: ago(30),
      },
    ],
    internalNotes: [
      {
        id: 'note-144-1',
        authorId: 'staff-deepak',
        body: 'IFSC on record is the pre-merger code. 11 students in the June batch are affected by the same issue — bulk correction requested from the bank.',
        at: ago(30),
      },
    ],
    investigation: {
      startedAt: days(4),
      leadInvestigatorId: 'staff-deepak',
      questions: [],
      actionsTaken: [
        { id: 'act-144-1', action: 'Traced the June disbursement batch and return file', at: days(4), byId: 'staff-deepak' },
        { id: 'act-144-2', action: 'Bulk IFSC correction requested from the bank', at: ago(30), byId: 'staff-deepak' },
      ],
      findings: 'Refund failed at the bank due to a stale IFSC code held on the student record, not a sanction issue.',
    },
  },

  {
    id: 'cmp-00135',
    reference: 'CMP-2026-00135',
    title: 'Revaluation result still pending after four weeks',
    description:
      'I applied for revaluation of my Thermodynamics paper on 22 July. The published timeline says results are declared within 21 days. It has been over four weeks and the portal still shows "under process".',
    category: 'EXAMINATION',
    status: 'REOPENED',
    priority: 'HIGH',
    privacy: 'NORMAL',
    studentId: 'stu-rohan',
    submittedAt: days(16),
    updatedAt: ago(44),
    incidentAt: days(35),
    location: 'Examination Cell',
    hasHappenedBefore: false,
    witnesses: 'NO',
    assignedDepartmentId: 'dept-exam-cell',
    assignedToId: 'staff-meera',
    dueAt: ahead(30),
    resolvedAt: days(5),
    resolutionSummary:
      'The revaluation file was located and the result was scheduled for declaration in the next results batch.',
    appeal: {
      requestedAt: ago(44),
      reason:
        'The complaint was marked resolved but the result is still not visible on the portal, and the next batch date has already passed. Nothing has actually changed for me.',
    },
    attachments: [
      {
        id: 'att-135-1',
        filename: 'revaluation-application.pdf',
        mimeType: 'application/pdf',
        size: 132_000,
        uploadedAt: days(16),
        uploadedById: 'stu-rohan',
      },
    ],
    timeline: [
      { id: 'tl-135-1', type: 'SUBMITTED', label: 'Complaint submitted', at: days(16), actorId: 'stu-rohan' },
      { id: 'tl-135-2', type: 'SCREENED', label: 'Screening completed', at: days(16), actorId: 'staff-rahul' },
      { id: 'tl-135-3', type: 'ASSIGNED', label: 'Assigned to Examination Cell', at: days(15), actorId: 'staff-meera' },
      { id: 'tl-135-4', type: 'RESOLVED', label: 'Marked as resolved', at: days(5), actorId: 'staff-meera' },
      {
        id: 'tl-135-5',
        type: 'REOPENED',
        label: 'Reopened at the student’s request',
        detail: 'The student reported that the result is still not visible on the portal.',
        at: ago(44),
        actorId: 'staff-rahul',
      },
    ],
    messages: [
      {
        id: 'msg-135-1',
        authorId: 'staff-meera',
        authorRole: 'ADMINISTRATOR',
        body: 'Your revaluation file has been located and the result is scheduled for the next declaration batch.',
        at: days(5),
      },
      {
        id: 'msg-135-2',
        authorId: 'stu-rohan',
        authorRole: 'STUDENT',
        body: 'The batch date has passed and the portal still shows "under process". Nothing has changed at my end.',
        at: ago(44),
      },
      {
        id: 'msg-135-3',
        authorId: 'staff-rahul',
        authorRole: 'ADMINISTRATOR',
        body: 'You are right that the outcome did not hold. I have reopened the complaint and asked the Examination Cell for a dated commitment rather than a batch reference. I will personally check this on Monday.',
        at: ago(43),
      },
    ],
    internalNotes: [
      {
        id: 'note-135-1',
        authorId: 'staff-rahul',
        body: 'Resolved prematurely — the outcome depended on a batch that had not run. Reminder for the team: do not mark resolved on a scheduled action, only on a completed one.',
        at: ago(43),
      },
    ],
  },

  {
    id: 'cmp-00131',
    reference: 'CMP-2026-00131',
    title: 'Library closing earlier than the announced hours',
    description:
      'The notice board says the library is open until 8 PM during exam weeks but staff have been asking students to leave by 7:15 PM.',
    category: 'LIBRARY',
    status: 'CLOSED',
    priority: 'LOW',
    privacy: 'NORMAL',
    studentId: 'stu-priya',
    submittedAt: days(26),
    updatedAt: days(18),
    incidentAt: days(30),
    location: 'Central Library',
    hasHappenedBefore: true,
    witnesses: 'YES',
    assignedDepartmentId: 'dept-library',
    assignedToId: 'staff-deepak',
    dueAt: days(22),
    resolvedAt: days(19),
    closedAt: days(18),
    resolutionSummary:
      'Entry and exit logs for the fortnight were checked against the roster. The closing announcement is made at 7:45 PM and the doors close at 8 PM, but on two of the fourteen days staff began clearing the reading hall early. The head librarian has reissued the closing procedure to all evening staff.',
    satisfactionRating: 3,
    attachments: [],
    timeline: [
      { id: 'tl-131-1', type: 'SUBMITTED', label: 'Complaint submitted', at: days(26), actorId: 'stu-priya' },
      { id: 'tl-131-2', type: 'SCREENED', label: 'Screening completed', at: days(26), actorId: 'staff-rahul' },
      { id: 'tl-131-3', type: 'ASSIGNED', label: 'Assigned to Central Library', at: days(25), actorId: 'staff-rahul' },
      {
        id: 'tl-131-4',
        type: 'OUTCOME_RECORDED',
        label: 'Outcome recorded: Unsubstantiated',
        detail:
          'The pattern described could not be confirmed across the period, though two early closures were found and addressed.',
        at: days(19),
        actorId: 'staff-deepak',
      },
      { id: 'tl-131-5', type: 'CLOSED', label: 'Complaint closed', at: days(18), actorId: 'staff-rahul' },
    ],
    messages: [
      {
        id: 'msg-131-1',
        authorId: 'staff-deepak',
        authorRole: 'ADMINISTRATOR',
        body: 'We checked the door logs against the staff roster for the whole fortnight. On most days the hall was cleared at the correct time, but we did find two days where clearing started early, and the closing procedure has been reissued to all evening staff.\n\nBecause the wider pattern could not be confirmed, the outcome is recorded as unsubstantiated. That is not a finding that your report was wrong — it means the evidence did not establish the pattern across the period.',
        at: days(19),
      },
    ],
    internalNotes: [
      {
        id: 'note-131-1',
        authorId: 'staff-deepak',
        body: 'Door log CSV for 14 days attached to the internal file. Two exceptions on the 9th and 14th, both with the same evening attendant. Verbal counselling recorded.',
        at: days(19),
      },
    ],
    investigation: {
      startedAt: days(24),
      leadInvestigatorId: 'staff-deepak',
      questions: [],
      actionsTaken: [
        { id: 'act-131-1', action: 'Door entry/exit logs for 14 days reviewed against roster', at: days(21), byId: 'staff-deepak' },
        { id: 'act-131-2', action: 'Closing procedure reissued to evening staff', at: days(19), byId: 'staff-deepak' },
      ],
      findings:
        'Two early closures confirmed out of fourteen days. A systematic pattern of closing at 7:15 PM was not established.',
      outcome: 'UNSUBSTANTIATED',
      outcomeRecordedAt: days(19),
      outcomeRecordedById: 'staff-deepak',
      outcomeJustification:
        'Door logs show correct closing on 12 of 14 days. The two exceptions were addressed with the staff concerned.',
    },
  },

  {
    id: 'cmp-00128',
    reference: 'CMP-2026-00128',
    title: 'Mess food quality has declined in Block B',
    description:
      'The quality and quantity of food in the Block B mess has dropped noticeably since the vendor changed last month. Roti count has been reduced and the evening meal is often cold.',
    category: 'HOSTEL',
    status: 'CLOSED',
    priority: 'MEDIUM',
    privacy: 'NORMAL',
    studentId: 'stu-rohan',
    submittedAt: days(31),
    updatedAt: days(21),
    incidentAt: days(40),
    location: 'Hostel Block B mess',
    hasHappenedBefore: false,
    witnesses: 'YES',
    assignedDepartmentId: 'dept-hostel',
    assignedToId: 'staff-neha',
    dueAt: days(27),
    resolvedAt: days(23),
    closedAt: days(21),
    resolutionSummary:
      'A mess committee inspection confirmed portion sizes below the contracted menu. The vendor was issued a formal warning, portion sizes were restored and a student representative now signs the daily menu register.',
    satisfactionRating: 4,
    attachments: [],
    timeline: [
      { id: 'tl-128-1', type: 'SUBMITTED', label: 'Complaint submitted', at: days(31), actorId: 'stu-rohan' },
      { id: 'tl-128-2', type: 'SCREENED', label: 'Screening completed', at: days(31), actorId: 'staff-rahul' },
      { id: 'tl-128-3', type: 'ASSIGNED', label: 'Assigned to Hostel Administration', at: days(30), actorId: 'staff-rahul' },
      { id: 'tl-128-4', type: 'OUTCOME_RECORDED', label: 'Outcome recorded: Substantiated', at: days(23), actorId: 'staff-neha' },
      { id: 'tl-128-5', type: 'CLOSED', label: 'Complaint closed', at: days(21), actorId: 'staff-rahul' },
    ],
    messages: [
      {
        id: 'msg-128-1',
        authorId: 'staff-neha',
        authorRole: 'ADMINISTRATOR',
        body: 'The mess committee inspected on two consecutive days and confirmed that portions were below the contracted menu. The vendor has been issued a formal warning, portions have been restored, and from this week a student representative signs the daily menu register.',
        at: days(23),
      },
    ],
    internalNotes: [
      {
        id: 'note-128-1',
        authorId: 'staff-neha',
        body: 'Warning letter HAD/2026/44 issued to the vendor. Second warning within the contract year triggers a penalty clause — flag if another mess complaint comes in from Block B.',
        at: days(23),
      },
    ],
    investigation: {
      startedAt: days(29),
      leadInvestigatorId: 'staff-neha',
      questions: [],
      actionsTaken: [
        { id: 'act-128-1', action: 'Mess committee inspection on two consecutive days', at: days(26), byId: 'staff-neha' },
        { id: 'act-128-2', action: 'Formal warning letter issued to the vendor', at: days(23), byId: 'staff-neha' },
        { id: 'act-128-3', action: 'Student representative added to the daily menu register', at: days(23), byId: 'staff-neha' },
      ],
      findings: 'Portion sizes were below the contracted menu on both inspection days.',
      outcome: 'SUBSTANTIATED',
      outcomeRecordedAt: days(23),
      outcomeRecordedById: 'staff-neha',
    },
  },
]
