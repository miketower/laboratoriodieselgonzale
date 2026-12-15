import {$,money,node,action,api} from './common.js'
const login=$('#login'), product=$('#product'), content=$('#content')
let token='', editing=null
async function request(route='',body={},message=''){
  try{
    const data=await api('admin'+route,body,token)
    login.hidden=true
    login.reset()
    $('#panel').hidden=false
    $('#mode').hidden=!data.demo
    if(data.mode==='sandbox'){
      $('#mode').hidden=false
      $('#mode').textContent='Mercado Pago · Pruebas'
    }
    if(!route||route==='/content'){
      $('#content textarea').value=data.hero
      $('#fee').value=data.shipping===null?'':data.shipping/100
    }
    if(route==='/product')product.reset()
    $('#notice').textContent=message
    const list=$('#list')
    list.replaceChildren()
    for(const p of data.products){
      const line=node('div',p.name+(p.active?'':' · Oculto'),'line')
      const row=node('div',money(p.price)+' · '+p.stock+' disponibles','row')
      row.append(action('Editar',()=>{
        editing=p
        $('#editor h2').textContent='Editar producto'
        product.elements.title.value=p.name
        for(const field of ['description','image','stock'])product.elements[field].value=p[field]
        product.elements.price.value=(p.price/100).toFixed(2)
        product.elements.active.checked=!!p.active
        $('#editor').scrollIntoView()
      }))
      line.append(row)
      list.append(line)
    }
    const orders=$('#orders')
    orders.replaceChildren()
    if(!data.orders.length)orders.textContent='Aún no hay pedidos.'
    for(const o of data.orders){
      const line=node('div','','line')
      line.append(node('strong',o.id.slice(0,8)+' · '+o.status+' · '+money(o.total)),
        node('p',new Date(o.created).toLocaleString('es-MX')+' · '+o.email),
        node('div',JSON.parse(o.items).map(i=>i.qty+' × '+i.name).join(', ')))
      const d=JSON.parse(o.delivery)
      const destination=d.method==='envio'?'Envío '+money(o.shipping)+' · '+[d.street,d.district,d.city,d.state,d.zip].join(', '):'Recoger en laboratorio'
      line.append(node('p',d.name+' · '+d.phone+' · '+destination),node('code',o.id))
      if(o.payment)line.append(node('p','Pago MP '+o.payment))
      if(o.status==='pendiente')line.append(action('Liberar reserva vencida',()=>{
        if(confirm('Verifica en Mercado Pago que no hay pagos aprobados o en proceso para esta referencia. ¿Cancelar la reserva y devolver las unidades?'))request('/release',{id:o.id},'Reserva liberada')
      }))
      if(d.tracking)line.append(node('p','Guía: '+d.tracking))
      const ready=['pagado','simulado'].includes(o.status)
      if(ready && d.method==='envio')line.append(action('Registrar envío',()=>{
        const tracking=prompt('Paquetería y número de guía')
        if(tracking)request('/ship',{id:o.id,tracking},'Envío registrado')
      }))
      if(o.status==='enviado'||(ready&&d.method==='recoger'))line.append(action('Marcar entregado',()=>{
        if(confirm('¿Confirmas la entrega del pedido '+o.id.slice(0,8)+'?'))request('/deliver',{id:o.id},'Entrega registrada')
      }))
      orders.append(line)
    }
  }catch(e){$('#notice').textContent=e.message}
}
login.onsubmit=async e=>{
  e.preventDefault()
  try{
    const result=await api('admin/login',{
      user:login.elements.user.value.trim(),password:$('#login input[type=password]').value
    })
    token=result.token
    await request()
  }catch(error){$('#notice').textContent=error.message}
}
$('#logout').onclick=async()=>{
  try{await api('admin/logout',{},token)}finally{location.reload()}
}
$('#reload').onclick=()=>request('/orders')
content.onsubmit=e=>{
  e.preventDefault()
  request('/content',{hero:$('#content textarea').value,shipping:$('#fee').value===''?null:Math.round(Number($('#fee').value)*100)},'Portada actualizada')
}
product.onreset=()=>{
  editing=null
  $('#editor h2').textContent='Nuevo producto'
}
product.onsubmit=async e=>{
  e.preventDefault()
  const fields=product.elements
  const submit=product.querySelector('button')
  submit.disabled=true
  await request('/product',{id:editing?.id,previousStock:editing?.stock,name:fields.title.value,
    description:fields.description.value,image:fields.image.value,stock:Number(fields.stock.value),
    price:Math.round(Number(fields.price.value)*100),active:fields.active.checked},'Producto guardado')
  submit.disabled=false
}
