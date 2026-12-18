const test=require('node:test'),assert=require('node:assert/strict');
const {range,validDate}=require('../utils/reportRange');
test('historical report includes the entire chosen year',()=>assert.deepEqual(range({period:'year',year:'2024'}),{period:'year',start:'2024-01-01',end:'2024-12-31'}));
test('custom report supports inclusive date ranges and leap days',()=>{assert.deepEqual(range({period:'custom',from:'2024-02-29',to:'2024-03-05'}),{period:'custom',start:'2024-02-29',end:'2024-03-05'});assert.equal(validDate('2025-02-29'),false)});
test('report rejects reverse dates and SQL-like input',()=>{for(const q of [{period:'custom',from:'2025-04-01',to:'2025-03-01'},{period:'year',year:'2026 OR 1=1'},{period:'weekly; DROP TABLE orders'},{period:'custom',from:'2026-02-30',to:'2026-03-01'}])assert.throws(()=>range(q));});
test('calendar preset SQL comes from fixed allowlist',()=>{for(const period of ['daily','weekly','monthly','yearly'])assert.equal(typeof range({period}).sql,'string');assert.equal(range({}).period,'daily')});
