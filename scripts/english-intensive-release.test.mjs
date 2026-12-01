import test from'node:test';import assert from'node:assert/strict';import{editionCompletionIssues,speechIsRequired}from'./english-intensive-release.mjs';
test('release requires sealed assembly, both route variants and ten new units',()=>{
 const groups=[{number:1,sources:[31],newVocabulary:Array.from({length:10},(_,i)=>'v'+i)}],units=[{number:31,route:'D'},{number:31,route:'F'}];
 assert.deepEqual(editionCompletionIssues({assemblySealed:true},groups,units,[{route:'D'},{route:'F'}]),[]);
 assert(editionCompletionIssues({},groups,units,[{}]).some(s=>s.includes('1 of 2')));
 assert(editionCompletionIssues({},groups,units,[{}]).some(s=>s.includes('not sealed')));
 assert(editionCompletionIssues({assemblySealed:true},[{...groups[0],newVocabulary:['v1']}],units,[{},{}]).some(s=>s.includes('fewer than 10')));
});
test('only an explicit recorded user decision defers new speech',()=>{
 assert(speechIsRequired({}));
 assert(speechIsRequired({audio:{status:'deferred'}}));
 assert(speechIsRequired({audio:{status:'deferred',decision:'user',reason:''}}));
 assert(!speechIsRequired({audio:{status:'deferred',decision:'user',reason:'User asked to postpone audio after HTTP 402.'}}));
});
