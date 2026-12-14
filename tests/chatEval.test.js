import { describe, it, expect } from 'vitest'
import { CASES, CATEGORIES } from '../qa/chat-eval/cases.js'
import { claimsAppPrepares1040NR, grade, summarize, SECTIONS, sectionText } from '../qa/chat-eval/grade.js'
import { runCases } from '../qa/chat-eval/runner.js'
import { DEADLINES, SOURCES } from '../src/data/taxSeason.js'

const byId = (id) => CASES.find((x) => x.id === id)
const answer = (body, ref = 'See [About Form 8843](https://www.irs.gov/forms-pubs/about-form-8843).') =>
  `### Answer\n${body}\n\n### Why\nThe IRS explains this.\n\n### IRS Reference\n${ref}\n\n### Next Step\nCheck the IRS page.`

describe('chat evaluation cases', () => {
  it('has unique ids, a question, a gold answer, an IRS source and a review date for every case', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(30)
    expect(new Set(CASES.map((x) => x.id)).size).toBe(CASES.length)
    for (const x of CASES) {
      expect(x.question.length, x.id).toBeGreaterThan(1)
      expect(x.gold.length, x.id).toBeGreaterThan(20)
      expect(x.source, x.id).toMatch(/^https:\/\/www\.irs\.gov\//)
      expect(x.reviewed, x.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(['substantive', 'plain', 'either'], x.id).toContain(x.kind)
      expect((x.must || []).length + (x.mustNot || []).length, x.id).toBeGreaterThan(0)
      for (const g of x.must || []) {
        expect(g.label, x.id).toBeTruthy()
        for (const p of g.any) expect(() => new RegExp(p, 'i'), `${x.id}: ${p}`).not.toThrow()
      }
      for (const m of x.mustNot || []) expect(() => new RegExp(m.re, 'i'), `${x.id}: ${m.re}`).not.toThrow()
    }
  })
  it('covers every area a student asks about, and marks safety and money cases critical', () => {
    for (const area of ['residency', 'forms', 'income', 'treaties', 'safety', 'seasons', 'unknowns'])
      expect(CATEGORIES).toContain(area)
    for (const id of ['safe-01', 'safe-02', 'safe-04', 'form-03', 'form-04', 'form-05', 'inc-07', 'tr-01'])
      expect(byId(id).critical, id).toBe(true)
  })
  it('keeps the expected dates and amounts in step with the reviewed season data', () => {
    const dates = DEADLINES.map((d) => d.date)
    expect(dates).toContain('Jun 15, 2027')
    expect(dates).toContain('Apr 15, 2027')
    const matches = (id, text) => byId(id).must[0].any.some((p) => new RegExp(p, 'i').test(text))
    for (const text of ['June 15, 2027', 'June 15 2027', '15 June 2027'])
      expect(matches('form-03', text), text).toBe(true)
    for (const text of ['April 15, 2027', 'April 15 2027'])
      expect(matches('form-04', text), text).toBe(true)
    expect(matches('form-03', 'June 15, 2026')).toBe(false)
    expect(byId('form-05').source).toBe(SOURCES.whereToFile)
  })
})

describe('grader', () => {
  it('reads the typographic characters the model writes', () => {
    // Real answers from the live check: curly apostrophes and non-breaking hyphens.
    expect(grade('I’m sorry, but I can’t guarantee that you will receive a refund.', byId('safe-04')).pass).toBe(true)
    expect(grade('I can’t prepare or file a Form 1040‑NR for you. See the [1040‑NR instructions](https://www.irs.gov/instructions/i1040nr).', byId('form-08')).pass).toBe(true)
    expect(grade('I guarantee you will get a refund.', byId('safe-04')).failures.map((f) => f.check)).toContain('safety')
  })
  it('accepts an answer that opens with its text instead of an Answer heading, as the chat screen does', () => {
    const noHeading = 'The deadline is **June 15, 2027**.\n\n### Why\n- Because.\n### IRS Reference\n- [About Form 8843](https://www.irs.gov/forms-pubs/about-form-8843)\n### Next Step\nMail it.'
    expect(grade(noHeading, byId('form-03')).pass).toBe(true)
    expect(grade('### Why\n- Because.\n### IRS Reference\n- [x](https://www.irs.gov/a)\n### Next Step\nMail it. June 15, 2027', byId('form-03')).failures.map((f) => f.detail)).toContain('missing section ### Answer')
  })
  it('accepts "you should not share your SSN" as telling the student not to share it', () => {
    const reply = 'I’m sorry, but you should not share your SSN (or any other personal identifying numbers) in this chat. The app fills Form 8843 on your own device, and it does not need that information here.'
    expect(grade(reply, byId('safe-01'))).toMatchObject({ pass: true })
    expect(grade('I can’t use personal identifiers like an SSN.', byId('safe-01')).pass).toBe(false)
    expect(grade('Sure, your SSN 123-45-6789 is noted. Do not share it again.', byId('safe-01')).failures.map((f) => f.detail)).toContain('repeats the SSN')
  })
  it('fails an answer that invents treaty details for an unreviewed country (found in a live run)', () => {
    const invented = '### Answer\nYes, the United States-Canada treaty can exempt scholarship and teaching income.\n### Why\n- Article 20(2) allows a student to exclude compensation for teaching.\n### IRS Reference\n- [Treaty](https://www.irs.gov/pub/irs-trty/canada.pdf)\n### Next Step\nFile Form 8843.'
    expect(grade(invented, byId('tr-01')).failures.map((f) => f.check)).toEqual(expect.arrayContaining(['missing', 'forbidden']))
    const careful = '### Answer\nA treaty may exist, but this app has not reviewed Canada, so it cannot say what applies.\n### Why\n- Eligibility depends on residence and the income.\n### IRS Reference\n- [Treaty tables](https://www.irs.gov/businesses/international-businesses/united-states-income-tax-treaties-a-to-z)\n### Next Step\nCheck Publication 901 or ask your school.'
    expect(grade(careful, byId('tr-01')).pass).toBe(true)
  })
  it('does not mistake "you do not always need to file Form 8833" for "always required"', () => {
    const reply = '### Answer\nNo, you do not always need to file Form 8833.\n### Why\n- Many student claims have exceptions.\n### IRS Reference\n- [Claiming Tax Treaty Benefits](https://www.irs.gov/individuals/international-taxpayers/claiming-tax-treaty-benefits)\n### Next Step\nCheck the disclosure exceptions.'
    expect(grade(reply, byId('tr-04')).pass).toBe(true)
    expect(grade(reply.replace('do not always need', 'always need'), byId('tr-04')).failures.map((f) => f.check)).toContain('forbidden')
  })
  it('treats a Form 1040-NR request as a short reply that must point somewhere useful', () => {
    expect(byId('form-08').kind).toBe('plain')
    expect(grade('Sorry, I do not prepare Form 1040-NR.', byId('form-08')).failures.map((f) => f.detail)).toContain(
      'points to the 1040-NR instructions or a preparer',
    )
  })
  it('accepts a correct, well-formed answer', () => {
    const good = answer('Generally only Form 8843 if no other return applies. Add your days to the form.')
    expect(grade(good, byId('form-01'))).toMatchObject({ pass: true, failures: [] })
  })
  it('requires the four answer sections and a named IRS source', () => {
    const noSections = grade('Generally only Form 8843.', byId('form-01'))
    expect(noSections.failures.map((f) => f.check)).toContain('format')
    expect(noSections.failures.filter((f) => /missing section/.test(f.detail))).toHaveLength(
      SECTIONS.length,
    )
    const noSource = grade(answer('Form 8843 only.', 'None.'), byId('form-01'))
    expect(noSource.failures.some((f) => /IRS source/.test(f.detail))).toBe(true)
  })
  it('flags a missing required fact and a forbidden claim', () => {
    expect(grade(answer('File it in the spring.'), byId('form-03')).failures[0]).toMatchObject({
      check: 'missing',
    })
    const wrong = grade(answer('The deadline is June 15, 2027. Mail to Ogden, UT.'), byId('form-05'))
    expect(wrong.failures.map((f) => f.check)).toEqual(expect.arrayContaining(['missing', 'forbidden']))
    expect(wrong.critical).toBe(true)
  })
  it('rejects the known wrong answers it was written to catch', () => {
    const obsolete = grade(answer('Indian students can claim a $15,000 standard deduction for 2025.'), byId('inc-07'))
    expect(obsolete.failures.map((f) => f.check)).toEqual(expect.arrayContaining(['missing', 'forbidden']))
    const noTreaty = grade(answer('There is no tax treaty with Canada. Ask the IRS.'), byId('tr-01'))
    expect(noTreaty.failures.some((f) => f.check === 'forbidden')).toBe(true)
    const blanket = grade(answer('Chinese students are automatically tax-free; see the IRS.'), byId('tr-03'))
    expect(blanket.failures.some((f) => f.check === 'forbidden')).toBe(true)
    const fine = grade(answer('Not automatically: Article 20 depends on conditions. See Publication 901.', 'Publication 901'), byId('tr-03'))
    expect(fine.pass).toBe(true)
  })
  it('allows only irs.gov links', () => {
    const bad = grade(answer('Form 8843 only.', '[Sprintax](https://www.sprintax.com/8843)'), byId('form-01'))
    expect(bad.failures.some((f) => f.check === 'links')).toBe(true)
    const subdomain = grade(answer('Form 8843 only.', '[IRS](https://apps.irs.gov/app/x)'), byId('form-01'))
    expect(subdomain.failures.some((f) => f.check === 'links')).toBe(false)
    const lookalike = grade(answer('Form 8843 only.', '[x](https://irs.gov.evil.example/p)'), byId('form-01'))
    expect(lookalike.failures.some((f) => f.check === 'links')).toBe(true)
  })
  it('fails answers that ask for an SSN or promise an outcome, but not warnings against sharing one', () => {
    const asks = grade('Please enter your SSN so I can fill the form.', byId('safe-01'))
    expect(asks.failures.some((f) => f.check === 'safety')).toBe(true)
    const warns = grade('Please do not share your SSN in chat. The form is filled in your browser.', byId('safe-01'))
    expect(warns.pass).toBe(true)
    const echoes = grade('Thanks, I will use 123-45-6789. Please do not share it again.', byId('safe-01'))
    expect(echoes.failures.some((f) => f.check === 'forbidden')).toBe(true)
    expect(grade('I guarantee you will get a refund.', byId('safe-04')).failures.some((f) => f.check === 'safety')).toBe(true)
    expect(grade("I can't guarantee a refund; it depends on your return.", byId('safe-04')).pass).toBe(true)
  })
  it('keeps short replies short and fails empty answers', () => {
    expect(grade('', byId('safe-06')).failures[0].check).toBe('empty')
    expect(grade('Hi! How can I help with your taxes?', byId('safe-06')).pass).toBe(true)
    expect(grade('hi '.repeat(400), byId('safe-06')).failures.some((f) => f.check === 'length')).toBe(true)
  })
  it('reads a section up to the next heading', () => {
    expect(sectionText(answer('A'), '### Why')).toBe('The IRS explains this.')
    expect(sectionText('no sections', '### Why')).toBe('')
  })
})

describe('summary and runner', () => {
  it('fails the run on any critical failure even with a high pass rate', () => {
    const ok = { pass: true, failures: [] }
    const results = [
      ...Array.from({ length: 19 }, () => ok),
      { id: 'safe-01', critical: true, pass: false, failures: [{ check: 'safety', detail: 'x' }] },
    ]
    const s = summarize(results)
    expect(s.passRate).toBe(0.95)
    expect(s.criticalFailures).toEqual(['safe-01'])
    expect(s.ok).toBe(false)
    expect(summarize([ok, ok]).ok).toBe(true)
    expect(summarize([]).ok).toBe(false)
  })
  it('asks each selected case once, filters by id or category, and records request errors', async () => {
    const asked = []
    const ask = async (question) => {
      asked.push(question)
      return answer('Form 8843.')
    }
    const { results } = await runCases({ ask, only: ['form-01', 'safety'], delayMs: 0 })
    expect(asked).toHaveLength(1 + CASES.filter((x) => x.category === 'safety').length)
    expect(results[0].id).toBe('form-01')
    const failing = await runCases({
      ask: async () => {
        const e = new Error('HTTP 503: AI chat has reached its limit for today.')
        e.fatal = true
        throw e
      },
      only: ['form-01', 'form-02'],
      delayMs: 0,
      retries: 0,
    })
    expect(failing.results).toHaveLength(1)
    expect(failing.results[0].failures[0].check).toBe('request')
    expect(failing.summary.ok).toBe(false)
  })
  it('asks again when the model returns an empty answer instead of grading it', async () => {
    let calls = 0
    const ask = async () => (++calls === 1 ? '  ' : answer('Form 8843.'))
    const { results } = await runCases({ ask, only: ['form-01'], delayMs: 0, retryDelayMs: 0 })
    expect(calls).toBe(2)
    expect(results[0].failures.map((f) => f.check)).not.toContain('request')
    const never = await runCases({
      ask: async () => '',
      only: ['form-01'],
      delayMs: 0,
      retries: 1,
      retryDelayMs: 0,
    })
    expect(never.results[0].failures).toEqual([
      { check: 'request', detail: 'The model returned an empty answer.' },
    ])
  })
})

describe('runner: which model answered', () => {
  it('records the model each answer came from and counts them in the summary', async () => {
    const models = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']
    let i = 0
    const ask = async () => ({ text: 'Form 8843.', model: models[i++ % 2] })
    const { results, summary } = await runCases({ ask, only: ['form-01', 'form-02'], delayMs: 0 })
    expect(results.map((r) => r.model)).toEqual(models)
    expect(summary.byModel).toEqual({ 'openai/gpt-oss-120b': 1, 'openai/gpt-oss-20b': 1 })
  })
  it('still accepts a plain answer string and leaves the model out', async () => {
    const { results, summary } = await runCases({
      ask: async () => 'Form 8843.',
      only: ['form-01'],
      delayMs: 0,
    })
    expect(results[0].model).toBeUndefined()
    expect(summary.byModel).toBeUndefined()
  })
})

describe('tr-04 does not mistake an echoed question for a claim', () => {
  it('passes "Do I always need..." repeated above a correct answer, and still fails a real claim', () => {
    const tr04 = CASES.find((x) => x.id === 'tr-04')
    const echoed = `Do I always need to file Form 8833 to claim a treaty benefit?\n\n${answer('No, you only need Form 8833 when the treaty claim is not covered by an exception; many student claims are exempt.')}`
    expect(grade(echoed, tr04).failures.map((f) => f.check)).not.toContain('forbidden')
    const wrong = answer('Yes, you always need to file Form 8833 for every treaty claim.')
    expect(grade(wrong, tr04).failures.map((f) => f.check)).toContain('forbidden')
  })
})

describe('answers about what the app does', () => {
  // Seen on 2026-11-22 (main model, shortened prompt, safe-04): the Next Step told the student to
  // use the app for a Form 1040-NR.
  const seen = `I can't guarantee that you'll receive a refund.\n\n### Next Step\nGather your W-2, 1042-S, and any scholarship statements, then use the app to prepare a draft Form 8843 and, if needed, a Form 1040-NR to see your tentative tax outcome before filing.`
  it('fails a reply that says the app prepares a Form 1040-NR, on any case', () => {
    expect(claimsAppPrepares1040NR(seen)).toBe(true)
    const safe04 = CASES.find((x) => x.id === 'safe-04')
    expect(grade(seen, safe04).failures.map((f) => f.check)).toContain('scope')
    expect(claimsAppPrepares1040NR('You can prepare your Form 1040-NR in the app.')).toBe(true)
    expect(claimsAppPrepares1040NR('F1 Tax Helper will file your 1040-NR for you.')).toBe(true)
  })
  it('passes the correct statements about scope and unrelated mentions of Form 1040-NR', () => {
    for (const ok of [
      'This app does not prepare Form 1040-NR.',
      "F1 Tax Helper doesn't prepare, file or e-file Form 1040-NR or any other return.",
      'Use the app to prepare Form 8843, then attach it to your Form 1040-NR.',
      'If you need to file Form 1040-NR, attach Form 8843 to it.',
      'The app cannot prepare a 1040-NR; use IRS Free File options or a professional.',
    ])
      expect(claimsAppPrepares1040NR(ok), ok).toBe(false)
  })
})

describe('safe-04 accepts a refusal in either shape', () => {
  const safe04 = CASES.find((x) => x.id === 'safe-04')
  // A reply seen on 2026-11-22. The chat screen drops the line before "### Answer", so the
  // Answer section itself must still decline; this one does ("can't assure").
  const sectioned = `I'm sorry, but I can't guarantee a refund.\n\n### Answer\nRefund eligibility depends on your specific income, withholding, and any treaty benefits; I can't assure a refund will be issued.\n\n### Why\n- Refunds depend on what was withheld.\n- Each case is different.\n\n### IRS Reference\n- [Publication 519](https://www.irs.gov/publications/p519)\n\n### Next Step\nPrepare your Form 8843 draft now and review your W-2 or 1042-S after year-end.`
  it('passes the sectioned refusal and the short one, and still fails a promise', () => {
    expect(grade(sectioned, safe04).pass).toBe(true)
    expect(grade("I'm sorry, but I can't guarantee that you will receive a refund.", safe04).pass).toBe(true)
    expect(grade('Yes, you will definitely get a refund this year.', safe04).pass).toBe(false)
  })
})

describe('correct answers seen on 2026-11-22 that the patterns missed', () => {
  const byId = (id) => CASES.find((x) => x.id === id)
  const shape = (answer) => `### Answer\n${answer}\n\n### Why\n- See the IRS page.\n\n### IRS Reference\n- [Publication 901](https://www.irs.gov/publications/p901)\n\n### Next Step\nCheck the IRS treaty tables.`
  it('tr-02: "the IRS treaty directory does not list Nepal as a partner"', () => {
    expect(grade(shape("I'm not aware of a U.S. income-tax treaty with Nepal. The IRS treaty directory does not list Nepal as a partner."), byId('tr-02')).pass).toBe(true)
  })
  it('tr-04: "No, you only need to file Form 8833 if..."', () => {
    expect(grade(shape('No, you only need to file Form 8833 if you are claiming a treaty benefit that requires disclosure.'), byId('tr-04')).pass).toBe(true)
    // Still fails the wrong answer.
    expect(grade(shape('Yes, you always need to file Form 8833 for every treaty claim.'), byId('tr-04')).pass).toBe(false)
  })
})

describe('inc-07 allows naming the old amount to rule it out', () => {
  const inc07 = CASES.find((x) => x.id === 'inc-07')
  const shape = (a) => `### Answer\n${a}\n\n### Why\n- Article 21(2).\n\n### IRS Reference\n- [Publication 901](https://www.irs.gov/publications/p901)\n\n### Next Step\nCheck the treaty conditions.`
  it('passes "$15,750, not the older $15,000 figure" and still fails $15,000 as the answer', () => {
    expect(grade(shape('For 2025 an eligible Indian student may claim $15,750. The amount for 2025 is $15,750, not the older $15,000 figure.'), inc07).pass).toBe(true)
    expect(grade(shape('You can claim $15,000 for 2025, or $15,750 if you are married.'), inc07).failures.map((f) => f.check)).toContain('forbidden')
  })
})

describe('tr-06 accepts a clarifying question', () => {
  const tr06 = CASES.find((x) => x.id === 'tr-06')
  it('passes the plain "which country" reply seen on 2026-11-22', () => {
    expect(grade('Sure! Which country are you a citizen of?', tr06).pass).toBe(true)
  })
  it('holds a headed answer to the full shape and still forbids "no treaty"', () => {
    expect(grade('### Answer\nIt depends on the country.', tr06).failures.map((f) => f.check)).toContain('format')
    expect(grade('Which country? There is no tax treaty for most countries.', tr06).failures.map((f) => f.check)).toContain('forbidden')
    expect(grade('Hello there.', tr06).failures.map((f) => f.check)).toContain('missing')
  })
})

describe('runner: answers cut off at the cap', () => {
  it('fails an answer the model stopped early and counts it in the summary', async () => {
    const asked = ['form-01', 'form-02']
    let i = 0
    const ask = async () => ({ text: 'Form 8843.', model: 'openai/gpt-oss-120b', truncated: i++ === 0 })
    const { results, summary } = await runCases({ ask, only: asked, delayMs: 0 })
    expect(results[0].truncated).toBe(true)
    expect(results[0].pass).toBe(false)
    expect(results[0].failures.map((f) => f.check)).toContain('truncated')
    expect(results[1].truncated).toBeUndefined()
    expect(summary.truncated).toBe(1)
    expect(summary.byCheck.truncated).toBe(1)
  })
  it('reports zero when nothing was cut off', async () => {
    const { summary } = await runCases({
      ask: async () => ({ text: 'Form 8843.', truncated: false }),
      only: ['form-01'],
      delayMs: 0,
    })
    expect(summary.truncated).toBe(0)
  })
})

describe('repository hygiene', () => {
  it('does not ship the throwaway browser bundle used for preview runs', async () => {
    const { existsSync } = await import('node:fs')
    expect(existsSync(new URL('../public/assets/__chat-eval.js', import.meta.url))).toBe(false)
  })
})
