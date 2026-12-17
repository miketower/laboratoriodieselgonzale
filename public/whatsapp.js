// El botón y sus estilos se actualizan juntos, incluso con style.css en caché.
const styles=document.createElement('link')
styles.rel='stylesheet'
styles.href=new URL('whatsapp.css?v=5',import.meta.url).href
document.head.append(styles)
const chat=document.createElement('div')
chat.innerHTML=`
  <div class="wa-tip" hidden>
    <a target="_blank" rel="noopener noreferrer">¿Buscas una refacción o servicio? Escríbenos por WhatsApp.</a>
    <button type="button" aria-label="Cerrar invitación">×</button>
  </div>
  <a class="whatsapp" target="_blank" rel="noopener noreferrer" aria-label="Enviar mensaje por WhatsApp">
  <svg viewBox="0 0 32 32" width="36" height="36" aria-hidden="true">
    <path fill="none" stroke="white" stroke-width="2.4" d="M5 23a13 13 0 1 1 4.4 4.2L3 29Z"/>
    <path fill="white" d="M11 9q1-1 2 0l2 4q.2.6-1.6 2.3 1.6 3 4.7 4.2l1.7-2q.4-.5 1.2 0l3.3 1.7q.4 3.5-4 4.1C14 23 5 13 11 9Z"/>
  </svg>
</a>
`
const tip=chat.querySelector('.wa-tip')
const button=chat.querySelector('.whatsapp')
const timer=setTimeout(()=>{tip.hidden=false},3000)
function dismiss(){
  clearTimeout(timer)
  tip.hidden=true
}
for(const link of chat.querySelectorAll('a')){
  link.href='https://wa.me/528117648835?text='+encodeURIComponent('Hola, Laboratorio Diesel Martínez. Quisiera hacer una consulta.')
  link.onclick=dismiss
}
chat.querySelector('button').onclick=()=>{dismiss();button.focus()}
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!tip.hidden){
    if(tip.contains(document.activeElement))button.focus()
    dismiss()
  }
})
document.body.append(chat)
