import {describe,it,expect} from 'vitest';
import {groundedMemory,emptyConversationMemory} from './conversation-memory';
import type {ChatContext} from './chat';
describe('Conversation memory provenance',()=>{
 const context:ChatContext={language:'de',scene:{id:'phone',text:'Cafe conversation'},knownFacts:[],history:[],text:'Ich suche noch. Ich habe nicht gegessen.',retry:false,turnId:'current'};
 it('keeps a correction sourced from the learner and rejects a fabricated completed meal',()=>{
  const m=groundedMemory({...emptyConversationMemory(),facts:[{key:'meal.stage',kind:'correction',value:'Still searching; has not eaten',sourceTurnId:'current',quote:'Ich habe nicht gegessen.'},{key:'meal.complete',kind:'completed',value:'Has eaten',sourceTurnId:'invented',quote:'I ate.'}]},context);
  expect(m.facts).toHaveLength(1);expect(m.facts[0]!.kind).toBe('correction');
 });
 it('preserves a grounded goal after its turn leaves the recent window',()=>{
  const fact={key:'meal.goal',value:'Find a cafe',kind:'goal' as const,sourceTurnId:'old',quote:'Ich suche ein Café.'};
  const memory={...emptyConversationMemory(),facts:[fact]};expect(groundedMemory(memory,{...context,memory}).facts).toEqual([fact]);
 });
 it('does not allow a new value to reuse an old citation outside the window',()=>{
  const fact={key:'meal.goal',value:'Find a cafe',kind:'goal' as const,sourceTurnId:'old',quote:'Ich suche ein Café.'};
  const previous={...emptyConversationMemory(),facts:[fact]};
  expect(groundedMemory({...previous,facts:[{...fact,value:'Already ate'}]},{...context,memory:previous}).facts).toEqual([]);
 });
});
