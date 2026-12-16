import {$,node,productLink,money,readCart} from './common.js'
const dialog = document.querySelector('dialog')
const form = document.querySelector('form')
const service = form.querySelector('select')
const result = document.querySelector('#resultado')
const message = result.querySelector('textarea')
const copy = document.querySelector('#copiar')

document.querySelectorAll('#servicios h3').forEach(title => service.add(new Option(title.textContent)))
document.querySelectorAll('nav button, .hero button, #servicios button, #cotizacion button, footer button').forEach(button => {
  button.onclick = () => {
    service.selectedIndex = 0
    const card = button.closest('article')
    if (card) service.value = card.querySelector('h3').textContent
    edit()
    dialog.showModal()
  }
})
function edit() {
  form.hidden = false
  result.hidden = true
  copy.textContent = 'Copiar mensaje'
}
document.querySelector('#cerrar').onclick = () => dialog.close()
document.querySelector('#editar').onclick = edit
form.onsubmit = event => {
  event.preventDefault()
  message.value = 'Hola, Laboratorio Diesel Martínez. Quisiera cotizar el servicio de ' + service.value +
    '.\nEquipo: ' + form.querySelector('input').value + '\nFalla: ' + form.querySelector('textarea').value
  form.hidden = true
  result.hidden = false
  copy.focus()
}
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(message.value)
    copy.textContent = '¡Copiado!'
  } catch {
    message.select()
    copy.textContent = 'Usa la opción Copiar de tu dispositivo'
  }
}

if (location.protocol.startsWith('http')) {
  fetch('api.php?route=catalog').then(r => r.ok ? r.json() : {}).then(data => {
    if (data.seller?.phone) {
      const link = document.querySelector('.whatsapp')
      link.href = 'https://wa.me/' + data.seller.phone + link.search
      link.title = 'Contactar al vendedor por WhatsApp'
      link.setAttribute('aria-label',link.title)
    }
    if (data.products?.length) {
      showShelf(data)
      const key='cart-'+data.mode
      const link=$('#home-cart')
      function syncCart(){
        const cart=readCart(data.products,key)
        const count=Object.values(cart).reduce((total,qty)=>total+qty,0)
        link.hidden=count===0
        link.textContent='Carrito ('+count+')'
      }
      syncCart()
      window.addEventListener('pageshow',syncCart)
      window.addEventListener('storage',event=>{
        if(event.key===key||event.key===null)syncCart()
      })
    }
    if (data.hero) document.querySelector('.hero p').textContent = data.hero
  }).catch(() => {}) // La portada también funciona en un servidor estático.
}

function showShelf({products,demo}){
  const shelf=$('#shelf')
  const selection=products.filter(p=>p.stock>0).slice(0,8)
  if(!selection.length)return
  if(demo)$('#store-label').textContent='Tienda · Demostración'
  for(const product of selection){
    const link=productLink(product)
    link.append(node('strong',money(product.price)+' MXN'),node('span','Ver detalle →'))
    shelf.append(link)
  }
  $('#destacados').hidden=false
  function update(){
    const end=selection.length===1?0:shelf.scrollWidth-shelf.clientWidth
    $('.shelf-controls').hidden=end<=1
    $('#prev').disabled=shelf.scrollLeft<=1
    $('#next').disabled=shelf.scrollLeft>=end-1
  }
  function move(direction){
    const step=shelf.children[1].offsetLeft-shelf.children[0].offsetLeft
    shelf.scrollBy({left:direction*step})
  }
  $('#prev').onclick=()=>move(-1)
  $('#next').onclick=()=>move(1)
  shelf.addEventListener('scroll',update)
  new ResizeObserver(update).observe(shelf)
  update()
}
