/* Verify bounded Top-K search equals the full stable legacy ranking,
 * using a synthetic 100,000-song library and no private user catalog. */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const start=source.indexOf('function normalizeSearchText(value){');
const end=source.indexOf('function setLiveSearchExpanded(open){',start);
assert.ok(start>0&&end>start,'Search core must be present');
const ctx={window:{}};
vm.runInNewContext(source.slice(start,end)+
  '\nthis.__rank=rankedSearchEntries;this.__index=indexedSongs;'+
  'this.__score=searchScore;this.__normalize=normalizeSearchText;',ctx);
const songs=Array.from({length:100000},(_,i)=>({
  code:'A'+String(i).padStart(6,'0'),
  title:(i%3===0?'เพลงรัก ':'เพลงทั่วไป ')+String(i%600),
  artist:'ศิลปิน '+String(i%15)
}));
const indexed=ctx.__index(songs);
assert.equal(ctx.__index(songs),indexed,'Search index should reuse the same catalog');
assert.equal(indexed.length,100000);
const scoreFull=(query,limit)=>{
  const term=ctx.__normalize(query),words=term.split(' ').filter(Boolean);
  const matches=indexed.map(entry=>({...entry,score:ctx.__score(entry,term,words)}))
    .filter(entry=>Number.isFinite(entry.score))
    .sort((a,b)=>a.score-b.score||a.index-b.index);
  return {total:matches.length,results:matches.slice(0,limit)};
};
for(const [query,limit] of [['เพลง',5],['เพลงรัก',5],['A000042',5],
  ['ศิลปิน 7',200],['ไม่มีเพลงนี้',5],['เพลง',0]]){
  const expected=scoreFull(query,limit);
  const actual=ctx.__rank(songs,query,limit);
  assert.equal(actual.total,expected.total,'Match count: '+query);
  assert.deepEqual(Array.from(actual.results,r=>r.index),
    Array.from(expected.results,r=>r.index),'Stable Top-K order: '+query);
  assert.deepEqual(Array.from(ctx.window.XStageRankSearch(songs,query,limit),r=>r.index),
    Array.from(expected.results,r=>r.index),'External remote API: '+query);
  assert.ok(actual.results.length<=limit,'Only requested results should be retained');
}
assert.equal(ctx.__rank(songs,'').total,0,'Empty search must not list the library');
console.log('PASS: 100,000-song Top-K ranking, exact match counts and stable remote results');

 // The same stable ranking is paginated without retaining a second list of
 // song objects. A 100,000-match query must expose every song exactly once.
 const pagerFactory=vm.runInNewContext(source.slice(start,end)+'\ncreateSearchPager;',{window:{}});
 for(const query of ['เพลง','เพลงรัก','A000042','ศิลปิน 7','ไม่มีเพลงนี้','']){
   const expected=query?scoreFull(query,100000).results.map(x=>x.song):[];
   const pager=pagerFactory(songs,query);
   assert.equal(pager.loaded,0);
   assert.equal(pager.total,expected.length);
   let count=0;
   while(pager.hasMore){
     const page=pager.next();
     assert.ok(page.length>0&&page.length<=5);
     for(const song of page)assert.equal(song,expected[count++]);
   }
   assert.equal(count,expected.length);
   assert.equal(pager.next().length,0);
 }
 console.log('PASS: progressive five-song pages, all 100,000 matches reachable in stable order');

const aliases=['น้ำตาโนราห์','น้ำตา โนราห์','น้ำตา\u200bโนราห์','น้ำตา\u00a0โนราห์','น้ำตา\tโนราห์','น้ำตาเทียน'].map((title,i)=>({title,code:String(i+1),artist:''}));
for(const query of ['น้ำตาโนราห์','น้ำตา โนราห์','น้ำตา\u200bโนราห์']){
  const hits=ctx.__rank(aliases,query,10);
  assert.equal(hits.total,5);
  assert.deepEqual(Array.from(hits.results,r=>r.song.code).sort(),['1','2','3','4','5']);
  const pager=pagerFactory(aliases,query);assert.equal(pager.total,5);assert.equal(pager.next().length,5);assert.equal(pager.hasMore,false);
}

const partialSongs=[
  {code:'A',title:'น้ำตาโนราห์',artist:'ศิลปินหนึ่ง'},
  {code:'B',title:'เพลงน้ำตา โนราห์ จากแดนใต้',artist:'ศิลปินสอง'},
  {code:'C',title:'โนราห์รำกลางสายฝน',artist:'ศิลปินสาม'},
  {code:'D',title:'น้ำตาเทียน',artist:'ศิลปินสี่'},
  {code:'E',title:'โนราห์กับน้ำตา',artist:'ศิลปินห้า'}
];
for(const [query,expected] of [['โนราห์',['A','B','C','E']],['ตาโนรา',['A','B']],['นําตา โนรา',['A','B','E']],['น้ำตา ราห์',['A','B','E']]]){
  const result=ctx.__rank(partialSongs,query,10);
  assert.deepEqual(Array.from(result.results,r=>r.song.code).sort(),expected.slice().sort(),query);
  const pager=pagerFactory(partialSongs,query);
  assert.equal(pager.total,expected.length);
  assert.deepEqual(Array.from(pager.next(),x=>x.code),Array.from(result.results,r=>r.song.code));
}
assert.equal(ctx.__rank(partialSongs,'น้ำตาโนราห์',10).results[0].song.code,'A');
assert.ok(ctx.__rank(partialSongs,'น้ำตา ราห์',10).results.findIndex(r=>r.song.code==='A')<
          ctx.__rank(partialSongs,'น้ำตา ราห์',10).results.findIndex(r=>r.song.code==='E'),'Ordered title fragments rank above reverse order');
