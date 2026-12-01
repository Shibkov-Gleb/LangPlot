import fs from'node:fs';import assert from'node:assert/strict';import{normal,tokens,editorial,read}from'./assessment-data.mjs';
let saved,grammarSaved;
function policy(){return saved??=(fs.existsSync(editorial+'lexical-cores.json')?read(editorial+'lexical-cores.json'):{});}
function grammarPolicy(){return grammarSaved??=(fs.existsSync(editorial+'grammar-forms.json')?read(editorial+'grammar-forms.json'):{});}
/** A new gap may test a familiar core of the same taught fixed expression. */
export function answerFocus(source,input,overrides=policy(),grammarOverrides=grammarPolicy()){
 const scoped=input?.slug?input.slug+'/'+source.id:source.id;
 const grammar=grammarOverrides[scoped]??grammarOverrides[source.id];if(grammar){assert.equal(source.kind,'grammar');assert.equal(source.skill,grammar.skill);assert.equal(normal(source.answer),normal(grammar.originalAnswer));if(input?.slug)assert.equal(input.slug,grammar.slug);assert(tokens(grammar.answer).every(t=>source.allowed.includes(t)),'A grammar example must use familiar forms');return{answer:grammar.answer,focus:'Test the named taught grammar rule in a new sentence using this already familiar form. The old example did not demonstrate that rule; do not repeat its mismatch.'};}
 const focus=overrides[scoped]??overrides[source.id];if(!focus)return{answer:source.answer};
 assert.equal(source.kind,'word');assert.equal(source.skill,focus.skill);assert.equal(normal(source.answer),normal(focus.originalAnswer));if(input?.slug)assert.equal(input.slug,focus.slug);
 assert((' '+normal(source.answer)+' ').includes(' '+normal(focus.answer)+' '),'A lexical focus must be part of the original taught expression');
 return{answer:focus.answer,focus:'Test this familiar core of the taught expression in a genuinely new sentence; retain its meaning and function, not the events of the old example.'};
}
