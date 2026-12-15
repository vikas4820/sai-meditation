const $ = selector => document.querySelector(selector)
const form = $('form'), place = $('#place'), choices = $('#choices')
const unknown = $('#unknown'), hour = $('#hour'), minute = $('#minute')
for (const [select,count,value] of [[hour,24,14],[minute,60,30]]) {
  for (let i=0;i<count;i++) select.add(new Option(String(i).padStart(2,'0')))
  select.selectedIndex = value
}
let cityId, revision = 0
$('#dob').max = new Date().getFullYear() + '-12-31'
unknown.onchange = () => { hour.disabled = minute.disabled = unknown.checked }
form.oninput = () => {
  revision++
  $('#results').hidden = true
  $('#status').textContent = ''
  document.querySelectorAll('em').forEach(el => el.textContent = '')
}
place.oninput = async () => {
  cityId = null
  choices.replaceChildren()
  const query = place.value.trim()
  if (query.length < 2) return
  try {
    const cities = await (await fetch('/api/places?q=' + encodeURIComponent(query))).json()
    if (place.value.trim() !== query || cityId) return
    choices.replaceChildren()
    if (!cities.length) $('#placeErr').textContent = 'No matches. Try a nearby city.'
    for (const city of cities) {
      const option = document.createElement('button')
      option.type = 'button'
      option.textContent = city.name + ' · ' + city.lat + ', ' + city.lon
      option.onclick = () => {
        cityId = city.id
        place.value = city.name
        choices.replaceChildren()
        $('#placeErr').textContent = ''
      }
      choices.append(option)
    }
  } catch { $('#placeErr').textContent = 'City lookup failed. Try again.' }
}
document.addEventListener('click', e => {
  if (!place.parentElement.contains(e.target)) choices.replaceChildren()
})
form.onsubmit = async event => {
  event.preventDefault()
  const current = ++revision
  choices.replaceChildren()
  $('#status').textContent = ''
  for (const input of form.querySelectorAll('input[required]')) {
    $('#' + input.id + 'Err').textContent = input.validationMessage
  }
  if (!form.checkValidity()) return
  try {
    const response = await fetch('/api/chart', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({dob:$('#dob').value,tob:hour.value + ':' + minute.value,unknown:unknown.checked,place:cityId || place.value})
    })
    const data = await response.json()
    if (current !== revision) return
    if (!response.ok) {
      $(data.field ? '#' + data.field + 'Err' : '#status').textContent = data.error
      return
    }
    render(data)
  } catch { $('#status').textContent = 'Unable to load chart. Please try again.' }
}

function draw({houses, planets, ascendant}) {
  const cells = [1,2,3,7,11,15,14,13,12,8,4,0]
  const rays = Array.from({length:24}, (_,i) =>
    `<path transform="rotate(${i*15})" d="M-4 -27 Q0 -${i%2?55:78} 4 -27 Z"/>`).join('')
  $('#wheel').innerHTML = `
    <g transform="translate(240 205)" fill="#bf8335">${rays}
      <circle r="23"/><circle r="19" fill="none" stroke="#fff3cc"/>
    </g>
    <text x="240" y="290" style="font:26px Georgia">${ascendant.sign} rising</text>
    <text x="240" y="320">Lahiri · Whole sign</text>` +
    houses.map(h => {
      const cell = cells[h.cusp/30]
      const labels = planets.filter(p => p.house === h.number)
        .map(p => p.name.slice(0,2) + (p.retrograde?'℞':''))
      if (h.number === 1) labels.unshift('Asc')
      const rows = []
      while (labels.length) rows.push(labels.splice(0,3).join(' '))
      return `<g transform="translate(${cell%4*120} ${Math.floor(cell/4)*120})">
        <rect x="2" y="2" width="116" height="116" rx="8" fill="${h.number===1?'#f7e3c2':'#fffaf2'}" stroke="#dbbd90"/>
        <text x="60" y="26" style="font:18px Georgia">${h.sign}</text>
        <text x="60" y="45" fill="#906133">H${h.number}</text>
        ${rows.map((r,i)=>`<text font-weight="600" x="60" y="${83-(rows.length-1)*10+i*20}">${r}</text>`).join('')}
      </g>`
    }).join('')
}

function render(data) {
  const {place, ascendant, mc, planets, ingredients} = data
  $('#location').textContent = place.name + ' · ' + data.dob + ' · ' + data.tob + (data.unknown?' (estimated)':'')
  $('#stamp').textContent = place.timezone + ' · ' + data.utc.slice(0,16).replace('T',' ') + ' UTC'
  const position = p => p.sign + ' ' + p.degree.toFixed(2) + '°'
  $('#angles').innerHTML = `<span>Ascendant · ${position(ascendant)}</span><span>MC · ${position(mc)}</span>`
  draw(data)
  $('tbody').replaceChildren()
  for (const p of planets) {
    const row = $('tbody').insertRow()
    row.innerHTML = `<td><button>${p.name}</button></td><td>${p.sign}</td>
      <td>${p.degree.toFixed(2)}°</td><td>${p.house}</td><td>${p.nakshatra}</td><td>${p.retrograde?'℞':'–'}</td>`
    row.onclick = () => {
      $('.selected')?.classList.remove('selected')
      row.classList.add('selected')
      $('#ingredient').innerHTML = '<small>SAMPLE INGREDIENT · SELECT A PLANET</small>'
      $('#ingredient').append(p.name + ' · ' + (ingredients[p.name] || 'No ingredient assigned'))
    }
  }
  $('tbody tr').click()
  $('pre').textContent = JSON.stringify(data,null,2)
  $('#results').hidden = false
}
form.requestSubmit()
