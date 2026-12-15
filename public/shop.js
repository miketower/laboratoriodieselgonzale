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
  pay.textContent=busy?'Procesando…':demo?'Simular pedido':'Pagar con Mercado Pago'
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
  if(data.mode==='sandbox'){
    $('#mode').hidden=false
    $('#mode').textContent='Mercado Pago · Entorno de prueba'
  }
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
    const result=await api('checkout',{email:email.trim(),items,delivery,shipping:shipping()})
    if(result.url){location.assign(result.url);return}
    localStorage.removeItem(key)
    form.reset()
    $('#notice').textContent='Pedido de prueba '+result.id.slice(0,8)+' registrado. No se realizó ningún cobro.'
    scrollTo(0,0)
    await load()
  }catch(e){$('#error').textContent=e.message}
  busy=false
  render()
}
async function start(){
  await load()
  const params=new URLSearchParams(location.search)
  if(params.has('fallo')){
    $('#notice').textContent='Mercado Pago no confirmó el pago. Verifica su estado antes de volver a comprar.'
    return
  }
  const id=params.get('pedido')
  if(!/^[a-f0-9]{32}$/.test(id))return
  busy=true; render()
  for(let i=0;i<10;i++){
    const order=await api('order/'+id)
    if(!order.status){busy=false;render();return}
    if(['pagado','enviado','entregado'].includes(order.status)){
      $('#notice').textContent='Pago confirmado · Pedido '+id.slice(0,8)+' · '+money(order.total)
      localStorage.removeItem(key)
      history.replaceState(null,'',location.pathname)
      busy=false
      await load()
      return
    }
    if(order.status!=="pendiente"){busy=false;render();return}
    $('#notice').textContent='Esperando confirmación de Mercado Pago. No repitas el pago. Actualiza esta página para consultar el estado.'
    pay.disabled=true
    await new Promise(resolve=>setTimeout(resolve,2000))
  }
}
window.onpageshow=e=>{if(e.persisted)location.reload()}
start().catch(e=>$('#notice').textContent=e.message)
