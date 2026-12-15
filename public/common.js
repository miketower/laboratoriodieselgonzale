export const $ = selector => document.querySelector(selector)
export const money = cents => (cents/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
export function node(tag,text,cls){
  const el=document.createElement(tag)
  el.textContent=text
  if(cls) el.className=cls
  return el
}
export function action(label,fn){
  const btn=node('button',label)
  btn.type='button'
  btn.onclick=fn
  return btn
}
export async function api(path,body,token){
  const response=await fetch('api/'+path,body?{
    method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify(body)
  }:{})
  if(!response.headers.get('content-type')?.includes('application/json'))
    throw Error('La tienda necesita el servidor de Node.js. Ejecuta npm start y abre el puerto 3000.')
  const data=await response.json()
  if(!response.ok) throw Error(data.error)
  return data
}
