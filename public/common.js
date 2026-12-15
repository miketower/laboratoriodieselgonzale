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
  const response=await fetch('api.php?route='+encodeURIComponent(path),body?{
    method:'POST',headers:{'Content-Type':'application/json',...(token?{'X-Admin-Token':token}:{})},
    body:JSON.stringify(body)
  }:{})
  if(!response.headers.get('content-type')?.includes('application/json'))
    throw Error('La tienda requiere PHP y MySQL. Revisa la instalación.')
  const data=await response.json()
  if(!response.ok) throw Error(data.error)
  return data
}
