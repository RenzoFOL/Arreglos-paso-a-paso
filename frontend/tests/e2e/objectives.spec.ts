import {test,expect} from '@playwright/test'
import fs from 'node:fs/promises'
test('las veinte consignas detectan resultados reales y conservan el intento accidental',async({page})=>{
 test.setTimeout(420000)
 page.setDefaultTimeout(12000)
 await page.goto('/')
 await page.getByRole('button',{name:'Evaluación +'}).click()
 await page.getByLabel(/El participante recibió/).check()
 await page.getByRole('button',{name:'Iniciar evaluación de 20 tareas'}).click()
 const nav=(name:string)=>page.getByRole('navigation').getByRole('button',{name,exact:true}).click()
 const button=(name:string)=>page.getByRole('button',{name,exact:true}).click()
 const range=()=>page.locator('[data-study-screen] > div:not([hidden]) input[type=range]')
 const last=async()=>{await range().focus();await page.keyboard.press('End')}
 const run=async()=>{await button('Ejecutar código');await expect(page.getByText('Traza lista',{exact:true})).toBeVisible()}
 const settings=async()=>{await button('Accesibilidad');await expect(page.getByRole('dialog',{name:'Accesibilidad'})).toBeVisible()}
 for(let n=1;n<=20;n++){
  await expect(page.getByRole('dialog',{name:`T${String(n).padStart(2,'0')} · Tarea ${n} de 20`})).toBeVisible({timeout:20000})
  await expect(page.getByRole('button',{name:'Iniciar tarea',exact:true})).toBeEnabled({timeout:45000})
  await button('Iniciar tarea')
  // Human decision latency; prevents the deliberately conservative <150 ms anomaly flag.
  await page.waitForTimeout(200)
  switch(n){
   case 1:
    await page.locator('[data-study-id="card-Ejemplos"]').click()
    await button('↻ Repetir por clic accidental')
    await expect(page.getByRole('button',{name:'Iniciar tarea',exact:true})).toBeEnabled()
    await button('Iniciar tarea');await page.waitForTimeout(200)
    await page.locator('[data-study-id="card-Teoría"]').click({position:{x:15,y:15}})
    await expect(page.locator('.app')).not.toHaveAttribute('inert','')
    await page.screenshot({path:'test-results/primer-clic-sin-interrupcion.png'})
    break
   case 2:await page.locator('[data-study-id="route-Laboratorio"]').click();break
   case 3:await button('Ejemplo con error');break
   case 4:await button('Recorrer un arreglo');break
   case 5:await button('Ayuda / Glosario');await button('Cerrar ayuda');break
   case 6:await settings();await button('Listo, volver a mi pantalla');break
   case 7:await page.getByRole('button',{name:/04.*Cómo se modifica/}).click();await button('Ver ejemplo de modificación');await button('Arreglos paso a paso');break
   case 8:await button('Continuar a Ejemplos');break
   case 9:
    await page.getByRole('radio',{name:/valores\[3\] = 15/}).click();await button('Comprobar respuesta');await expect(page.getByText('Respuesta correcta',{exact:true})).toHaveCount(0)
    await expect(page.getByRole('button',{name:'Comprobar respuesta'})).toBeEnabled()
    await page.getByRole('radio',{name:/valores\[2\] = 15/}).click();await button('Comprobar respuesta');await expect(page.getByText('Respuesta correcta',{exact:true})).toBeVisible();await button('Continuar al siguiente ejercicio');break
   case 10:await button('Ver pista');await page.getByRole('radio',{name:/x = 12/}).click();await button('Comprobar respuesta');await expect(page.getByText('Respuesta correcta',{exact:true})).toBeVisible();await button('Ver ejemplo relacionado');await button('← Volver a Práctica');break
   case 11:await run();await button('Siguiente paso');await button('Siguiente paso');break
   case 12:await range().focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowRight');break
   case 13:await button('Reproducir');await page.waitForTimeout(1000);await button('Pausar');await last();break
   case 14:await run();await last();break
   case 15:await page.locator('.repl summary').click();await page.getByLabel('Instrucción Python',{exact:true}).fill('print(len(valores))');await button('Enviar instrucción');await expect(page.locator('.repl pre')).toContainText('3');break
   case 16:
    await button('Ejecutar código');await expect(page.getByText('Ejecución con error',{exact:true})).toBeVisible()
    await page.locator('#lab-workspace .cm-content').fill('valores = [8, 4, 12, 6]\nprint(valores[3])');await run();await last();break
   case 17:await button('Ampliar editor a todo el ancho');await run();await last();await button('Restaurar editor en columnas');break
   case 18:
    await settings();await page.getByLabel('Tamaño del texto').selectOption('large');await page.getByLabel('Separación entre líneas de código').selectOption('wide');await page.getByRole('combobox',{name:/^Contraste/}).selectOption('high');await button('Listo, volver a mi pantalla');break
   case 19:
    await settings();await page.getByLabel('Animaciones y transiciones').selectOption('reduced');await page.getByLabel('Recorrido automático en Inicio').uncheck();await button('Listo, volver a mi pantalla');await button('Valor 12 en índice 2');await page.waitForTimeout(5300);break
   case 20:
    for(let i=0;i<10;i++){if(await page.getByRole('button',{name:'Ayuda / Glosario',exact:true}).evaluate(el=>el===document.activeElement))break;await page.keyboard.press('Tab')}
    await expect(page.getByRole('button',{name:'Ayuda / Glosario',exact:true})).toBeFocused();await page.keyboard.press('Enter');await expect(page.getByRole('dialog',{name:'Ayuda rápida'})).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Ayuda / Glosario',exact:true})).toBeFocused();await page.keyboard.press('Tab');break
  }
  await button('✓ Finalizar')
  if([10,11,14,17,18].includes(n)){
   await page.getByLabel('Respuesta (opcional)').fill(({10:'Sí',11:'2, 1, 10',14:'[10,12,9], 12, 8',17:'6',18:'Sí'} as Record<number,string>)[n]);await button('Continuar')
  }
  const task=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('arreglos-study-v1')!).tasks.at(-1))
  expect(task.assessment,`T${n}: ${JSON.stringify(task.assessment)}`).toMatchObject({status:'met'})
  expect(task.proposedResult).toBe(n<=6?'A':'AU');expect(task.result).toBeNull()
  if(n===1){await button('Pausar cambio');await page.waitForTimeout(3200);await expect(page.getByRole('region',{name:'Intento registrado'})).toBeVisible();await button('Reanudar cambio')}
 }
 await expect(page.getByRole('dialog',{name:'Cuestionario SUS'})).toBeVisible()
 const session=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('arreglos-study-v1')!))
 expect(session.tasks).toHaveLength(21);expect(session.tasks[0].superseded).toBe(true);expect(session.tasks[1].id).toBe('T01-R2')
 await fs.mkdir('test-results',{recursive:true});await fs.writeFile('test-results/objetivos-sinteticos.json',JSON.stringify(session,null,2))
})
