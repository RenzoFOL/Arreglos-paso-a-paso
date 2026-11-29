import { useEffect } from 'react'
import { signal } from './events'
// Evidence is emitted after React commits. Only the visible module contributes.
export function useStudyEvidence(type:string, payload:object, route?:string) {
 const detail=import.meta.env.VITE_STUDY_MODE==='true'?JSON.stringify(payload):''
 useEffect(()=>{
  if(import.meta.env.VITE_STUDY_MODE!=='true')return
  const emit=()=>{if(!route||document.querySelector<HTMLElement>('[data-study-screen]')?.dataset.studyScreen===route)signal(type,detail)}
  emit();window.addEventListener('study-snapshot',emit)
  return()=>window.removeEventListener('study-snapshot',emit)
 },[type,detail,route])
}
