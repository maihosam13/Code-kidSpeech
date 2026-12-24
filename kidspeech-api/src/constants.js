export const LANGS = ['ar', 'en']
export const DIFFICULTIES = ['easy', 'medium', 'hard']

// Placeholder numbers: the real criteria are decided with the speech therapist.
// A step is completed when the child made at least `minAttempts` COMPLETED attempts AND the
// average of the last `window` attempts is >= `avgScore`.
export const DEFAULT_CRITERIA = { minAttempts: 3, window: 3, avgScore: 90 }

export const LIMITS = {
  childAgeMin: 3,
  childAgeMax: 10,
  attemptMaxBytes: 5 * 1024 * 1024,
  attemptMinSec: 0.3,
  attemptMaxSec: 15,
  referenceMaxBytes: 5 * 1024 * 1024,
  referenceMinSec: 0.2,
  referenceMaxSec: 15,
}

export const ATTEMPT_STATUS = ['pending', 'processing', 'completed', 'failed']
export const LINK_STATUS = ['pending', 'accepted', 'rejected', 'cancelled', 'ended']
