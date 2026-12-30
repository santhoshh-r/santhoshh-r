const zone = { timeZone: 'Asia/Kolkata' }
const time = new Intl.DateTimeFormat('en-GB', {
  ...zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit'
})
const date = new Intl.DateTimeFormat('en-GB', {
  ...zone, day: '2-digit', month: 'short', year: 'numeric'
})
const main = document.querySelector('main')
let timer, previous
function tick() {
  clearTimeout(timer)
  const now = new Date()
  const clock = main.querySelector('#clock-value')
  if (clock) {
    clock.textContent = time.format(now)
    main.querySelector('#clock-date').textContent = date.format(now)
  }
  timer = setTimeout(tick, 1000 - now.getMilliseconds())
}

// Read the same generated artwork as the README even after Actions commits
// that do not trigger a new Pages build.
async function refresh(local = false) {
  try {
    const url = local ? './fallback.svg' : 'https://raw.githubusercontent.com/santjsx/santjsx/main/.github/studio/interactive.svg'
    const response = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(10000)})
    if (!response.ok) throw Error(response.status)
    const source = await response.text()
    if (source === previous || (local && previous)) return
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
    if (svg.localName !== 'svg' || !svg.querySelector('#clock-value')) throw Error('Invalid studio')
    svg.querySelector('#clock-label').textContent = 'HYDERABAD · IST'
    svg.querySelector('a').setAttribute('href', 'https://santhoshh.xyz/')
    main.replaceChildren(svg)
    tick()
    document.querySelector('#weather-time').textContent = '· ' + svg.getAttribute('data-weather') + ' IST'
    previous = source
  } catch (error) {
    if (!previous && local) main.querySelector('p').textContent = 'Studio unavailable. Retrying in one minute.'
    console.error(error)
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { tick(); refresh() }
})
refresh(true)
refresh()
setInterval(() => { if (!document.hidden) refresh() }, 60000)
