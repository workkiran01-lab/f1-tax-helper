import { describe, expect, it } from 'vitest'
import { containsSsnLike, removeSsnLike } from '../lib/sensitiveNumbers.js'

describe('SSN and ITIN detection', () => {
  it('finds the shapes students type', () => {
    for (const text of [
      'My SSN is 123-45-6789',
      'ssn 123 45 6789 thanks',
      '123456789',
      'ITIN: 912-70-1234.',
      'is it ok? 987-65-4321?',
      'SSN 123-45-6789, thanks',
    ])
      expect(containsSsnLike(text), text).toBe(true)
  })
  it('leaves ordinary tax questions alone', () => {
    for (const text of [
      'I earned $12,345 in 2026',
      'Is $123456789 taxable?',
      'Box 2 shows 1234.56',
      'My phone is 562-555-01234',
      'Call 562-555-0123',
      'My account 1234567890123',
      'Deadline 2027-06-15',
      'Form 1040-NR and Form 8843',
      'I was here 183 days in 2026 and 120 days in 2025',
      '12345678',
      '123,456,789',
      '1.123456789',
    ])
      expect(containsSsnLike(text), text).toBe(false)
  })
  it('replaces every match and keeps the rest of the message', () => {
    expect(removeSsnLike('A 123-45-6789 and B 987654321.')).toBe('A [number removed] and B [number removed].')
    expect(removeSsnLike('nothing here')).toBe('nothing here')
    // The g flag must not leave state behind between calls.
    expect(containsSsnLike('123-45-6789')).toBe(true)
    expect(containsSsnLike('123-45-6789')).toBe(true)
  })
})
