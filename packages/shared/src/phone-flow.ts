import {z} from 'zod';

const key=z.string().regex(/^[a-z][a-z0-9._-]{0,79}$/);
export const PhoneLine=z.object({text:z.string().min(1).max(500),translation:z.string().min(1).max(1000)}).strict();
export const PhoneReply=z.object({
 id:key,text:z.string().min(1).max(300),translation:z.string().min(1).max(500),
 intent:key,response:z.array(PhoneLine).min(1).max(3),next:key,
 completes:z.boolean().default(false),evidenceAny:z.array(z.string().min(1)).default([]),
 when:z.object({flag:key,equals:z.boolean()}).optional(),
}).strict();
export const PhoneFlow=z.object({
 id:key,version:z.string().regex(/^\d+\.\d+\.\d+$/),goal:z.string().min(1).max(500),entry:key,
 goalVariants:z.array(z.object({when:z.object({flag:key,equals:z.boolean()}),goal:z.string().min(1).max(500)}).strict()).max(12).optional(),
 nodes:z.array(z.object({id:key,replies:z.array(PhoneReply).min(1).max(6)}).strict()).min(1).max(12),
}).strict().superRefine((f,ctx)=>{
 const ids=new Set(f.nodes.map(n=>n.id));
 if(ids.size!==f.nodes.length||!ids.has(f.entry))ctx.addIssue({code:'custom',message:'Invalid phone entry/nodes'});
 for(const n of f.nodes){if(new Set(n.replies.map(r=>r.id)).size!==n.replies.length)ctx.addIssue({code:'custom',message:'Duplicate phone reply'});for(const r of n.replies)if(!ids.has(r.next))ctx.addIssue({code:'custom',message:'Unknown phone destination'});}
});
export type PhoneFlow=z.infer<typeof PhoneFlow>;
export const PhoneSession=z.object({flow:PhoneFlow,stepId:key,revision:z.number().int().nonnegative(),completed:z.boolean(),legacyCompletion:z.boolean().default(false)});
export type PhoneSession=z.infer<typeof PhoneSession>;
export const PhoneProgress=z.object({goal:z.string(),stepId:z.string(),revision:z.number().int().nonnegative(),completed:z.boolean(),replies:z.array(z.object({id:z.string(),text:z.string(),translation:z.string()}))});
export type PhoneProgress=z.infer<typeof PhoneProgress>;
export const normalizePhoneText=(s:string)=>s.normalize('NFKC').toLocaleLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'');
export function phoneReplies(session:PhoneSession,flags:Record<string,boolean>={}){
 return session.flow.nodes.find(n=>n.id===session.stepId)?.replies.filter(r=>!r.when||(flags[r.when.flag]??false)===r.when.equals)??[];
}
export function phoneProgress(session:PhoneSession,flags:Record<string,boolean>={}):PhoneProgress{
 return{goal:session.flow.goalVariants?.find(v=>(flags[v.when.flag]??false)===v.when.equals)?.goal??session.flow.goal,stepId:session.stepId,revision:session.revision,completed:session.completed,replies:phoneReplies(session,flags).map(({id,text,translation})=>({id,text,translation}))};
}
export function matchPhoneReply(session:PhoneSession,text:string,flags:Record<string,boolean>={},replyId?:string){
 return phoneReplies(session,flags).find(r=>(!replyId||r.id===replyId)&&normalizePhoneText(r.text)===normalizePhoneText(text));
}
export function phoneIntentReply(session:PhoneSession,intent:string|undefined,text:string,flags:Record<string,boolean>={}){
 if(!intent||session.completed)return;
 return phoneReplies(session,flags).find(r=>r.intent===intent&&(!r.evidenceAny.length||r.evidenceAny.some(e=>normalizePhoneText(text).includes(normalizePhoneText(e)))));
}
export function advancePhone(session:PhoneSession,reply:z.infer<typeof PhoneReply>):PhoneSession{
 return{...session,stepId:reply.next,revision:session.revision+1,completed:session.completed||reply.completes};
}
