// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import {
  rememberReturnPath,
  returnPathFromState,
  safeReturnPath,
  takeReturnPath,
} from '../src/utils/returnPath.js'
import { STATUS_QUESTIONS, STATUS_QUESTION_COUNT } from '../src/data/statusQuestions.js'
import { TAX_YEAR } from '../src/data/taxSeason.js'

afterEach(() => sessionStorage.clear())

describe('where sign-in sends a student', () => {
  it('returns to the signed-in screen they asked for, with its query and hash', () => {
    for (const path of ['/chat', '/taxes', '/form-8843', '/account', '/chat?q=deadline', '/tax-guide#scholarships'])
      expect(safeReturnPath(path), path).toBe(path)
    expect(returnPathFromState({ from: '/chat' })).toBe('/chat')
  })
  it('falls back to Home for anything that is not a same-site path', () => {
    for (const bad of [
      undefined,
      null,
      '',
      'chat',
      '//evil.example',
      '/\\evil.example',
      'https://evil.example/chat',
      'javascript:alert(1)',
      '/chat\nSet-Cookie: x',
      '/chat<script>',
      `/${'a'.repeat(400)}`,
      { from: '/chat' },
    ])
      expect(safeReturnPath(bad), String(bad)).toBe('/home')
    expect(returnPathFromState(null)).toBe('/home')
    expect(returnPathFromState({})).toBe('/home')
  })
  it('never sends them back to a sign-in screen, which would loop', () => {
    for (const path of ['/login', '/login?x=1', '/auth/callback', '/auth/callback#access_token=x'])
      expect(safeReturnPath(path), path).toBe('/home')
    expect(safeReturnPath('/login-help')).toBe('/login-help')
  })
  it('keeps the path across the Google redirect once, then forgets it', () => {
    rememberReturnPath('/chat')
    expect(takeReturnPath()).toBe('/chat')
    expect(takeReturnPath()).toBe('/home')
    rememberReturnPath('//evil.example')
    expect(takeReturnPath()).toBe('/home')
  })
})

describe('the status check questions', () => {
  it('are counted for the landing page and name the reviewed tax year, not a fixed one', () => {
    expect(STATUS_QUESTION_COUNT).toBe(STATUS_QUESTIONS.length)
    expect(STATUS_QUESTION_COUNT).toBe(6)
    const withYear = STATUS_QUESTIONS.filter((q) => /\b20\d\d\b/.test(q.question))
    expect(withYear.length).toBeGreaterThan(0)
    for (const q of withYear) expect(q.question).toContain(String(TAX_YEAR))
  })
})
