import {describe,it,expect} from 'vitest'
import {monthBounds,saoPauloMonth,financialPeriod,allFinancialRows} from '../financialPeriod'
describe('historical financial periods',()=>{
 it('uses a closed month and excludes the next month',()=>expect(monthBounds('2026-11')).toEqual({start:'2026-11-01',end:'2026-12-01'}))
 it('handles December and leap February',()=>{expect(monthBounds('2026-12').end).toBe('2027-01-01');expect(monthBounds('2028-02').end).toBe('2028-03-01')})
 it('rejects invalid months',()=>{for(const value of ['','2026-00','2026-13','oops'])expect(()=>monthBounds(value)).toThrow()})
 it('aligns cash dates and timestamp reports with São Paulo midnight',()=>{expect(saoPauloMonth(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11');expect(financialPeriod('month','2026-11').startInstant).toBe('2026-11-01T00:00:00-03:00');expect(financialPeriod('today','2026-11',new Date('2026-12-01T01:00:00Z')).start).toBe('2026-11-30')})
 it('loads more than 1000 records once each',async()=>{const rows=Array.from({length:1203},(_,id)=>({id}));const loaded=await allFinancialRows((from,to)=>Promise.resolve({data:rows.slice(from,to+1),error:null}));expect(loaded).toHaveLength(1203);expect(new Set(loaded.map(x=>x.id)).size).toBe(1203)})
 it('rejects partial totals after a page error',async()=>{await expect(allFinancialRows((from)=>Promise.resolve(from?{data:null,error:Error('network')}:{data:Array.from({length:500},()=>1),error:null}))).rejects.toThrow('network')})
})
