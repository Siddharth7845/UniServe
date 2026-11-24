import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  canAccessDepartment,
  canActOnComplaint,
  canSeeIdentity,
  canTransferComplaint,
} from '../src/lib/permissions.js'
import { referencedUserIds, toView } from '../src/lib/view.js'

const author = { id: 'usr-aarav', name: 'Aarav Sharma', email: 'a@x.in', role: 'STUDENT', studentId: '2315179' }
const grievance = { id: 'staff-rahul', role: 'ADMINISTRATOR' }
const cseOfficer = { id: 'off-cse', role: 'DEPARTMENT_OFFICER', officerBlock: 'CSE' }
const meOfficer = { id: 'off-me', role: 'DEPARTMENT_OFFICER', officerBlock: 'ME' }

function complaint(overrides = {}) {
  return {
    _id: 'mongo-id',
    __v: 0,
    id: 'cmp-1',
    reference: 'CMP-2026-00001',
    title: 'Broken projector',
    description: 'The projector in the lab has not worked for a week.',
    category: 'INFRASTRUCTURE',
    block: 'CSE',
    status: 'SUBMITTED',
    priority: 'MEDIUM',
    privacy: 'NORMAL',
    studentId: author.id,
    submittedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    attachments: [],
    timeline: [
      { id: 't1', type: 'SUBMITTED', label: 'Submitted', at: '2026-01-01T00:00:00.000Z', actorId: author.id },
      { id: 't2', type: 'NOTE_ADDED', label: 'Internal note', at: '2026-01-01T01:00:00.000Z', internal: true },
    ],
    messages: [
      { id: 'm1', authorId: author.id, authorRole: 'STUDENT', body: 'Please help', at: '2026-01-01T00:30:00.000Z' },
    ],
    internalNotes: [
      { id: 'n1', authorId: 'staff-rahul', body: 'normal note', at: 'x' },
      { id: 'n2', authorId: 'staff-rahul', body: 'restricted note', at: 'x', restricted: true },
    ],
    ...overrides,
  }
}

describe('identity', () => {
  it('shows a normal complainant to staff', () => {
    const view = toView(complaint(), cseOfficer, author)
    assert.equal(view.complainant.displayName, 'Aarav Sharma')
    assert.equal(view.complainant.identity.studentId, '2315179')
  })

  it('never reveals an anonymous complainant, to any role', () => {
    const anonymous = complaint({ privacy: 'ANONYMOUS' })
    for (const viewer of [grievance, cseOfficer, meOfficer]) {
      const view = toView(anonymous, viewer, author)
      assert.equal(view.complainant.identity, undefined)
      assert.equal(view.complainant.displayName, 'Anonymous complainant')
      assert.equal(view.studentId, '')
      const raw = JSON.stringify(view)
      assert.ok(!raw.includes(author.id), `leaked author id to ${viewer.role}`)
      assert.ok(!raw.includes('Aarav'), `leaked author name to ${viewer.role}`)
      assert.ok(!raw.includes('2315179'), `leaked URN to ${viewer.role}`)
    }
  })

  it('still tells the anonymous author it is theirs', () => {
    const view = toView(complaint({ privacy: 'ANONYMOUS' }), author, author)
    assert.equal(view.complainant.displayName, 'You')
    assert.equal(view.studentId, author.id)
    assert.equal(view.messages[0].authorLabel, 'You (anonymous)')
  })

  it('keeps a confidential identity from department officers', () => {
    const confidential = complaint({ privacy: 'CONFIDENTIAL' })
    assert.equal(toView(confidential, cseOfficer, author).complainant.identity, undefined)
    assert.equal(toView(confidential, grievance, author).complainant.identity.name, 'Aarav Sharma')
    assert.equal(canSeeIdentity('DEPARTMENT_OFFICER', 'CONFIDENTIAL'), false)
  })
})

describe('notes and timeline', () => {
  it('gives a complainant no internal notes and no internal timeline entries', () => {
    const view = toView(complaint(), author, author)
    assert.deepEqual(view.internalNotes, [])
    assert.ok(view.timeline.every((event) => !event.internal))
  })

  it('hides restricted notes from department officers only', () => {
    assert.equal(toView(complaint(), cseOfficer, author).internalNotes.length, 1)
    assert.equal(toView(complaint(), grievance, author).internalNotes.length, 2)
  })

  it('does not expose database internals', () => {
    const view = toView(complaint(), grievance, author)
    assert.equal(view._id, undefined)
    assert.equal(view.__v, undefined)
  })

  it('signs attachments only in the view, so a stored record carries no url', () => {
    const stored = complaint({
      attachments: [{ id: 'a1', filename: 'x.png', publicId: 'p1', resourceType: 'image' }],
    })
    const view = toView(stored, grievance, author, (a) => ({ ...a, url: `https://signed/${a.publicId}` }))
    assert.equal(view.attachments[0].url, 'https://signed/p1')
    assert.equal(stored.attachments[0].url, undefined)
  })
})

describe('departments', () => {
  it('limits a department officer to their own block', () => {
    assert.equal(canAccessDepartment(cseOfficer, 'CSE'), true)
    assert.equal(canAccessDepartment(cseOfficer, 'ME'), false)
    assert.equal(canAccessDepartment(cseOfficer, undefined), false)
    assert.equal(canAccessDepartment(grievance, 'ME'), true)
  })

  it('stops a department officer acting once they have transferred', () => {
    assert.equal(canActOnComplaint(cseOfficer, { block: 'CSE' }), true)
    assert.equal(canTransferComplaint(cseOfficer, { block: 'CSE' }), true)
    assert.equal(canActOnComplaint(cseOfficer, { block: 'CSE', transfer: {} }), false)
    assert.equal(canTransferComplaint(grievance, { block: 'CSE' }), false)
  })
})

describe('referenced users', () => {
  it('lists every person a view mentions once', () => {
    const view = toView(complaint({ assignedToId: 'off-cse' }), grievance, author)
    const ids = referencedUserIds(view)
    assert.ok(ids.includes('off-cse'))
    assert.ok(ids.includes(author.id))
    assert.equal(new Set(ids).size, ids.length)
  })
})
