// SSNs and ITINs must never reach the chat (CLAUDE.md). The prompt asks the model to tell a
// student not to share one, but the model does not always do it, and by then the number has
// already been sent. So the chat screen refuses to send a message that contains one, and the
// server removes any that still arrive (an older browser, a stored conversation, a direct call)
// before the message goes to the model. Both use this file.
//
// Matches the SSN/ITIN shapes 123-45-6789, 123 45 6789 and 123456789. Money ($123456789,
// 123,456,789), longer digit runs (phone numbers, account numbers) and dates do not match.
const SSN_LIKE = /(?<!\d|\$|\d[.,])\d{3}([- ]?)\d{2}\1\d{4}(?!\d|[.,]\d)/g

export const REMOVED_NUMBER = '[number removed]'

export function containsSsnLike(text) {
  SSN_LIKE.lastIndex = 0
  return typeof text === 'string' && SSN_LIKE.test(text)
}

export function removeSsnLike(text) {
  return typeof text === 'string' ? text.replace(SSN_LIKE, REMOVED_NUMBER) : text
}
