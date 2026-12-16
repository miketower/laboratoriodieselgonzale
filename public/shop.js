import {$,money,node,action,api} from './common.js'
const form=$('#checkout')
const pay=$('#checkout button')
const method=$('#method')
let fee
const shipping=()=>method.value==='envio'?fee:0
method.onchange=render
let products=[], cart={}, demo, key, busy=false
function change(p,qty){
  cart[p.id]=Math.min(qty,p.stock,99)
  if(cart[p.id]<=0)delete cart[p.id]
  render()
}
function catalog(){
  const list=$('#products')
  list.replaceChildren()
  const query=$('#search').value.trim().toLowerCase()
  for(const p of products){
    if(!(p.name+' '+p.description).toLowerCase().includes(query))continue
    const card=node('article','')
    const img=node('img','')
    img.alt=''
    const fallback=()=>{img.onerror=null;img.src='inyector.svg';img.className='symbol'}
    if(p.image){img.onerror=fallback;img.src=p.image}else fallback()
    const qty=cart[p.id]||0
    const btn=action(!p.stock?'Agotado':qty?'Agregar otro':'Agregar al carrito',()=>change(p,qty+1))
    btn.disabled=busy||qty>=Math.min(p.stock,99)
    card.append(img,node('h3',p.name),node('p',p.description),node('strong',money(p.price)+' MXN'),node('p',p.stock+' disponibles'),btn)
    list.append(card)
  }
  if(!list.children.length)list.append(node('p',query?'No encontramos coincidencias.':'Aún no hay productos publicados.'))
}
function render(){
  catalog()
  const items=$('#items')
  items.replaceChildren()
  let total=0,count=0
  for(const p of products){
    const qty=cart[p.id]
    if(!qty)continue
    count+=qty
    total+=qty*p.price
    const line=node('div',p.name,'line')
    const row=node('div','','row')
    const minus=action('−',()=>change(p,qty-1))
    const plus=action('+',()=>change(p,qty+1))
    minus.setAttribute('aria-label','Quitar una unidad de '+p.name)
    plus.setAttribute('aria-label','Agregar una unidad de '+p.name)
    minus.disabled=busy
    plus.disabled=busy||qty>=Math.min(p.stock,99)
    row.append(minus,node('span',qty),plus,node('strong',money(qty*p.price)))
    line.append(row)
    items.append(line)
  }
  if(!count)items.textContent='Tu carrito está vacío.'
  $('#count').textContent='Carrito ('+count+')'
  $('#address').disabled=$('#address').hidden=method.value!=='envio'
  $('#fee').textContent=money(count?shipping():0)
  $('#total').textContent=money(total+(count?shipping():0))
  pay.disabled=busy||!count
  pay.textContent=busy?'Procesando…':demo?'Probar pedido':'Solicitar instrucciones'
  localStorage.setItem(key,JSON.stringify(cart))
}
async function load(){
  const data=await api('catalog')
  products=data.products
  demo=data.demo
  key='cart-'+data.mode
  fee=data.shipping
  method.options[1].disabled=fee===null
  if(fee===null)method.value='recoger'
  seller=data.seller
  const contact=$('#seller')
  contact.replaceChildren(node('strong',seller.name))
  if(seller.phone)contact.append(chat('Consultar por WhatsApp','Quiero confirmar mi pedido antes de comprar.'))
  if(seller.email)contact.append(node('p',seller.email))
  if(demo)contact.append(node('p','Prueba local. Puedes marcar la confirmación para ver un ejemplo del correo.'))
  $('#mode').hidden=!demo
  const saved=JSON.parse(localStorage.getItem(key)||'{}')
  cart={}
  for(const p of products){
    if(Number.isInteger(saved[p.id])&&saved[p.id]>0&&p.stock)cart[p.id]=Math.min(saved[p.id],p.stock,99)
  }
  render()
}
$('#search').oninput=catalog
form.onsubmit=async event=>{
  event.preventDefault()
  if(busy)return
  busy=true
  render()
  $('#error').textContent=''
  try{
    const items=products.filter(p=>cart[p.id]).map(p=>({id:p.id,qty:cart[p.id],price:p.price}))
    const {email,...delivery}=Object.fromEntries(new FormData(form))
    delivery.method=method.value
    const result=await api('checkout',{email:email.trim(),items,delivery,shipping:shipping(),contacted:$('#contacted').checked})
    const receipt=$('#receipt')
    receipt.hidden=false
    receipt.replaceChildren(node('small','Pendiente de pago'),node('h2','Pedido '+result.number))
    if(demo){
      receipt.append(node('p','Vista previa del correo. No se envió ningún mensaje.'),node('pre',result.preview))
    }else{
      receipt.append(node('p',result.sent?'Revisa tu correo y la carpeta de spam. Antes de transferir, confirma los datos con el vendedor.':'El pedido quedó guardado, pero falló el envío del correo. Pide el reenvío al vendedor. No repitas el pedido.'))
      receipt.append(node('p',seller.name+' · '+seller.email+' · +'+seller.phone))
      receipt.append(chat(result.sent?'Enviar comprobante por WhatsApp':'Pedir reenvío por WhatsApp',
        (result.sent?'Quiero enviar el comprobante del pedido ':'Necesito las instrucciones del pedido ')+result.number))
      if(result.sent)receipt.append(node('p','Adjunta el comprobante en el chat antes de enviar.'))
    }
    cart={}
    localStorage.removeItem(key)
    form.reset()
    receipt.focus()
    receipt.scrollIntoView()
    await load()
  }catch(e){$('#error').textContent=e.message}
  busy=false
  render()
}
let seller
function chat(label,message){
  const link=node('a',label,'contact-link')
  link.href='https://wa.me/'+seller.phone+'?text='+encodeURIComponent('Hola, Laboratorio Diesel Martínez. '+message)
  link.target='_blank'
  link.rel='noopener noreferrer'
  return link
}
load().catch(e=>$('#notice').textContent=e.message)
