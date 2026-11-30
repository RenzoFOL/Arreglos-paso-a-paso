import { test, expect } from '@playwright/test'
import fs from 'node:fs/promises'
function unzip(b:Buffer){const out=new Map<string,Buffer>();let p=0;while(b.readUInt32LE(p)===0x04034b50){const size=b.readUInt32LE(p+18),n=b.readUInt16LE(p+26),extra=b.readUInt16LE(p+28),start=p+30+n+extra;out.set(b.subarray(p+30,p+30+n).toString(),b.subarray(start,start+size));p=start+size}return out}
test('20 tareas digitales, pausa, cuestionarios y una descarga ZIP local',async({page})=>{
 test.setTimeout(240000)
 await page.goto('/')
 await page.getByRole('button',{name:'Evaluación +'}).click()
 await page.getByLabel(/El participante recibió/).check()
 await page.getByLabel('Semestre (opcional)').selectOption('1')
 await page.getByRole('button',{name:'Iniciar evaluación de 20 tareas'}).click()
 await expect(page.getByRole('dialog',{name:'Preparando la evaluación'})).toBeVisible()
 await expect(page.getByRole('dialog',{name:'T01 · Tarea 1 de 20'})).toBeVisible({timeout:15000})
 await expect(page.locator('.app')).toHaveAttribute('inert','')
 await page.getByRole('button',{name:'Iniciar tarea',exact:true}).click()
 await page.waitForTimeout(200)
 await page.locator('[data-study-id="card-Teoría"]').click({position:{x:15,y:15}})
 await expect(page.getByRole('dialog',{name:'Primer clic registrado'})).toHaveCount(0)
 await expect(page.locator('[data-study-screen]')).toHaveAttribute('data-study-screen','Teoría')
 await page.getByRole('button',{name:'✓ Finalizar',exact:true}).click()

 for(let n=2;n<=20;n++) {
  await expect(page.getByRole('dialog',{name:`T${String(n).padStart(2,'0')} · Tarea ${n} de 20`})).toBeVisible()
  await expect(page.getByRole('button',{name:'Iniciar tarea',exact:true})).toBeEnabled({timeout:45000})
  await page.getByRole('button',{name:'Iniciar tarea',exact:true}).click()
  if(n===2){
   await page.getByRole('button',{name:'Ⅱ Pausar',exact:true}).click()
   await page.getByLabel('Antes de reanudar, indica qué ocurrió').selectOption('HU')
   await page.getByRole('button',{name:'Reanudar tarea',exact:true}).click()
  }
  if(n===12)await expect(page.getByText('Después de la línea 2',{exact:false})).toBeVisible()
  if(n===14)await expect(page.locator('#lab-workspace .cm-content')).toContainText('eliminado = valores.pop(0)')
  if(n===15){await expect(page.locator('#lab-workspace .console-output').first()).toContainText('[10, 12, 9]');await expect(page.locator('.step-announcement')).toContainText('fin')}
  if(n===17){await page.locator('#lab-workspace .cm-content').focus();await page.keyboard.press('Control+End');await expect(page.locator('#lab-workspace .cm-content')).toContainText('dato18 = 18')}
  await page.getByRole('button',{name:'■ No realizar',exact:true}).click()

 }
 await expect(page.getByRole('dialog',{name:'Cuestionario SUS'})).toBeVisible()
 for(const field of await page.locator('.guided-dialog fieldset').all())await field.getByRole('radio',{name:/^3:/}).check()
 await page.getByRole('button',{name:'Continuar',exact:true}).click()
 for(const field of await page.locator('.guided-dialog fieldset').all())await field.getByRole('radio',{name:/^NU:/}).check()
 await page.getByRole('button',{name:'Continuar',exact:true}).click()
 await page.getByLabel('¿En qué momento no supiste qué hacer o qué estaba ocurriendo?').fill('=SUM(1,2)')
 await page.getByRole('button',{name:'Finalizar evaluación',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Gracias por participar'})).toBeVisible()
 // El exportador no necesita API ni conexión.
 await page.route('**/api/**',r=>r.abort())
 const downloading=page.waitForEvent('download')
 await page.getByRole('button',{name:'Descargar todo (.zip)',exact:true}).click()
 const file=await downloading;expect(file.suggestedFilename()).toMatch(/^P01_.*\.zip$/)
 const buffer=await fs.readFile((await file.path())!),files=unzip(buffer)
 expect([...files.keys()].filter(x=>x.endsWith('.xlsx'))).toHaveLength(8)
 expect([...files.keys()].some(x=>x.endsWith('primer_clic.png'))).toBeTruthy()
 const data=JSON.parse(files.get('Datos/P01_sesion_completa.json')!.toString())
 expect(data.tasks).toHaveLength(20);expect(data.tasks[0].proposedResult).toBe('A');expect(data.tasks[0].result).toBeNull();expect(data.tasks[1].assistance).toContain('HU')
 expect(data.events.filter((e:any)=>e.type==='first_click')).toHaveLength(1)
 expect(data.events.some((e:any)=>e.target.includes('Iniciar tarea')||e.target.includes('Finalizar'))).toBeFalsy()
 expect(data.guided.sus).toEqual(Array(10).fill(3));expect(data.guided.likert).toEqual(Array(10).fill('NU'));expect(data.ended).toBe(true)
 const sus=unzip(files.get('Excel/P01_SUS.xlsx')!)
 expect(sus.get('xl/worksheets/sheet2.xml')!.toString()).toContain('<v>50</v>')
 const comments=unzip(files.get('Excel/P01_Comentarios.xlsx')!)
 expect(comments.get('xl/worksheets/sheet1.xml')!.toString()).not.toContain('<f>')
 await file.saveAs('test-results/P01-prueba-sintetica.zip')
 await page.screenshot({path:'test-results/study-complete.png'})
})
test('recarga durante tarea preserva intento y evita medir intervalo perdido',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Evaluación +'}).click();await page.getByLabel(/El participante recibió/).check();await page.getByRole('button',{name:'Iniciar evaluación de 20 tareas'}).click()
 await expect(page.getByRole('button',{name:'Iniciar tarea',exact:true})).toBeEnabled({timeout:15000});await page.getByRole('button',{name:'Iniciar tarea',exact:true}).click()
 await page.reload();await expect(page.getByRole('dialog',{name:'Sesión recuperada'})).toBeVisible();await page.getByRole('button',{name:'Continuar sesión recuperada'}).click()
 await expect(page.getByRole('dialog',{name:'T02 · Tarea 2 de 20'})).toBeVisible()
 const data=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('arreglos-study-v1')!))
 expect(data.tasks[0].result).toBe('NE');expect(data.tasks[0].outcome).toBe('interrupted')
})
