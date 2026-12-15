import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync, readFileSync, writeFileSync, existsSync} from 'node:fs'
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import {extname} from 'node:path'

const env=process.env
const port=Number(env.PORT||3000)
const dir=env.DATA_DIR||'data'
const mode=env.MP_MODE||'demo'
if(!['demo','sandbox','live'].includes(mode)) throw Error('MP_MODE inválido')
const demo=mode==='demo'
const origin=env.PUBLIC_URL||'http://localhost:'+port
if(!demo && (!env.MP_ACCESS_TOKEN || !env.MP_WEBHOOK_SECRET || !env.ADMIN_TOKEN || !/^https:\/\/[a-z0-9.-]+$/i.test(origin)))
  throw Error('Configura PUBLIC_URL HTTPS sin barra final, ADMIN_TOKEN, MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET')
if(mode!=='live' && env.NODE_ENV==='production') throw Error('Producción requiere MP_MODE=live')
mkdirSync(dir,{recursive:true,mode:0o700})
const keyFile=dir+'/admin.key'
if(!env.ADMIN_TOKEN && !existsSync(keyFile)) writeFileSync(keyFile,randomBytes(32).toString('hex'),{mode:0o600})
const token=env.ADMIN_TOKEN||readFileSync(keyFile,'utf8').trim()
if(token.length<32) throw Error('ADMIN_TOKEN requiere al menos 32 caracteres')
const db=new DatabaseSync(dir+'/martinez-'+mode+'.sqlite')
db.exec(`CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT,description TEXT,image TEXT,price INTEGER,stock INTEGER,active INTEGER);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,created TEXT,email TEXT,items TEXT,total INTEGER,status TEXT,session TEXT,delivery TEXT,shipping INTEGER,payment TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY,hero TEXT,shipping INTEGER);`)
const run=(sql,...args)=>db.prepare(sql).run(...args)
const get=(sql,...args)=>db.prepare(sql).get(...args)
const all=(sql,...args)=>db.prepare(sql).all(...args)
if(demo && !get('SELECT id FROM products LIMIT 1')){
  for(const row of [
    ['Inyector Common Rail','Verifica el código de tu inyector antes de comprar.',325000,4],
    ['Kit de sellos','Juego de sellos para el mantenimiento de inyectores.',45000,12],
    ['Filtro de combustible','Confirma la compatibilidad con tu motor.',68000,8]
  ]) run("INSERT INTO products(name,description,price,stock,image,active) VALUES(?,?,?,?,'',1)",...row)
}
function check(ok,msg='Datos inválidos',status=400){
  if(!ok) throw Object.assign(Error(msg),{status})
}
function equal(a,b){
  const x=Buffer.from(a), y=Buffer.from(b)
  return x.length===y.length && timingSafeEqual(x,y)
}
function transaction(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
}
function release(id){
  const o=get("SELECT * FROM orders WHERE id=? AND status='pendiente'",id)
  if(!o)return
  for(const p of JSON.parse(o.items))run('UPDATE products SET stock=stock+? WHERE id=?',p.qty,p.id)
  run("UPDATE orders SET status='cancelado' WHERE id=?",id)
}
function shippingFee(){
  return get('SELECT shipping FROM content')?.shipping ?? (demo?18000:null)
}
function reserve(body){
  const delivery=body.delivery
  check(delivery && ['envio','recoger'].includes(delivery.method),'Elige una forma de entrega')
  const shipping=delivery.method==='envio'?shippingFee():0
  check(shipping!==null && body.shipping===shipping,'Actualiza la tienda para consultar el costo del envío',409)
  const fields=['name','phone']
  if(delivery.method==='envio')fields.push('street','district','city','state','zip')
  const address={method:delivery.method}
  for(const field of fields){
    const value=delivery[field]
    check(typeof value==='string'&&value.trim()&&value.length<=150,'Completa los datos de entrega')
    address[field]=value.trim()
  }
  check(/^[0-9]{10}$/.test(address.phone),'Indica un teléfono de 10 dígitos')
  if(delivery.method==='envio')check(/^[0-9]{5}$/.test(address.zip),'Código postal inválido')
  check(typeof body.email==='string' && body.email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email),'Correo inválido')
  check(Array.isArray(body.items)&&body.items.length>0&&body.items.length<=50)
  let total=shipping
  const items=body.items.map(item=>{
    check(Number.isSafeInteger(item?.id)&&Number.isInteger(item.qty)&&item.qty>0&&item.qty<=99)
    const p=get('SELECT id,name,price,stock FROM products WHERE id=? AND active=1',item.id)
    check(p&&p.stock>=item.qty&&p.price===item.price,'Cambió el precio o la disponibilidad. Actualiza la tienda.',409)
    run('UPDATE products SET stock=stock-? WHERE id=?',item.qty,p.id)
    total+=p.price*item.qty
    return {id:p.id,name:p.name,price:p.price,qty:item.qty}
  })
  check(total<=99999999,'El importe excede el límite por pedido')
  const id=randomBytes(16).toString('hex')
  run('INSERT INTO orders VALUES(?,?,?,?,?,?,NULL,?,?,NULL)',id,new Date().toISOString(),body.email,JSON.stringify(items),total,demo?'simulado':'pendiente',JSON.stringify(address),shipping)
  return {id,items,shipping}
}
async function mercado(path,payload){
  const response=await fetch('https://api.mercadopago.com/'+path,{
    method:payload?'POST':'GET',
    headers:{Authorization:'Bearer '+env.MP_ACCESS_TOKEN,'Content-Type':'application/json'},
    body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(12000)
  })
  if(!response.ok)throw Error('Mercado Pago')
  return response.json()
}
async function checkout(body){
  const {id,items,shipping}=transaction(()=>reserve(body))
  if(demo)return {id}
  const back=origin+'/tienda.html?pedido='+id
  const products=items.map(p=>({id:String(p.id),title:p.name,quantity:p.qty,currency_id:'MXN',unit_price:p.price/100}))
  if(shipping)products.push({id:'envio',title:'Envío nacional',quantity:1,currency_id:'MXN',unit_price:shipping/100})
  const now=Date.now()
  try{
    const pref=await mercado('checkout/preferences',{
      items:products,external_reference:id,payer:{email:body.email},
      back_urls:{success:back,pending:back,failure:back+'&fallo=1'},
      auto_return:'approved',notification_url:origin+'/api/webhook?source_news=webhooks',
      expires:true,expiration_date_from:new Date(now-60000).toISOString(),
      expiration_date_to:new Date(now+3600000).toISOString()
    })
    const url=new URL(mode==='sandbox'?pref.sandbox_init_point:pref.init_point)
    if(!pref.id||url.protocol!=='https:'||!['www.mercadopago.com.mx','sandbox.mercadopago.com.mx','www.mercadopago.com','sandbox.mercadopago.com'].includes(url.hostname))throw Error()
    run('UPDATE orders SET session=? WHERE id=?',pref.id,id)
    return {url:url.href}
  }catch{
    transaction(()=>release(id))
    check(false,'No se pudo abrir Mercado Pago. Intenta de nuevo.',502)
  }
}
async function webhook(req){
  const paymentId=new URL(req.url,origin).searchParams.get('data.id')
  const requestId=req.headers['x-request-id']
  const parts=(req.headers['x-signature']||'').split(',').map(s=>s.trim())
  const ts=parts.find(x=>x.startsWith('ts='))?.slice(3)
  check(!demo && paymentId && /^\d+$/.test(paymentId) && requestId && ts)
  const manifest='id:'+paymentId+';request-id:'+requestId+';ts:'+ts+';'
  const signature=createHmac('sha256',env.MP_WEBHOOK_SECRET).update(manifest).digest('hex')
  check(parts.some(x=>equal(x,'v1='+signature)))
  // El pago se consulta directamente al proveedor. Nunca se confía en la URL de retorno.
  const payment=await mercado('v1/payments/'+paymentId)
  check(String(payment.id)===paymentId && payment.live_mode===(mode==='live'))
  if(!payment.external_reference)return
  const order=get('SELECT * FROM orders WHERE id=?',payment.external_reference)
  if(!order||!order.session)return
  check(payment.currency_id==='MXN'&&Math.round(payment.transaction_amount*100)===order.total)
  if(payment.status==='approved'&&order.status==='cancelado'){
    run("UPDATE orders SET status='revisar',payment=? WHERE id=?",paymentId,order.id)
  }else if(payment.status==='approved'&&order.status==='pendiente'){
    run("UPDATE orders SET status='pagado',payment=? WHERE id=? AND status='pendiente'",paymentId,order.id)
  }else if(['refunded','charged_back'].includes(payment.status)&&order.payment===paymentId){
    run("UPDATE orders SET status='revisar' WHERE id=?",order.id)
  }
}
function admin(path,b){
  if(path==='/api/admin/product'){
    check(typeof b.name==='string'&&b.name.trim()&&b.name.length<=100&&typeof b.description==='string'&&b.description.length<=500)
    check(typeof b.image==='string'&&(!b.image||/^https:\/\/[^\s]{1,1000}$/.test(b.image)),'Usa una URL HTTPS para la imagen')
    check(Number.isInteger(b.price)&&b.price>=1000&&b.price<=99999999&&Number.isInteger(b.stock)&&b.stock>=0&&b.stock<=100000)
    const args=[b.name.trim(),b.description,b.image,b.price,b.stock,Number(!!b.active)]
    if(b.id){
      check(run('UPDATE products SET name=?,description=?,image=?,price=?,stock=?,active=? WHERE id=? AND stock=?',...args,b.id,b.previousStock).changes,'El inventario cambió. Recarga el panel.',409)
    }else run('INSERT INTO products(name,description,image,price,stock,active) VALUES(?,?,?,?,?,?)',...args)
  }else if(path==='/api/admin/content'){
    check(typeof b.hero==='string'&&b.hero.length<=350)
    check(b.shipping===null||(Number.isInteger(b.shipping)&&b.shipping>=0&&b.shipping<=9999900))
    run('INSERT OR REPLACE INTO content VALUES(1,?,?)',b.hero.trim(),b.shipping)
  }else if(path==='/api/admin/release'){
    const order=get("SELECT created FROM orders WHERE id=? AND status='pendiente'",b.id)
    check(order&&Date.now()-Date.parse(order.created)>3600000,'Espera al vencimiento de la preferencia antes de liberar stock')
    transaction(()=>release(b.id))
  }else if(path==='/api/admin/ship'){
    check(typeof b.tracking==='string'&&b.tracking.trim()&&b.tracking.length<=160,'Escribe paquetería y guía')
    check(run("UPDATE orders SET status='enviado',delivery=json_set(delivery,'$.tracking',?) WHERE id=? AND json_extract(delivery,'$.method')='envio' AND status IN ('simulado','pagado')",b.tracking.trim(),b.id).changes)
  }else if(path==='/api/admin/deliver'){
    check(run("UPDATE orders SET status='entregado' WHERE id=? AND (status='enviado' OR (status IN ('pagado','simulado') AND json_extract(delivery,'$.method')='recoger'))",b.id).changes)
  }else check(path==='/api/admin'||path==='/api/admin/orders')
  return {demo,mode,shipping:shippingFee(),hero:get('SELECT hero FROM content')?.hero||'',products:all('SELECT * FROM products'),orders:all('SELECT * FROM orders ORDER BY created DESC')}
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.jpeg':'image/jpeg','.png':'image/png'}
export const server=createServer(async(req,res)=>{
  const send=data=>res.end(JSON.stringify(data))
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  try{
    const path=req.url.split('?')[0]
    if(req.method==='GET'){
      if(path==='/api/catalog')return send({demo,mode,shipping:shippingFee(),hero:get('SELECT hero FROM content')?.hero,products:all('SELECT * FROM products WHERE active=1')})
      if(/^\/api\/order\/[a-f0-9]{32}$/.test(path))return send(get('SELECT status,total FROM orders WHERE id=?',path.slice(11))||{})
      const file=path==='/'?'/index.html':path
      check(/^\/[\w.-]+$/.test(file)&&types[extname(file)]&&existsSync('public'+file),'Página no encontrada',404)
      const bytes=readFileSync('public'+file)
      res.setHeader('Content-Type',types[extname(file)])
      return res.end(bytes)
    }
    check(req.method==='POST'&&req.headers['content-type']?.startsWith('application/json'))
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;check(raw.length<100000)}
    if(path==='/api/webhook'){await webhook(req);return send({received:true})}
    const b=JSON.parse(raw)
    check(b&&typeof b==='object')
    if(path==='/api/checkout')return send(await checkout(b))
    check(equal(req.headers.authorization||'','Bearer '+token),'Acceso denegado',401)
    send(admin(path,b))
  }catch(e){
    res.statusCode=e.status||(e instanceof SyntaxError?400:500)
    send({error:e.status?e.message:'No se pudo procesar la solicitud'})
  }
}).listen(port,env.HOST||'127.0.0.1',()=>console.log('Tienda en puerto',port,'· Mercado Pago',mode))
