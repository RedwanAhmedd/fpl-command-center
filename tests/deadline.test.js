import test from "node:test";
import assert from "node:assert/strict";
import { parseDeadline, fetchDeadline } from "../src/deadline-snapshot.js";
test("chooses earliest future deadline regardless of is_next flag",()=>{
  const data={events:[{id:10,deadline_time:"2026-11-06T18:30:00Z",is_next:false},{id:11,deadline_time:"2026-11-13T18:30:00Z",is_next:true}]};
  const r=parseDeadline(data,new Date("2026-11-03T12:00:00Z"));
  assert.equal(r.gameweek,10);
  assert.equal(r.deadline_utc,"2026-11-06T18:30:00.000Z");
  assert.match(r.deadline_asia_dhaka,/11\/07\/2026|2026-11-07|11\/7\/2026/);
});
test("rejects missing and expired deadlines",()=>{
  assert.throws(()=>parseDeadline({},new Date()),/missing events/);
  assert.throws(()=>parseDeadline({events:[{id:1,deadline_time:"2020-01-01T00:00:00Z"}]},new Date()),/No valid future/);
});

test("recovers from transient 403 with increasing backoff", async()=>{
  let calls=0; const waits=[];
  const result=await fetchDeadline(async()=> ++calls < 3 ? {ok:false,status:403} : {ok:true,json:async()=>({events:[{id:13,deadline_time:"2026-12-01T18:30:00Z"}]})},new Date("2026-11-29T00:00:00Z"),async ms=>waits.push(ms));
  assert.equal(result.gameweek,13); assert.deepEqual(waits,[5000,15000]);
});
test("persistent 403 never certifies a deadline",async()=>{
  const waits=[];
  await assert.rejects(fetchDeadline(async()=>({ok:false,status:403}),new Date(),async ms=>waits.push(ms)),/after 5 attempts.*403/);
  assert.deepEqual(waits,[5000,15000,30000,60000]);
});
