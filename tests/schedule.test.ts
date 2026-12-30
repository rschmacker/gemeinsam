import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addMonths, daysBetween, dueLabel, nextSaturday } from '../src/dates.ts'
import { nextDue, repeatLabel, type Repeat } from '../src/schedule.ts'

const rule = (over: Partial<Repeat>): Repeat => ({
  every: 2,
  unit: 'week',
  mode: 'after_done',
  start: '2026-12-01',
  ...over,
})

test('after_done counts from the day it was done, late or early', () => {
  assert.equal(nextDue(rule({}), '2026-12-15', '2026-12-18'), '2027-01-01')
  assert.equal(nextDue(rule({}), '2026-12-15', '2026-12-13'), '2026-12-27')
})

test('fixed keeps its rhythm when done late', () => {
  assert.equal(nextDue(rule({ mode: 'fixed' }), '2026-12-15', '2026-12-18'), '2026-12-29')
})

test('fixed: missed rounds do not pile up', () => {
  assert.equal(nextDue(rule({ mode: 'fixed' }), '2026-12-15', '2027-01-20'), '2027-01-26')
})

test('fixed: done on the day of a later round clears that round too', () => {
  assert.equal(nextDue(rule({ mode: 'fixed' }), '2026-12-15', '2026-12-29'), '2027-01-12')
})

test('fixed: done early moves on to the round after it', () => {
  assert.equal(nextDue(rule({ mode: 'fixed' }), '2026-12-29', '2026-12-28'), '2027-01-12')
})

test('fixed monthly on the 31st returns to the 31st', () => {
  const monthly = rule({ mode: 'fixed', unit: 'month', every: 1, start: '2027-01-31' })
  assert.equal(nextDue(monthly, '2027-01-31', '2027-01-31'), '2027-02-28')
  assert.equal(nextDue(monthly, '2027-02-28', '2027-02-28'), '2027-03-31')
})

test('yearly from 29 February', () => {
  const yearly = rule({ mode: 'fixed', unit: 'year', every: 1, start: '2028-02-29' })
  assert.equal(nextDue(yearly, '2028-02-29', '2028-02-29'), '2029-02-28')
})

test('dates across the clock change and the end of the year', () => {
  assert.equal(daysBetween('2027-03-27', '2027-03-29'), 2)
  assert.equal(daysBetween('2027-10-30', '2027-11-01'), 2)
  assert.equal(addMonths('2026-11-30', 3), '2027-02-28')
  assert.equal(nextSaturday('2026-12-30'), '2027-01-02')
  assert.equal(nextSaturday('2027-01-02'), '2027-01-02')
})

test('labels', () => {
  assert.equal(repeatLabel(rule({})), 'alle 2 Wochen')
  assert.equal(repeatLabel(rule({ every: 1, unit: 'month' })), 'monatlich')
  assert.equal(dueLabel('2026-12-30', '2026-12-30'), 'heute')
  assert.equal(dueLabel('2026-12-29', '2026-12-30'), 'seit gestern')
  assert.equal(dueLabel('2026-12-27', '2026-12-30'), 'seit 3 Tagen')
})
