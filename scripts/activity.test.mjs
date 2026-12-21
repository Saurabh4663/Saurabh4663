import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize,render} from './activity.mjs'
const calendar = (...counts)=>Array.from({length:365},(_,i)=>({
  date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),
  contributionCount:counts[i+counts.length-365]??0
}))
test('an unfinished day preserves yesterday’s streak',()=>{
  assert.deepEqual(summarize(calendar(2,1,3,0,4,1,0)),{current:2,best:3,total:11,active:5})
})
test('a gap resets the current run, and multiple contributions count as one day',()=>{
  assert.equal(summarize(calendar(1,0,0)).current,0)
  assert.equal(summarize(calendar(1,0,7)).current,1)
  assert.equal(summarize(calendar(1,1,1)).best,3)
})
test('blank month is drawable and incomplete data is rejected',()=>{
  assert.doesNotMatch(render(calendar(),14),/NaN|undefined|Infinity/)
  assert.throws(()=>summarize([]))
  assert.throws(()=>summarize(calendar(-1)))
})
