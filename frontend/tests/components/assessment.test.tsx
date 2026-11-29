import { it,expect } from 'vitest'
import { assessTask } from '../../src/study/assess'
import type {Event,Session,Task} from '../../src/study/model'
function setup(id:string, facts:[string,any,Partial<Event>?][],response?:string) {
 const task:Task={id,kind:Number(id.slice(1))<7?'FC':'NAV',prepared:0,start:0,end:12000,result:null,note:'',response,outcome:'finished'}
 const events:Event[]=facts.map(([type,value,extra],i)=>({seq:i,t:300+i*300,type,detail:typeof value==='string'?value:JSON.stringify(value),task:id,route:'Inicio',state:'',target:'',region:'',width:1000,height:700,scrollY:0,...extra}))
 const session:Session={schemaVersion:1,appVersion:'0.3.0-study',id:'synthetic',participant:'P99',startedAt:new Date().toISOString(),consent:true,tasks:[task],events}
 return {task,session,evaluate:()=>assessTask(task,session)}
}
const app=(module:string,extra={})=>['app_state',{module,...extra}] as [string,any]
const run=(extra={})=>['runtime_state',{module:'Laboratorio',variables:{},output:'',error:'',...extra}] as [string,any]
it.each(['card-Teoría','nav-Teoría','Comenzar ruta sugerida','Comenzar por Teoría','route-Teoría'])('acepta ruta de primer clic %s solo si produjo el destino',target=>{
 const s=setup('T01',[['first_click','puntero',{target}],app('Teoría')]);expect(s.evaluate().proposedResult).toBe('A')
 s.session.events.pop();expect(s.evaluate().proposedResult).toBeNull()
})
it.each([
 ['T02','card-Laboratorio',app('Laboratorio')],['T02','nav-Laboratorio',app('Laboratorio')],['T02','route-Laboratorio',app('Laboratorio')],
 ['T03','example-Caso con error',run({module:'Ejemplos',example:'Caso con error'})],['T04','example-Recorrer',run({module:'Ejemplos',example:'Recorrer'})],
 ['T05','Ayuda / Glosario',app('Práctica',{help:true})],['T06','Accesibilidad',app('Inicio',{accessibility:true})]
])('primer destino y efecto de %s %s',(id,target,effect)=>{expect(setup(id as string,[['first_click','puntero',{target:target as string}],effect as [string,any]]).evaluate().proposedResult).toBe('A')})
const fixtures:[string,[string,any,Partial<Event>?][],string?][]=[
 ['T07',[app('Teoría'),['theory_state',{concept:3}],['related_example',{from:'Teoría',example:'Modificar'}],run({module:'Ejemplos',example:'Modificar'}),app('Inicio')]],
 ['T08',[app('Teoría'),['first_click','puntero',{region:'suggested-route',target:'Continuar a Ejemplos'}],app('Ejemplos')]],
 ['T09',[app('Práctica'),['practice_attempt',{exercise:1,choice:1,correct:false}],['practice_attempt',{exercise:1,choice:0,correct:true}],['practice_state',{exercise:2}]]],
 ['T10',[app('Práctica'),['practice_state',{exercise:3,hint:true}],['practice_attempt',{exercise:3,choice:1,correct:true}],['related_example',{from:'Práctica',example:'Consultar'}],run({module:'Ejemplos',example:'Consultar'}),['practice_state',{exercise:3,completed:true}]]],
 ['T11',[app('Ejemplos'),['execution_start','editor',{route:'Ejemplos'}],run({module:'Ejemplos',line:2,variables:{valores:[8,10,12,6]}})],'línea 2 índice 1 valor 10'],
 ['T12',[app('Ejemplos'),run({module:'Ejemplos',line:1,variables:{valores:[8,4,12,6]}}),run({module:'Ejemplos',line:2,variables:{valores:[8,10,12,6]}})]],
 ['T13',[app('Ejemplos'),run({module:'Ejemplos',playing:true,final:false}),run({module:'Ejemplos',playing:false,final:false}),run({module:'Ejemplos',final:true,output:'8\n4\n12\n6\n'})]],
 ['T14',[app('Laboratorio'),run({final:true,variables:{valores:[10,12,9],x:12,eliminado:8}})],'valores [10,12,9], x 12, eliminado 8'],
 ['T15',[app('Laboratorio'),['console_toggle','open'],['console_result',{expectedCommand:true,output:'3\n'}]]],
 ['T16',[app('Laboratorio'),['execution_result',{module:'Laboratorio',error:'IndexError: list index out of range'}],run({correctedIndex:true,final:true,output:'6\n'})]],
 ['T17',[app('Laboratorio'),run({expanded:true}),run({final:true,variables:{ultimo:6},expanded:true}),run({final:true,variables:{ultimo:6},expanded:false,sourceUnchanged:true})],'6'],
 ['T18',[app('Laboratorio',{accessibility:false,preferences:{text:'large',spacing:'wide',contrast:'high'}})]],
 ['T19',[app('Inicio',{accessibility:false,preferences:{motion:'reduced',autoplay:false}}),['hero_select','2'],['hero_state',{selected:2,reduced:true,autoplay:false}]]],
 ['T20',[app('Inicio',{help:true}),['dialog_closed',{title:'Ayuda rápida',focusReturned:true}],['key','Tab']]]
]
it.each(fixtures)('%s comprueba objetivo con evidencia y deja la validación humana intacta',(id,facts,response)=>{
 const s=setup(id,facts,response);const result=s.evaluate();expect(result.assessment.status).toBe('met');expect(result.proposedResult).toBe('AU');expect(s.task.result).toBeNull()
 const empty=setup(id,[app('Inicio')],response);expect(empty.evaluate().proposedResult).toBe('NC')
})
it('no acepta clic erróneo seguido de navegación acertada ni el clic ultrarrápido sin revisión',()=>{
 const s=setup('T01',[['first_click','puntero',{target:'DIV'}],app('Teoría')]);expect(s.evaluate().proposedResult).toBe('N')
 s.session.events[0].target='nav-Teoría';s.session.events[0].t=31;expect(s.evaluate().proposedResult).toBeNull();expect(s.evaluate().assessment.review.join()).toContain('150 ms')
})
it('no acepta el menú superior en T08 ni puntero en tarea de teclado',()=>{
 const s=setup('T08',[['first_click','puntero',{target:'nav-Ejemplos'}],app('Ejemplos')]);expect(s.evaluate().proposedResult).toBe('NC')
 const t=setup('T20',fixtures.at(-1)![1]);t.session.events.push({...t.session.events[0],seq:4,type:'click',detail:'puntero'});expect(t.evaluate().proposedResult).toBe('NC')
})
it('separa asistencia, respuestas ambiguas, datos antiguos e intentos',()=>{
 const s=setup('T14',fixtures[7][1],'asdsad');expect(s.evaluate().proposedResult).toBeNull()
 s.task.response='[10,12,9] 12 8';s.task.assistance=['HU'];expect(s.evaluate().proposedResult).toBe('AS')
 const old=setup('T14',[]);expect(old.evaluate().assessment.status).toBe('review')
 const repeat=setup('T01-R2',[['first_click','puntero',{target:'nav-Teoría'}],app('Teoría')]);repeat.task.baseId='T01';repeat.task.kind='FC';repeat.session.events.push({...repeat.session.events[0],task:'T01',target:'DIV',seq:90});expect(repeat.evaluate().proposedResult).toBe('A')
})
it('tiempo pausado no satisface la observación de cinco segundos',()=>{
 const s=setup('T19',fixtures[12][1]);s.session.events.push({...s.session.events[0],seq:3,t:1000,type:'pause'},{...s.session.events[0],seq:4,t:11500,type:'resume'});expect(s.evaluate().proposedResult).toBe('NC')
})
