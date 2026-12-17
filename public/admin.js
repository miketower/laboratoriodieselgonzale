import {$,money,node,action,api} from './common.js'
const login=$('#login'), product=$('#product'), content=$('#content')
let token='', editing=null
async function request(route='',body={},message=''){
  try{
    const data=await api('admin'+route,body,token)
    login.hidden=true
    login.reset()
    $('#panel').hidden=false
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
        for(const field of ['description','stock'])product.elements[field].value=p[field]
        product.elements.image.value=p.image.replace(/^demo\/(\d{2}\.jpg)$/, '$1')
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
      const number='DM-'+o.id.slice(0,12).toUpperCase()
      const line=node('div','','line')
      line.append(node('strong',number+' · '+(o.status==='simulado'?'registrado':o.status)+' · '+money(o.total)),
        node('p',new Date(o.created).toLocaleString('es-MX')+' · '+o.email),
        node('div',JSON.parse(o.items).map(i=>i.qty+' × '+i.name).join(', ')))
      const d=JSON.parse(o.delivery)
      const destination=d.method==='envio'?'Envío '+money(o.shipping)+' · '+[d.street,d.district,d.city,d.state,d.zip].join(', '):'Recoger en laboratorio'
      line.append(node('p',d.name+' · '+d.phone+' · '+destination),node('code',o.id))
      if(!data.demo){
        const resend=node('div','','row')
        for(const [recipient,label] of [['customer','cliente'],['seller','vendedor']]){
          const button=action('Reenviar al '+label,async ()=>{
            button.disabled=true
            await request('/resend',{id:o.id,recipient},'Correo enviado al '+label)
            button.disabled=false
          })
          resend.append(button)
        }
        line.append(resend)
      }
      if(o.status==='pendiente'){
        const controls=node('div','','row')
        controls.append(action('Confirmar transferencia',()=>{
          if(confirm('¿Ya verificaste el abono de '+money(o.total)+' en tu cuenta para '+number+'? El comprobante por sí solo no confirma el pago.'))request('/confirm',{id:o.id},'Transferencia confirmada')
        }))
        controls.append(action('Cancelar pedido',()=>{
          if(confirm('¿Cancelar '+number+' y devolver las unidades al inventario? Verifica antes que no haya un abono.'))request('/release',{id:o.id},'Pedido cancelado')
        }))
        line.append(controls)
      }
      if(d.tracking)line.append(node('p','Guía: '+d.tracking))
      const ready=['pagado','simulado'].includes(o.status)
      if(ready && d.method==='envio')line.append(action('Registrar envío',()=>{
        const tracking=prompt('Paquetería y número de guía')
        if(tracking)request('/ship',{id:o.id,tracking},'Envío registrado')
      }))
      if(o.status==='enviado'||(ready&&d.method==='recoger'))line.append(action('Marcar entregado',()=>{
        if(confirm('¿Confirmas la entrega del pedido '+number+'?'))request('/deliver',{id:o.id},'Entrega registrada')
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
  const image=fields.image.value.trim()
  await request('/product',{id:editing?.id,previousStock:editing?.stock,name:fields.title.value,
    description:fields.description.value,image:/^\d{2}\.jpg$/.test(image)?'demo/'+image:image,stock:Number(fields.stock.value),
    price:Math.round(Number(fields.price.value)*100),active:fields.active.checked},'Producto guardado')
  submit.disabled=false
}
