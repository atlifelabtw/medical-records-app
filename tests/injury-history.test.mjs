import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../v2-app.js',import.meta.url),'utf8');
const start=source.indexOf('function historyBodyKey('),end=source.indexOf('function openPatient(',start);
assert.ok(start>0&&end>start);
const grouping=source.split('\n').find(x=>x.startsWith('const recordsByVisitDate='));
const context=vm.createContext({esc:x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')});
vm.runInContext(grouping+'\n'+source.slice(start,end)+'\nthis.h={historyBodyKey,historyBodyEntries,patientHistoryOptions,historyIsDate,historyCustomRange,filterPatientHistory,patientHistoryControls,patientHistoryEntryView};',context);
const h=context.h;
const plain=x=>JSON.parse(JSON.stringify(x));
const dateAgo=days=>{const d=new Date();d.setDate(d.getDate()-days);return d.toLocaleDateString('sv-SE')};
const b=(side,label,notes,id='knee')=>({body_part_option_id:id,side,display_name:label,notes,record_body_part_treatments:[{display_name:'虛構處理'}]});
const right=b('right','右膝','右側 <script>');
const left=b('left','左膝','左側備註');
const before=[{id:'a',visit_date:dateAgo(0),record_body_parts:[right,left]},{id:'b',visit_date:dateAgo(29),record_body_parts:[b('right','右膝新舊名稱','較早')]},{id:'c',visit_date:dateAgo(30),record_body_parts:[right]},{id:'d',visit_date:dateAgo(89),record_body_parts:[right]},{id:'e',visit_date:dateAgo(90),record_body_parts:[right]},{id:'legacy',visit_date:dateAgo(1),body_part:'右膝',treatment:'整筆處理'},{id:'mixed',visit_date:dateAgo(1),record_body_parts:[left,b('right','右踝','另一處','ankle')]}];
const original=JSON.stringify(before);
test('same stable ID and same side match; left and legacy stay separate',()=>{
 assert.deepEqual(plain(h.filterPatientHistory(before,h.historyBodyKey(right)).map(x=>x.id)),['a','b','c','d','e']);
 assert.deepEqual(plain(h.filterPatientHistory(before,h.historyBodyKey(left)).map(x=>x.id)),['a','mixed']);
 const opts=plain(h.patientHistoryOptions(before));assert.equal(opts.length,4);assert.ok(opts.some(x=>x.label==='右膝'));assert.ok(opts.some(x=>x.label==='舊格式：右膝'));
 const legacy=opts.find(x=>x.label==='舊格式：右膝');
 assert.deepEqual(plain(h.filterPatientHistory(before,legacy.key).map(x=>x.id)),['legacy']);
});
test('date window includes today and endpoints; old format remains findable',()=>{
 const key=h.historyBodyKey(right);assert.deepEqual(plain(h.filterPatientHistory(before,key,30).map(x=>x.id)),['a','b']);
 assert.deepEqual(plain(h.filterPatientHistory(before,key,90).map(x=>x.id)),['a','b','c','d']);
 assert.equal(h.filterPatientHistory([{...before[0],visit_date:dateAgo(-1)}],key,30).length,0);
 assert.equal(h.filterPatientHistory([{...before[0],visit_date:null}],key,30).length,0);
 assert.equal(h.filterPatientHistory([{...before[0],visit_date:null}],key,0).length,1);
});
test('filtered output renders only matching body and escapes notes; no changes to originals',()=>{
 const result=h.filterPatientHistory(before,h.historyBodyKey(right))[0];
 const markup=h.patientHistoryEntryView(result);
 assert.ok(markup.includes('右側 &lt;script&gt;'));assert.ok(!markup.includes('左側備註'));assert.ok(!markup.includes('data-edit'));assert.ok(markup.includes('data-history-open="a"'));
 const legacy=h.filterPatientHistory(before,JSON.stringify(['legacy','右膝']))[0];assert.ok(!h.patientHistoryEntryView(legacy).includes('整筆處理'));
 assert.equal(JSON.stringify(before),original);
});
test('all mode preserved as default and no-record controls available',()=>{
 const markup=h.patientHistoryControls([]);assert.ok(markup.includes('全部部位（完整日期檢視）'));assert.ok(markup.includes('historyRangeSelect" disabled'));assert.ok(markup.includes('patientHistoryResults'));
});

test('custom range inclusive, same day, older date, invalid or reversed dates',()=>{
 const key=h.historyBodyKey(right),a={id:'old',visit_date:'2023-02-28',record_body_parts:[right]},z={id:'middle',visit_date:'2024-02-29',record_body_parts:[right]},c={id:'recent',visit_date:'2025-01-01',record_body_parts:[right]},other={id:'left',visit_date:'2024-02-29',record_body_parts:[left]};
 const data=[a,z,c,other],before=JSON.stringify(data);
 assert.deepEqual(plain(h.filterPatientHistory(data,key,'custom','2023-02-28','2024-02-29').map(x=>x.id)),['old','middle']);
 assert.deepEqual(plain(h.filterPatientHistory(data,key,'custom','2024-02-29','2024-02-29').map(x=>x.id)),['middle']);
 for(const [start,end] of [['','2024-02-29'],['2024-02-29',''],['2024-02-30','2024-03-01'],['2024-03-01','2024-02-29']]){
  assert.ok(h.historyCustomRange(start,end).error);assert.equal(h.filterPatientHistory(data,key,'custom',start,end).length,0);
 }
 assert.ok(!h.historyCustomRange('2024-02-29','2024-02-29').error);
 assert.equal(JSON.stringify(data),before);
 const markup=h.patientHistoryControls(data);assert.ok(markup.includes('自訂日期區間'));assert.ok(markup.includes('historyCustomDates" hidden'));
});
