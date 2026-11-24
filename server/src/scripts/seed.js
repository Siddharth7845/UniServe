/**
 * Creates (or refreshes) the officer accounts: one Grievance Officer and one
 * officer for each department. Safe to run more than once.
 *
 *   npm run seed                      create missing accounts
 *   npm run seed -- --reset-passwords also reset every officer's password
 *
 * Officers are the only accounts created by default. Students and teachers
 * register themselves. Set SEED_DEMO=true to also add a few demo accounts.
 */
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'

import { config } from '../config.js'
import { User } from '../models/User.js'

const OFFICERS = [
  {
    id: 'staff-rahul', username: 'GNDECadmin', name: 'Dr. Rahul Mehta', email: 'rahul.mehta@gndec.ac.in',
    role: 'ADMINISTRATOR', title: 'Head of the Grievance Cell', phone: '+91 98xxx 30188', initials: 'RM',
  },
  { id: 'off-cse', username: 'cse.officer', name: 'Prof. Gurpreet Singh', email: 'gurpreet.singh@gndec.ac.in', title: 'Administrative Officer, CSE', initials: 'GS', officerBlock: 'CSE' },
  { id: 'off-applied-science', username: 'appliedscience.officer', name: 'Dr. Anita Sharma', email: 'anita.sharma@gndec.ac.in', title: 'Administrative Officer, Applied Science', initials: 'AS', officerBlock: 'APPLIED_SCIENCE' },
  { id: 'off-eeece', username: 'eeece.officer', name: 'Prof. Manish Verma', email: 'manish.verma@gndec.ac.in', title: 'Administrative Officer, EE / ECE', initials: 'MV', officerBlock: 'EE_ECE' },
  { id: 'off-me', username: 'me.officer', name: 'Prof. Jaswinder Singh', email: 'jaswinder.singh@gndec.ac.in', title: 'Administrative Officer, Mechanical Engineering', initials: 'JS', officerBlock: 'ME' },
  { id: 'off-ce', username: 'ce.officer', name: 'Dr. Sukhdeep Kaur', email: 'sukhdeep.kaur@gndec.ac.in', title: 'Administrative Officer, Civil Engineering', initials: 'SK', officerBlock: 'CE' },
  { id: 'off-workshop', username: 'workshop.officer', name: 'Er. Balwinder Singh', email: 'balwinder.singh@gndec.ac.in', title: 'Administrative Officer, Workshop', initials: 'BS', officerBlock: 'WORKSHOP' },
  { id: 'off-hostel', username: 'hostel.officer', name: 'Mrs. Simarjeet Kaur', email: 'simarjeet.kaur@gndec.ac.in', title: 'Administrative Officer, Hostel', initials: 'SJ', officerBlock: 'HOSTEL' },
].map((officer) => ({ role: 'DEPARTMENT_OFFICER', ...officer }))

const DEMO = [
  { id: 'stu-aarav', name: 'Aarav Sharma', email: '2315179@gndec.ac.in', role: 'STUDENT', studentId: '2315179', course: 'B.Tech Computer Science & Engineering', programme: 'B.Tech Computer Science & Engineering', section: 'A', batch: '2023', phone: '+91 98765 41207', initials: 'AS' },
  { id: 'tch-harpreet', name: 'Dr. Harpreet Kaur', email: 'harpreet.kaur@gndec.ac.in', role: 'TEACHER', employeeId: 'T1001', designation: 'Associate Professor', department: 'Computer Science & Engineering', title: 'Associate Professor', phone: '+91 98765 55120', initials: 'HK' },
]

const resetPasswords = process.argv.includes('--reset-passwords')

const isOfficer = (account) => account.role === 'ADMINISTRATOR' || account.role === 'DEPARTMENT_OFFICER'

async function upsert(account, password) {
  const existing = await User.findOne({ id: account.id }).select('+passwordHash')
  if (!existing) {
    await User.create({ ...account, passwordHash: await bcrypt.hash(password, 10), mustChangePassword: isOfficer(account) })
    return 'created'
  }
  Object.assign(existing, account)
  if (resetPasswords) {
    existing.passwordHash = await bcrypt.hash(password, 10)
    /* A shared starting password must be replaced at the next sign-in. */
    existing.mustChangePassword = isOfficer(account)
  }
  await existing.save()
  return resetPasswords ? 'updated, password reset' : 'updated'
}

async function main() {
  const password = config.seedOfficerPassword
  if (!password || password.length < 8) {
    throw new Error('Set SEED_OFFICER_PASSWORD (at least 8 characters) before seeding.')
  }
  if (config.isProduction && password === 'ChangeMe-123') {
    throw new Error('Refusing to seed production with the example password. Choose your own SEED_OFFICER_PASSWORD.')
  }

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 })
  await mongoose.connection.syncIndexes()

  for (const officer of OFFICERS) {
    console.log(`${officer.username.padEnd(24)} ${await upsert(officer, password)}`)
  }
  if (config.seedDemo) {
    for (const account of DEMO) {
      console.log(`${(account.studentId ?? account.employeeId).padEnd(24)} ${await upsert(account, 'Demo@1234')}`)
    }
    console.log('Demo accounts use the password Demo@1234.')
  }

  console.log('\nDone. Officers sign in on the Admin page with the usernames above.')
  console.log('Each officer is asked to choose their own password at their first sign-in.')
  await mongoose.disconnect()
}

main().catch(async (error) => {
  console.error(error.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
