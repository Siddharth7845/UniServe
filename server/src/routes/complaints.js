import { Router } from 'express'

import { asyncHandler } from '../lib/http.js'
import { authenticate } from '../middleware/auth.js'
import * as service from '../services/complaintService.js'

export const complaintsRouter = Router()
complaintsRouter.use(authenticate)

const run = (handler, status = 200) =>
  asyncHandler(async (req, res) => {
    res.status(status).json(await handler(req))
  })

complaintsRouter.get('/', run((req) => service.listComplaints(req.user, req.query)))
complaintsRouter.post('/', run((req) => service.createComplaint(req.user, req.body ?? {}), 201))
/* Must come before '/:ref', or "similar" would be read as a reference. */
complaintsRouter.get('/similar', run((req) => service.similarComplaints(req.user, req.query)))
complaintsRouter.get('/:ref', run((req) => service.getComplaint(req.user, req.params.ref)))

const action = (name, fn) =>
  complaintsRouter.post(`/:ref/${name}`, run((req) => fn(req.user, req.params.ref, req.body ?? {})))

action('messages', service.addMessage)
action('notes', service.addInternalNote)
action('assign', service.assignComplaint)
action('status', service.changeStatus)
action('priority', service.changePriority)
action('outcome', service.recordOutcome)
action('close', service.closeComplaint)
action('confirm', service.confirmResolution)
action('review', service.requestReview)
action('answer', service.answerQuestion)
action('actions', service.addInvestigationAction)
action('questions', service.askQuestion)
action('transfer', service.transferToGrievanceOfficer)
action('support', service.supportComplaint)
