import {$,money,node,action,api,productLink,readCart} from './common.js'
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
const pageSize=12
const params=new URLSearchParams(location.search)
let page=Number(params.get('pagina'))||1
$('#search').value=params.get('buscar')||''

function paginate(total){
  const pages=Math.ceil(total/pageSize)
  page=Math.max(1,Math.min(Math.trunc(page),pages))
  const start=(page-1)*pageSize
  const range=$('#range')
  range.textContent=total ? `Mostrando ${start+1}–${Math.min(start+pageSize,total)} de ${total}` : ''
  const pager=$('#pager')
  pager.replaceChildren()
  pager.hidden=pages<=1
  if(pager.hidden)return start

  function control(label,target){
    const button=action(label,()=>{
      page=target
      catalog()
      range.focus({preventScroll:true})
      $('#search').scrollIntoView({block:'start'})
    })
    button.disabled=target<1||target>pages
    if(target===page)button.setAttribute('aria-current','page')
    pager.append(button)
  }
  control('Anterior',page-1)
  let previous=0
  for(let i=1;i<=pages;i++){
    if(i!==1&&i!==pages&&Math.abs(i-page)>1)continue
    if(i>previous+1)pager.append(node('span','…'))
    control(String(i),i)
    previous=i
  }
  control('Siguiente',page+1)
  return start
}

function catalog(){
  const list=$('#products')
  list.replaceChildren()
  const query=$('#search').value.trim().toLowerCase()
  const matches=products.filter(p=>(p.name+' '+p.description).toLowerCase().includes(query))
  const start=paginate(matches.length)
  const url=new URL(location.href)
  if(page>1)url.searchParams.set('pagina',page)
  else url.searchParams.delete('pagina')
  if(query)url.searchParams.set('buscar',$('#search').value)
  else url.searchParams.delete('buscar')
  if(url.href!==location.href)history.replaceState(null,'',url)
  for(const p of matches.slice(start,start+pageSize)){
    const card=node('article','')
    const qty=cart[p.id]||0
    const btn=action(!p.stock?'Agotado':qty?'Agregar otro':'Agregar al carrito',()=>change(p,qty+1))
    btn.disabled=busy||qty>=Math.min(p.stock,99)
    card.append(productLink(p),node('p',p.description),node('strong',money(p.price)+' MXN'),node('p',p.stock+' disponibles'),btn)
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
  const pickup=$('#pickup')
  if(pickup)pickup.hidden=method.value!=='recoger'
  $('#address').disabled=$('#address').hidden=method.value!=='envio'
  $('#fee').textContent=money(count?shipping():0)
  $('#total').textContent=money(total+(count?shipping():0))
  pay.disabled=busy||!count
  pay.textContent=busy?'Procesando…':'Registrar pedido'
  localStorage.setItem(key,JSON.stringify(cart))
}
async function load(){
  const data=await api('catalog')
  products=data.products
  demo=data.demo
  $('#mail-info').hidden=demo
  key='cart-'+data.mode
  fee=data.shipping
  method.options[1].disabled=fee===null
  if(fee===null)method.value='recoger'
  seller=data.seller
  const contact=$('#seller')
  contact.replaceChildren(node('strong',seller.name))
  if(seller.phone)contact.append(chat('Consultar por WhatsApp','Quiero confirmar mi pedido antes de comprar.'))
  if(seller.email)contact.append(node('p',seller.email))
  cart=readCart(products,key)
  render()
}
$('#search').oninput=()=>{page=1;catalog()}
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
    receipt.replaceChildren(node('small',demo?'Pedido registrado':'Pendiente de pago'))
    if(demo){
      receipt.append(node('pre',result.preview))
      if(seller.phone)receipt.append(chat('Consultar pedido por WhatsApp','Quiero consultar el pedido '+result.number))
    }else{
      receipt.append(node('h2','Pedido '+result.number))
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

window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
