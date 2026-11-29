import type { Assessment, Event, Result, Session, Task } from './model'
type Fact = Record<string, any>
const parsed=(e:Event):Fact=>{try{return JSON.parse(e.detail)}catch{return {}}}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
/** Versioned, conservative proposals. Never writes the evaluator's result. */
export function assessTask(task:Task, session:Session):{assessment:Assessment;proposedResult:Result|null} {
 const id=task.baseId||task.id, events=session.events.filter(e=>e.task===task.id), review:string[]=[]
 const checks:Assessment['checks']=[]
 const fact=(type:string,test:(d:Fact,e:Event)=>boolean)=>(e:Event)=>e.type===type&&test(parsed(e),e)
 const app=(test:(d:Fact)=>boolean)=>fact('app_state',test)
 const run=(test:(d:Fact)=>boolean)=>fact('runtime_state',test)
 const has=(label:string,predicate:(e:Event)=>boolean)=>{const found=events.filter(predicate);checks.push({label,met:found.length>0,seq:found.map(e=>e.seq)});return found.length>0}
 const sequence=(label:string,...predicates:((e:Event)=>boolean)[])=>{let pos=0;const seq:number[]=[];for(const e of events){if(predicates[pos]?.(e)){seq.push(e.seq);pos++}}checks.push({label,met:pos===predicates.length,seq});return pos===predicates.length}
 const latest=(type:string)=>{const e=[...events].reverse().find(e=>e.type===type);return e?parsed(e):{}}
 const end=(label:string,predicate:(d:Fact)=>boolean)=>{const e=[...events].reverse().find(e=>e.type==='runtime_state');const d=e?parsed(e):{};checks.push({label,met:!!e&&latest('app_state').module===d.module&&predicate(d),seq:e?[e.seq]:[]})}
 const nums=(task.response||'').match(/-?\d+(?:\.\d+)?/g)?.map(Number)||[]
 const response=(expected:number[])=>{if(!equal(nums,expected))review.push('Revisar la identificación escrita del participante; ausente, diferente o ambigua.')}
 const changed=(d:Fact)=>d.module==='Ejemplos'&&d.line===2&&equal(d.variables?.valores,[8,10,12,6])
 const finalOps=(d:Fact)=>d.module==='Laboratorio'&&d.final&&equal(d.variables?.valores,[10,12,9])&&d.variables?.x===12&&d.variables?.eliminado===8&&!d.error
 const key=(k:string)=>(e:Event)=>e.type==='key'&&e.detail===k
 if(task.kind==='FC') {
  const first=events.find(e=>e.type==='first_click')
  const allowed:Record<string,string[]>={T01:['card-Teoría','nav-Teoría','Comenzar ruta sugerida','Comenzar por Teoría','route-Teoría'],T02:['card-Laboratorio','nav-Laboratorio','route-Laboratorio'],T03:['example-Caso con error'],T04:['example-Recorrer'],T05:['Ayuda / Glosario'],T06:['Accesibilidad']}
  has('Primer destino aceptado',e=>e===first&&!!allowed[id]?.includes(e.target))
  const after=(e:Event)=>!!first&&e.seq>first.seq
  has('La acción produjo el destino solicitado',e=>after(e)&&(id==='T01'?app(d=>d.module==='Teoría')(e):id==='T02'?app(d=>d.module==='Laboratorio')(e):id==='T03'?run(d=>d.example==='Caso con error')(e):id==='T04'?run(d=>d.example==='Recorrer')(e):id==='T05'?app(d=>d.help)(e):app(d=>d.accessibility)(e)))
  if(first&&task.start!=null&&first.t-task.start<150)review.push('Primer clic muy próximo al inicio (<150 ms); revisar posible clic accidental, sin descartarlo automáticamente.')
 } else switch(id) {
  case 'T07': sequence('Concepto de modificación → su enlace → ejemplo Modificar → Inicio',fact('theory_state',d=>d.concept===3),fact('related_example',d=>d.from==='Teoría'&&d.example==='Modificar'),run(d=>d.module==='Ejemplos'&&d.example==='Modificar'),app(d=>d.module==='Inicio'));break
  case 'T08': sequence('Ruta sugerida → Ejemplos',e=>['click','first_click'].includes(e.type)&&e.region==='suggested-route'&&['route-Ejemplos','Continuar a Ejemplos'].includes(e.target),app(d=>d.module==='Ejemplos'));checks.push({label:'Sin utilizar el menú superior',met:!events.some(e=>['click','first_click'].includes(e.type)&&e.target.startsWith('nav-')),seq:[]});break
  case 'T09': sequence('Comprobación incorrecta inducida → correcta → ejercicio 2',fact('practice_attempt',d=>d.exercise===1&&d.choice===1&&!d.correct),fact('practice_attempt',d=>d.exercise===1&&d.choice===0&&d.correct),fact('practice_state',d=>d.exercise===2));break
  case 'T10': sequence('Pista → respuesta correcta → ejemplo relacionado → progreso conservado',fact('practice_state',d=>d.exercise===3&&d.hint),fact('practice_attempt',d=>d.exercise===3&&d.choice===1&&d.correct),fact('related_example',d=>d.from==='Práctica'&&d.example==='Consultar'),run(d=>d.module==='Ejemplos'&&d.example==='Consultar'),fact('practice_state',d=>d.exercise===3&&d.completed));review.push('Revisar la explicación sobre conservación del avance.');break
  case 'T11': has('Ejecutó el ejemplo',e=>e.type==='execution_start'&&e.route==='Ejemplos');end('Dejó visible línea 2, índice 1 y valor 10',changed);response([2,1,10]);break
  case 'T12': sequence('Retroceso al 4 → regreso al 10',run(d=>d.module==='Ejemplos'&&d.line===1&&equal(d.variables?.valores,[8,4,12,6])),run(changed));end('Estado modificado visible al terminar',changed);break
  case 'T13': sequence('Reproducción → pausa antes del final → salida completa',run(d=>d.module==='Ejemplos'&&d.playing&&!d.final),run(d=>d.module==='Ejemplos'&&!d.playing&&!d.final),run(d=>d.module==='Ejemplos'&&d.final&&d.output.trim()==='8\n4\n12\n6'));break
  case 'T14': end('Estado final: valores [10,12,9], x 12, eliminado 8',finalOps);response([10,12,9,12,8]);break
  case 'T15': sequence('Abrió consola → comando esperado con salida 3',e=>e.type==='console_toggle'&&e.detail==='open',fact('console_result',d=>d.expectedCommand&&d.output.trim()==='3'&&!d.error));checks.push({label:'Sin editar el código',met:!events.some(e=>e.type==='editor_changed'),seq:[]});break
  case 'T16': sequence('Error de índice → corrección exacta → salida 6',fact('execution_result',d=>d.module==='Laboratorio'&&/IndexError|fuera de rango/i.test(d.error)),run(d=>d.module==='Laboratorio'&&d.correctedIndex&&d.final&&!d.error&&d.output.trim()==='6'));break
  case 'T17': sequence('Ampliar → final con ultimo 6 → restaurar conservando estado',run(d=>d.module==='Laboratorio'&&d.expanded),run(d=>d.module==='Laboratorio'&&d.final&&d.variables?.ultimo===6),run(d=>d.module==='Laboratorio'&&!d.expanded&&d.final&&d.variables?.ultimo===6&&d.sourceUnchanged));response([6]);review.push('Revisar recortes, solapamientos y legibilidad.');break
  case 'T18': has('Ajustes aplicados y diálogo cerrado en Laboratorio',app(d=>d.module==='Laboratorio'&&!d.accessibility&&d.preferences?.text==='large'&&d.preferences?.spacing==='wide'&&d.preferences?.contrast==='high'));review.push('La comodidad de lectura y acceso a controles requieren revisión del comentario y observación.');break
  case 'T19': {
   sequence('Ajustes reducidos, sin recorrido → selección manual',app(d=>d.module==='Inicio'&&!d.accessibility&&d.preferences?.motion==='reduced'&&!d.preferences?.autoplay),e=>e.type==='hero_select')
   const select=[...events].reverse().find(e=>e.type==='hero_select'),states=select?events.filter(e=>e.seq>select.seq&&e.type==='hero_state'):[]
   const good=states.length>0&&states.every(e=>{const d=parsed(e);return d.reduced&&!d.autoplay&&d.selected===Number(select!.detail)})
   checks.push({label:'Selección estable durante al menos 5 segundos activos',met:!!select&&good&&activeBetween(events,select.t,task.end??select.t)>=5000,seq:states.map(e=>e.seq)})
   review.push('Revisar comodidad y si las preferencias ya estaban aplicadas al iniciar.');break
  }
  case 'T20': sequence('Ayuda abierta → cierre con foco restaurado → continúa con Tab',app(d=>d.help),fact('dialog_closed',d=>d.title==='Ayuda rápida'&&d.focusReturned),key('Tab'));checks.push({label:'Interacción de contenido solo por teclado',met:events.some(e=>e.type==='key')&&!events.some(e=>['click','first_click'].includes(e.type)&&e.detail==='puntero'),seq:[]});review.push('Revisar orden y visibilidad del foco y consulta del contenido.');break
  default:review.push('Tarea sin regla automática disponible.')
 }
 if(session.captureTruncated)review.push('Captura incompleta: se alcanzó el límite de eventos.')
 if(task.assistance?.includes('TEC'))review.push('Se declaró asistencia técnica; revisar su efecto en el intento.')
 if(task.superseded)review.push('Intento repetido; conservar separado del intento posterior.')
 const hasFacts=events.some(e=>e.type.endsWith('_state'))
 if(!hasFacts)review.push('No hay evidencia de estados de esta versión; no inferir incumplimiento por ausencia de telemetría.')
 const all=checks.length>0&&checks.every(c=>c.met)
 const status:Assessment['status']=!hasFacts||session.captureTruncated?'review':all?'met':'not_met'
 let proposedResult:Result|null=all?(task.kind==='FC'?'A':task.assistance?.includes('HU')?'AS':'AU'):hasFacts?(task.kind==='FC'?'N':'NC'):null
 if(!hasFacts||session.captureTruncated||review.some(r=>r.startsWith('Primer clic muy')||r.startsWith('Se declaró asistencia técnica')||r.startsWith('Revisar la identificación')))proposedResult=null
 if(task.outcome==='abandoned')proposedResult='NC'
 if(task.outcome==='timeout')proposedResult='SC'
 if(task.outcome==='interrupted')proposedResult='NE'
 return {assessment:{version:'objectives-1',status,checks,review},proposedResult}
}
function activeBetween(events:Event[],start:number,end:number){let pause:number|null=null,total=0;for(const e of events){if(e.t>end)break;if(e.type==='pause')pause=e.t;if(e.type==='resume'&&pause!=null){total+=Math.max(0,e.t-Math.max(start,pause));pause=null}}if(pause!=null)total+=Math.max(0,end-Math.max(start,pause));return end-start-total}
