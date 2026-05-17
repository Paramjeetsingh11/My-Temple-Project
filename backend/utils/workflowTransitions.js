/**
 * Centralized Approval Workflow Transition Logic
 */

const STATUS = {
  PENDING: 'PENDING',
  UNDER_REVIEW: 'UNDER_REVIEW',
  TRUSTEE_APPROVED: 'TRUSTEE_APPROVED',
  SUPER_ADMIN_APPROVED: 'SUPER_ADMIN_APPROVED',
  REJECTED: 'REJECTED',
  PUBLISHED: 'PUBLISHED'
};

const ALLOWED_TRANSITIONS = {
  [STATUS.PENDING]: [STATUS.UNDER_REVIEW, STATUS.TRUSTEE_APPROVED, STATUS.PUBLISHED, STATUS.REJECTED],
  [STATUS.UNDER_REVIEW]: [STATUS.TRUSTEE_APPROVED, STATUS.PUBLISHED, STATUS.REJECTED],
  [STATUS.TRUSTEE_APPROVED]: [STATUS.PUBLISHED, STATUS.REJECTED],
  [STATUS.SUPER_ADMIN_APPROVED]: [STATUS.PUBLISHED, STATUS.REJECTED],
  [STATUS.REJECTED]: [], // Terminal state (must be resubmitted as new request)
  [STATUS.PUBLISHED]: []  // Terminal state
};

/**
 * Validates if a transition from currentStatus to nextStatus is allowed.
 * @param {string} currentStatus 
 * @param {string} nextStatus 
 * @returns {boolean}
 */
const isValidTransition = (currentStatus, nextStatus) => {
  if (!ALLOWED_TRANSITIONS[currentStatus]) return false;
  return ALLOWED_TRANSITIONS[currentStatus].includes(nextStatus);
};

module.exports = {
  STATUS,
  ALLOWED_TRANSITIONS,
  isValidTransition
};
