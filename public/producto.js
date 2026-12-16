import {$,api,money,productImage,readCart} from './common.js'

async function start(){
  const id=new URLSearchParams(location.search).get('id')
  const {products,mode,demo,shipping,seller}=await api('catalog')
  const product=products.find(p=>String(p.id)===id)
  if(!product)throw Error('Esta refacción no está disponible. Consulta el catálogo actualizado.')
  document.title=product.name+' | Laboratorio Diesel Martínez'
  $('#notice').textContent=''
  $('#mode').hidden=!demo
  const image=productImage(product)
  image.alt=product.name
  $('#photo').append(image)
  $('#name').textContent=product.name
  $('#price').textContent=money(product.price)+' MXN'
  $('#description').textContent=product.description
  $('#delivery').textContent='Recolección sin costo en Monterrey.'+
    (shipping===null?'':shipping?' Envío nacional por '+money(shipping)+' MXN.':' Envío nacional gratis.')
  if(seller.phone){
    $('#contact').href='https://wa.me/'+seller.phone+'?text='+encodeURIComponent('Hola, quisiera confirmar la compatibilidad de '+product.name)
    $('#contact').hidden=false
  }
  const key='cart-'+mode
  const quantity=$('#quantity')
  function refresh(){
    const cart=readCart(products,key)
    const count=Object.values(cart).reduce((a,b)=>a+b,0)
    $('#count').textContent='Carrito ('+count+')'
    const current=cart[id]||0
    const max=Math.min(product.stock,99)-current
    $('#stock').textContent=product.stock?product.stock+' disponibles · '+current+' en tu carrito':'Agotado'
    $('#add').hidden=max===0
    quantity.max=max
    quantity.value=1
    return cart
  }
  $('#add').onsubmit=event=>{
    event.preventDefault()
    const amount=quantity.valueAsNumber
    const cart=refresh()
    if(amount>Number(quantity.max)){
      $('#feedback').textContent='La cantidad disponible cambió. Revisa tu carrito.'
      return
    }
    cart[id]=(cart[id]||0)+amount
    localStorage.setItem(key,JSON.stringify(cart))
    refresh()
    $('#feedback').textContent='Producto agregado al carrito.'
  }
  window.addEventListener('storage',refresh)
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  refresh()
  $('#detail').hidden=false
}
start().catch(e=>$('#notice').textContent=e.message)
