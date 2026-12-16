const dialog = document.querySelector('dialog')
const form = document.querySelector('form')
const service = form.querySelector('select')
const result = document.querySelector('#resultado')
const message = result.querySelector('textarea')
const copy = document.querySelector('#copiar')

document.querySelectorAll('h3').forEach(title => service.add(new Option(title.textContent)))
document.querySelectorAll('nav button, main button, footer button').forEach(button => {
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
    if (data.hero) document.querySelector('.hero p').textContent = data.hero
  }).catch(() => {}) // La portada también funciona en un servidor estático.
}
