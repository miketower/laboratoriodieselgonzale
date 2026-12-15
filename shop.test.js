import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {randomBytes,createHmac} from 'node:crypto'
import {once} from 'node:events'

for(const demo of [true,false])test(demo?'Pedidos locales y stock':'Mercado Pago simulado y confirmación firmada',async t=>{
  const key=randomBytes(32).toString('hex')
  Object.assign(process.env,{HOST:'127.0.0.1',PORT:'0',DATA_DIR:mkdtempSync(tmpdir()+'/martinez-'),ADMIN_TOKEN:key,
    NODE_ENV:'test',MP_MODE:demo?'demo':'sandbox',MP_ACCESS_TOKEN:key,MP_WEBHOOK_SECRET:key,PUBLIC_URL:'https://example.com'})
  const {server}=await import('./server.js?'+demo)
  t.after(()=>server.close())
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/api/'
  const http=global.fetch
  function post(path,data,headers={}){
    return http(base+path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)})
  }
  const auth={authorization:'Bearer '+key}
  const admin=async()=> (await post('admin',{},auth)).json()
  assert.equal((await post('admin',{})).status,401)
  const product={name:'Prueba',description:'Kit',image:'',stock:2,price:15000,active:true}
  assert.equal((await post('admin/product',product,auth)).status,200)
  const {id}=(await admin()).products.at(-1)
  const item={id,price:15000,qty:2}
  await post('admin/content',{hero:'Prueba',shipping:18000},auth)
  const delivery={method:'envio',name:'Prueba',phone:'8100000000',zip:'64000',district:'Centro',city:'Monterrey',street:'Calle',state:'NL'}
  assert.equal((await post('checkout',{items:[item],shipping:0,delivery,email:'cliente@example.com'})).status,409)
  const buy=(items=[item])=>post('checkout',{items,delivery,shipping:18000,email:'cliente@example.com'})
  assert.equal((await buy([{...item,price:1}])).status,409)
  assert.equal((await buy([item,item])).status,409)
  assert.equal((await admin()).products.at(-1).stock,2)
  let payment
  if(!demo){
    t.mock.method(global,'fetch',async()=>new Response('{}',{status:502}))
    assert.equal((await buy()).status,502)
    assert.equal((await admin()).products.at(-1).stock,2)
    t.mock.restoreAll()
    t.mock.method(global,'fetch',async(url,{body})=>{
      if(url.includes('/payments/'))return Response.json(payment)
      const pref=JSON.parse(body)
      assert.equal(pref.items[0].unit_price,150)
      assert.equal(pref.items[1].unit_price,180)
      return Response.json({id:'cs_test',sandbox_init_point:'https://sandbox.mercadopago.com.mx/test'})
    })
  }
  assert.equal((await buy()).status,200)
  assert.equal((await buy()).status,409)
  const order=(await admin()).orders[0]
  assert.equal(order.total,48000)
  assert.equal(order.status,demo?'simulado':'pendiente')
  if(!demo){
    payment={id:123,live_mode:false,external_reference:order.id,status:'approved',transaction_amount:480,currency_id:'MXN'}
    const path='webhook?data.id=123&type=payment'
    assert.equal((await post(path,{})).status,400)
    const time=Date.now()
    const sig=createHmac('sha256',key).update('id:123;request-id:abc;ts:'+time+';').digest('hex')
    const signed=()=>post(path,{}, {'x-signature':'ts='+time+',v1='+sig,'x-request-id':'abc'})
    payment.transaction_amount=1
    assert.equal((await signed()).status,400)
    payment.transaction_amount=480
    await signed()
    await signed()
    assert.equal((await admin()).orders[0].status,'pagado')
    assert.equal((await admin()).products.at(-1).stock,0)
  }
  assert.equal((await post('admin/deliver',{id:order.id},auth)).status,400)
  assert.equal((await post('admin/ship',{id:order.id,tracking:'Prueba 123'},auth)).status,200)
  assert.equal((await post('admin/deliver',{id:order.id},auth)).status,200)
  assert.equal((await admin()).orders[0].status,'entregado')
})
