import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from './src/index.js';
test('Korea date, overdue and routine completion',()=>{
 const out=summarize({todos:[{id:'1',date:'2026-12-09',done:true},{id:'2',date:'2026-12-08',done:false},{id:'3',date:'2026-12-08',done:true},{id:'4',date:'2026-12-10'}],routines:[{id:'r',days:[3],log:{'2026-12-09':true}}],diary:{private:true}},new Date('2026-12-08T16:00:00Z'));
 assert.equal(out.date,'2026-12-09');assert.deepEqual(out.today.map(t=>t.id),['1']);assert.deepEqual(out.overdue.map(t=>t.id),['2']);assert.equal(out.routines[0].done,true);assert.equal('diary' in out,false);
});
