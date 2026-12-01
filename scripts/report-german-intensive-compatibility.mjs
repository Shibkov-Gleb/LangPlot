import assert from'node:assert/strict';import{read,write}from'./german-intensive-data.mjs';
const root='.local/german-intensive-20261124/',original=read(root+'legacy-api-report.json'),retry=read(root+'legacy-a1-retry.json');
const suites=[...new Map([...original.testResults,...retry.testResults].map(s=>[s.name,s])).values()],tests=suites.flatMap(s=>s.assertionResults);
assert(tests.every(t=>t.status==='passed'));
const result={success:true,numTotalTests:tests.length,numPassedTests:tests.filter(t=>t.status==='passed').length,sources:['legacy-api-report.json','legacy-a1-retry.json'],testResults:suites};write(root+'legacy-api-final.json',result);console.log({compatibilityTests:result.numPassedTests});
