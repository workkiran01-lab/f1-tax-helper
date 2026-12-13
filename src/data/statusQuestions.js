// The quick status check's questions (src/pages/StatusCheckerPage.jsx). The landing page
// states how many there are, so it reads the count from here rather than a fixed number.
// The year in each question is the reviewed tax year from taxSeason.js.
import { TAX_YEAR } from './taxSeason.js'

export const STATUS_QUESTIONS = [
  {
    id: 'days',
    question: `How many days were you physically present in the United States in ${TAX_YEAR}?`,
    options: [
      { value: 'zero', label: 'No days in the US this year' },
      { value: 'lt31', label: 'Less than 31 days' },
      { value: '31-182', label: '31–182 days' },
      { value: 'gte183', label: '183 or more days' },
    ],
  },
  {
    id: 'visa',
    question: 'What is your current US visa type?',
    options: [
      { value: 'f1', label: 'F-1 Student' },
      { value: 'j1-student', label: 'J-1 Student' },
      { value: 'j1-other', label: 'J-1 Teacher, Researcher or Trainee' },
      { value: 'opt', label: 'OPT (Optional Practical Training)' },
      { value: 'other', label: 'Other' },
    ],
  },
  {
    id: 'years',
    question:
      `Including ${TAX_YEAR}, in how many calendar years were you exempt as a student, teacher or trainee? Count any part of a year, including earlier visits.`,
    options: [
      { value: '1-2', label: 'This is my 1st or 2nd year' },
      { value: '3-4', label: '3rd or 4th year' },
      { value: '5', label: 'This is my 5th calendar year' },
      { value: '6plus', label: '6 or more calendar years' },
      { value: 'unknown', label: 'I am not sure' },
    ],
  },
  {
    id: 'compliance',
    question:
      `Did you maintain eligible student status throughout your US stay in ${TAX_YEAR}, including any authorized OPT?`,
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'unsure', label: 'No / I am not sure' },
    ],
  },
  {
    id: 'income',
    question: `Did you have any US-source income in ${TAX_YEAR}? (wages, stipend, scholarship, etc.)`,
    options: [
      { value: 'none', label: 'No income at all' },
      { value: 'w2', label: 'Yes, from a US employer (W-2)' },
      { value: 'scholarship', label: 'Yes, scholarship/fellowship only' },
      { value: 'both', label: 'Yes, both W-2 and scholarship' },
    ],
  },
  {
    id: 'status_change',
    question:
      `Did you hold a green card, have a permanent-residence application pending, or change immigration status during ${TAX_YEAR}?`,
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes', label: 'Yes' },
    ],
  },
]

export const STATUS_QUESTION_COUNT = STATUS_QUESTIONS.length
