import { Child } from '../models/Child.js'
import { TherapistAssignment } from '../models/TherapistAssignment.js'
import { HttpError } from '../utils/http.js'

export const idOf = (ref) => String(ref?._id ?? ref)

// The accepted therapist of a child (or null)
export function acceptedLink(childId) {
  return TherapistAssignment.findOne({ child: childId, status: 'accepted' }).populate('therapist', 'name profile')
}

// Who can reach a child:
//  - the mother who owns the child
//  - the therapist whose link request for this child was ACCEPTED
// Everyone else gets 403.
export async function getAccessibleChild(user, childId) {
  const child = await Child.findById(childId).populate('parent', 'name email')
  if (!child) throw new HttpError(404, 'Child not found', 'child_not_found')

  if (user.role === 'parent') {
    if (idOf(child.parent) !== String(user._id)) throw new HttpError(403, 'This is not your child', 'forbidden')
  } else {
    const linked = await TherapistAssignment.exists({ child: child._id, therapist: user._id, status: 'accepted' })
    if (!linked) throw new HttpError(403, 'This child is not linked to you', 'forbidden')
  }
  return child
}

// Children of the therapist (accepted links only)
export async function linkedChildIds(therapistId) {
  const links = await TherapistAssignment.find({ therapist: therapistId, status: 'accepted' }).select('child').lean()
  return links.map((l) => l.child)
}

export function childDto(child, extra = {}) {
  const p = child.parent
  return {
    id: String(child._id),
    name: child.name,
    age: child.age,
    language: child.language,
    observedDifficulties: child.observedDifficulties || '',
    parent: p && p._id ? { id: String(p._id), name: p.name, email: p.email } : { id: String(p) },
    ...extra,
  }
}
