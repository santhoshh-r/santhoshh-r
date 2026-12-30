import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const user = 'santjsx'
const dir = '.github/studio'
const get = async url => {
  const res = await fetch(url, {signal: AbortSignal.timeout(25000)})
  if (!res.ok) throw Error(url + ' returned ' + res.status)
  return res
}
const api = path => get('https://api.github.com/' + path).then(r => r.json())
const [profile, repos, commits, pulls, calendar, weather] = await Promise.all([
  api('users/'+user),
  api('users/'+user+'/repos?per_page=100&type=owner'),
  api('search/commits?q=author:'+user+'&sort=committer-date&order=desc&per_page=12'),
  api('search/issues?q=author:'+user+'+is:pr&per_page=1'),
  get('https://github.com/users/'+user+'/contributions').then(r => r.text()),
  get('https://api.open-meteo.com/v1/forecast?latitude=17.385&longitude=78.4867&current=temperature_2m,weather_code,is_day,cloud_cover,wind_speed_10m&timezone=Asia%2FKolkata').then(r => r.json())
])
for(let page=2; repos.length < profile.public_repos; page++){
  const more = await api('users/'+user+'/repos?per_page=100&type=owner&page='+page)
  if(!more.length) break
  repos.push(...more)
}
if(commits.incomplete_results || pulls.incomplete_results) throw Error('Incomplete GitHub search')
const avatar = await get(profile.avatar_url+'&s=120')
const portrait = 'data:'+avatar.headers.get('content-type')+';base64,'+Buffer.from(await avatar.arrayBuffer()).toString('base64')
const counts = new Map([...calendar.matchAll(/<tool-tip [^>]*for="(contribution-day-component-[^"]+)"[^>]*>(No|[\d,]+) contribution/g)].map(([,id,n])=>[id,Number(n.replaceAll(',',''))||0]))
const days = [...calendar.matchAll(/<td [^>]*data-date="([^"]+)"[^>]*id="([^"]+)"[^>]*data-level="(\d)"/g)]
  .map(([,date,id,level])=>({date,level,count:counts.get(id)})).sort((a,b)=>a.date.localeCompare(b.date))
if(days.length<365 || days.some(d=>d.count===undefined)) throw Error('Check GitHub calendar markup')
let best=0, streak=0, year=0
for(const d of days){
  if(d.date.slice(0,4)===days.at(-1).date.slice(0,4)) year+=d.count
  if(d.count) streak++
  else if(d!==days.at(-1)) streak=0
  best=Math.max(best,streak)
}
const stars = repos.reduce((a,r)=>a+r.stargazers_count,0)
const languages = [...new Set(repos.map(r=>r.language).filter(Boolean))]
console.log({best,streak,year,stars,languages,weather:weather.current,followers:profile.followers,bio:profile.bio})

const white='#ecf2f8', muted='#9ba5af', green='#31d353', panel='#161b22'
const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const rect=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`
const label=(x,y,s,size=6,color=white,bold=400,font='Arial,sans-serif')=>
  `<text x="${x}" y="${y}" font-family="${font}" font-weight="${bold}" font-size="${size}" fill="${color}">${esc(s)}</text>`
const mono=(x,y,s,size=5,color=muted)=>label(x,y,s,size,color,400,'Consolas,monospace')
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const files={}
const motion=`<style>
@media (prefers-reduced-motion:no-preference){
  .pulse{animation:pulse 3s ease-in-out infinite}
  @keyframes pulse{50%{opacity:.55}}
  .float{animation:float 4s ease-in-out infinite}
  @keyframes float{50%{transform:translateY(-1.8px)}}
  .shine{animation:shine 8s ease-in-out infinite}
  @keyframes shine{0%,70%,100%{opacity:0}85%{opacity:.8}}
}
</style>`
function svg(name,w,h,content,card=true){
  files[name]=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}">
${motion}
${card?`<rect x=".25" y=".25" width="${w-.5}" height="${h-.5}" rx="7" stroke="#242a33" stroke-width=".5" fill="${panel}"/>`:''}
${content}
</svg>`
}
// Five-column bitmap letters keep the pixel typography independent of installed fonts.
const alphabet={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
 E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110f',H:'1111111f111111',
 I:'1f04040404041f',J:'0101010111110e',K:'11121418141211',L:'1010101010101f',
 M:'111b1515111111',N:'11191915131311',O:'0e11111111110e',P:'1e11111e101010',
 Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
 U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',
 Y:'11110a04040404',Z:'1f01020408101f','>':'10080402040810',
 0:'0e11131519110e',1:'040c040404040e',2:'1e01010e10101f',3:'1e01010e01011e',
 4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204080808',
 8:'0e11110e11110e',9:'0e11110f01010e'
}
function pixels(x,y,str,k=1,color=green){
  let path=''
  for(const ch of str){
    alphabet[ch]?.match(/../g).forEach((row,j)=>{
      for(let i=0;i<5;i++) if(parseInt(row,16)&(16>>i)) path+=`M${x+i*k} ${y+j*k}h${k}v${k}h-${k}Z`
    })
    x+=6*k
  }
  return `<path fill="${color}" d="${path}"/>`
}

// Keep weather time separate from the device clock in the interactive view.
const {weather_code:code,temperature_2m:temp,is_day:day,cloud_cover:cover,wind_speed_10m:wind,time}=weather.current
if(![code,temp,day,cover,wind].every(Number.isFinite) || ![0,1].includes(day)
  || weather.utc_offset_seconds!==19800 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time)
  || Math.abs(Date.now()-Date.parse(time+'+05:30'))>3600000) throw Error('Invalid or stale Hyderabad weather')
const [date,clock]=time.split('T')
const condition=new Map([
  [[0],'Clear'],[[1],'Mainly clear'],[[2],'Partly cloudy'],[[3],'Overcast'],[[45,48],'Fog'],
  [[51,53,55,56,57],'Drizzle'],[[61,63,65,66,67],'Rain'],[[71,73,75,77,85,86],'Snow'],
  [[80,81,82],'Showers'],[[95,96,99],'Thunderstorm']
])
const skyLabel=[...condition].find(([codes])=>codes.includes(code))?.[1]
if(!skyLabel) throw Error('Unrecognized weather code')
const wet=code>=51 && skyLabel!=='Snow'
const path=(d,fill,extra='')=>`<path d="${d}" fill="${fill}" ${extra}/>`
const gradient=(id,a,b,horizontal=false)=>`<linearGradient id="${id}" x2="${horizontal?1:0}" y2="${horizontal?0:1}">
  <stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const glow=(id,color)=>`<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity=".46"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
const ellipse=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`
const defs=gradient('wall',day?'#29374b':'#192037','#101422',true)
  +gradient('sky',day?(code>=3?'#51667c':'#409ada'):'#101630',day?(code>=3?'#c4cdd3':'#ffe1b2'):'#725575')
  +gradient('oak','#ad7048','#67402e')+gradient('edge','#65402e','#352026')
  +gradient('floor','#50362e','#241c22')+gradient('metal','#d6dde5','#687186')
  +gradient('leather','#435065','#151d2c',true)+gradient('frame','#394459','#10141f')
  +glow('amber','#ffb859')+glow('light',day?'#9ddcff':'#7687ea')+glow('sun','#ffedaa')
const skyline=(base,color)=>repeat(16,i=>{
  const h=5+(i*17+base)%18
  return rect(17+i*7,base-h,8,h,color)+rect(19+i*7,base-h-2,4,2,color)
    +(!day?rect(19+i*7,base-h+3,2,1,'#ecb268'):'')
})
// Twin minarets and the central arch of Charminar, in the foreground.
const stone=day?'#475973':'#202138'
const minaret=x=>rect(x,60,5,36,stone)+rect(x-1,63,7,2,stone)+rect(x-1,70,7,2,stone)
  +rect(x-1,77,7,2,stone)+ellipse(x+2.5,59,3,3,stone)+rect(x+2,52,1,6,stone)
const clouds=repeat(Math.ceil(cover/16),i=>{
  const x=25+i*41%111,y=36+i*19%34
  return ellipse(x,y,16,2.4,'white')+ellipse(x+4,y-2,8,3.5,'white')
})
const drops=repeat(6,row=>repeat(10,i=>path(
  `M${22+i*37%108-row*6} ${row*21+i*13%21}l-2 7`,'none','stroke="#cdf0ff" stroke-width=".65"')))
const windowArt=ellipse(70,69,134,135,'url(#light)')+rect(12,18,113,101,'#101725',3)
  +rect(14,20,109,97,'#49576a',2)+`<g clip-path="url(#glass)">
  ${rect(18,24,101,89,'url(#sky)')}
  ${day&&code<=2?ellipse(93,43,31,31,'url(#sun)')+ellipse(93,43,7,7,'#fff5c9'):''}
  ${!day&&code<=2?repeat(17,i=>rect(21+i*23%97,28+i*41%34,.8,.8,white)):''}
  <g opacity="${day ? .55 : .15}" class="drift">${clouds}<g transform="translate(-111)">${clouds}</g><g transform="translate(-222)">${clouds}</g></g>
  ${skyline(97,day?'#8497a6':'#434260')+skyline(113,day?'#556d83':'#272947')}
  ${minaret(36)+minaret(57)+path('M40 95V76H58V95H55V87Q55 82 49 79Q43 82 43 87V95Z',stone)+rect(39,73,20,2,stone)}
  ${repeat(5,i=>rect(41+i*3.4,70,1.7,4,stone))}
  ${rect(18,93,101,20,'#101c30')+mono(23,101,'HYDERABAD   '+temp+'°C',6.25,white)+mono(23,109,skyLabel+' · '+wind+' km/h',5.35,'#b3d8f4')}
  ${rect(69,24,3,69,'#263247')+rect(18,49,101,2,'#263247')}
  <g clip-path="url(#outside)">${wet?`<g class="rain" opacity=".65">${drops}</g>`:''}
  ${[45,48].includes(code)?rect(18,24,101,69,'#dbe5eb88'):''}</g></g>
  ${rect(9,117,119,5,'url(#oak)',1)+rect(12,122,113,3,'#30212a')}`
const messages=commits.items.map(c=>c.repository.name+': '+c.commit.message.split('\n')[0])
if(!messages.length) throw Error('Missing commit history')
const lines=repeat(messages.length+7,i=>{
  const line=messages[i%messages.length]
  return mono(174,86+7*i,line.length>33?line.slice(0,32)+'…':line,4.55,'#83ebbd')
})
const laptop=ellipse(220,136,64,3,'#35232b')+rect(166,67,108,62,'url(#metal)',4)
  +rect(167,68,106,61,'#070e18',3)+ellipse(220,69.5,.8,.8,'#485669')
  +rect(171,71,98,54,'#081823',1)+rect(171,71,98,9,'#143036')
  +mono(174,77,'> git log --oneline',4.7,'#ccffe8')
  +`<g class="cursor">${rect(229,73,3,5,green)}</g>
  <g clip-path="url(#screen)"><g class="scroll">${lines}</g></g>`
  +path('M166 128H274L282 137H158Z','url(#metal)')+rect(158,137,124,2,'#525569',1)
  +repeat(3,j=>repeat(17,i=>rect(170+i*5.9-j,129+j*1.6,5,1.2,'#303849',.3)))
  +rect(207,134,26,2.5,'#929cae',.8)+rect(209,137,22,1,'#313949')
const books=languages.map((lang,i)=>{
  const w=48/languages.length,x=312+w*i,h=[23,19,25,22,24][i%5]
  return `<g><title>${esc(lang)}</title>${rect(x,72-h,w-.4,h,['#966dcc','#4e87bc','#26978e','#d46742','#efb757'][i%5],.6)+rect(x,75-h,w-.4,1,'#192337')+rect(x+1,73-h,.55,h-2,'#ffffff44')}</g>`
}).join('')
// The README records the build instant. Pages replaces these fields every second.
const builtAt=new Date()
const zone={timeZone:'Asia/Kolkata'}
const buildTime=builtAt.toLocaleTimeString('en-GB',{...zone,hourCycle:'h23',timeStyle:'medium'})
const buildDate=builtAt.toLocaleDateString('en-GB',{...zone,dateStyle:'medium'})
const digital=rect(365,43,58,29,'url(#frame)',3)+rect(367,45,54,25,'#09141b',2)
  +`<g id="shelf-clock" text-anchor="middle" font-family="monospace">
    <text id="clock-label" x="394" y="51" font-size="5" fill="#8db7bf">UPDATED · IST</text>
    <text id="clock-value" x="394" y="62" font-size="9.6" font-weight="bold" fill="#84ffe2">${buildTime}</text>
    <text id="clock-date" x="394" y="68" font-size="4.8" fill="#a3cfd4">${buildDate}</text>
  </g>`

const fur='#dc944f', cream='#ffe0ae', brown='#89492d', ink='#281e24'
const head=rect(371,152,14,16,fur)+rect(374,150,9,2,fur)
  +rect(367,154,7,12,brown)+rect(369,152,5,3,brown)+rect(369,166,4,2,brown)
  +rect(379,161,11,7,cream)+rect(387,160,5,4,ink)+rect(381,165,5,1,brown)
  +`<g class="blink">${rect(380,156,3,4,ink)+rect(381,156,1,1,white)}</g>
  <g class="pant">${rect(383,166,3,4,'#ff8891')}</g>`
const dog=`<g class="wag">${rect(344,165,10,4,fur)+rect(341,161,6,6,fur)+rect(339,156,5,7,cream)}</g>
<g class="breathe">${rect(350,163,26,12,fur)+rect(354,161,19,4,fur)+rect(368,167,10,8,cream)
+rect(370,164,9,3,'#e24b48')+rect(376,167,3,3,'#ffd967')}</g>
${rect(349,168,9,10,fur)+rect(353,175,10,3,cream)+rect(370,172,5,6,cream)+rect(376,173,5,5,cream)}
<g class="nod">${head}</g>`
const desk=ellipse(217,187,110,8,'#19141d88')
  +[124,303].map(x=>rect(x,142,10,45,'url(#edge)')+rect(x,143,2,43,'#a06240')+rect(x,184,10,4,'#191a26')).join('')
  +rect(132,145,172,9,'#452b26')+rect(139,146,51,19,'url(#edge)',1)+rect(157,151,15,2,'#211a21',1)
  +path('M127 127H311L322 140H116Z','url(#oak)')
  +rect(116,140,206,6,'url(#edge)',1)+rect(116,140,206,1,'#d59664')
  +repeat(13,i=>rect(123+i*14,141+i%4,10+i%6,.55,'#b67e5477'))
const lamp=ellipse(143,103,56,59,'url(#amber)')
  +ellipse(140,133,11,2,'#202434')+path('M140 132L128 107L145 88','none','stroke="#232739" stroke-width="3"')
  +ellipse(128,107,3,3,'#b28155')+path('M139 86L148 82L157 94L139 100Z','url(#frame)')
  +path('M139 99L157 93L176 133H134Z','#ffc06b29')+path('M139 99L157 93L158 95L140 101Z','#ffdc88')
const chair=ellipse(296,198,34,5,'#100f1988')+rect(292,164,6,25,'url(#metal)')+rect(291,177,8,12,'#1a202b')
  +path('M294 185L271 193H277L294 190V198H298V190L318 194H322L298 185Z','#121726')
  +[273,296,320].map((x,i)=>ellipse(x,i===1?199:195,4,3,'#10121d')).join('')
  +path('M304 160L314 119L322 120L314 164Z','#111524')
  +rect(267,155,51,12,'url(#leather)',6)+rect(269,157,45,2,'#586477',1)
  +path('M287 116Q285 110 294 109L318 107Q326 107 325 116L318 149Q316 155 308 155H291Q286 154 287 148Z','url(#leather)','stroke="#111828" stroke-width="2"')
  +path('M291 116Q304 113 320 113L315 145Q312 150 293 150Z','none','stroke="#708094" stroke-width=".65" stroke-dasharray="2 1"')
  +rect(271,144,4,14,'#141928')+rect(264,142,19,4,'url(#leather)',2)
  +rect(315,142,4,17,'#121725')+rect(308,140,17,4,'url(#leather)',2)
const plant=path('M59 166Q53 145 34 142Q37 159 59 166M60 168Q69 143 87 149Q81 164 60 168M60 161Q47 144 56 131Q68 143 60 161M60 159Q63 134 77 134Q76 150 60 159','#348b69')
  +path('M58 167V147M58 164L44 150M61 166L75 154','none','stroke="#78c180"')
  +path('M44 164H76L72 186H48Z','#af6347')+rect(42,162,36,6,'url(#oak)',1)
svg('room',436,222,`<defs>
${defs}
<clipPath id="room">${rect(0,0,436,222,'white',7)}</clipPath>
<clipPath id="glass">${rect(18,24,101,89,'white')}</clipPath>
<clipPath id="outside">${rect(18,24,101,69,'white')}</clipPath>
<clipPath id="screen">${rect(171,80,98,44,'white')}</clipPath>
</defs>
<style>@media (prefers-reduced-motion:no-preference){
.scroll{animation:scroll ${messages.length*2}s linear infinite}
@keyframes scroll{to{transform:translateY(-${messages.length*7}px)}}
.cursor{animation:pulse 1s steps(2) infinite}
.wag{transform-origin:353px 168px;animation:wag .65s ease-in-out infinite alternate}
@keyframes wag{from{transform:rotate(-37deg)}to{transform:rotate(27deg)}}
.breathe,.nod{animation:breath 2.6s ease-in-out infinite}
@keyframes breath{50%{transform:translateY(-1px)}}
.blink{animation:blink 4.8s infinite;transform-origin:381px 159px}
@keyframes blink{0%,91%,96%,100%{transform:scaleY(1)}94%{transform:scaleY(.2)}}
.pant{animation:pant .62s infinite alternate}
@keyframes pant{to{transform:translateY(1.6px)}}
.drift{animation:drift ${Math.max(15,600/(wind+1))}s linear infinite}
@keyframes drift{to{transform:translateX(111px)}}
.rain{animation:fall .55s linear infinite}
@keyframes fall{to{transform:translate(-6px,21px)}}
}</style>
<g clip-path="url(#room)">
${rect(0,0,436,222,'url(#wall)')+repeat(27,i=>rect(8+i*16,0,.55,176,'#ffffff09'))}
${rect(0,171,436,6,'#131825')+rect(0,177,436,45,'url(#floor)')}
${repeat(4,i=>rect(0,181+i*i*3,436,.75,'#1c151d'))}
${repeat(11,i=>path(`M${i*43} 177l${(i-5)*8} 45`,'none','stroke="#1c151d" stroke-width=".6"'))}
${windowArt}
${rect(139,18,161,30,'#0e1320',3)+rect(141,20,157,26,'#c99762',2)+rect(142,21,155,24,'#fae9ce',2)+pixels(149,27,'SANTHOSH REDDY',1.7,'#32252a')}
${books+digital+rect(307,72,121,4,'url(#oak)',1)+rect(309,76,117,3,'url(#edge)')}
${ellipse(58,187,27,4,'#17152288')+plant+desk+lamp+laptop+chair}
${ellipse(373,191,34,4,'#100d1999')}
<g transform="translate(5 13)">${dog}</g>
</g>`,false)

svg('about',436,114,`<g class="pulse">${pixels(18,20,'> ABOUT')}</g>`
  +label(18,52,'Santhosh Reddy',15,white,900,'Georgia,serif')
  +label(18,69,'Frontend Developer & Creative Builder. Building thoughtful web',7.7,'#b6bec6',600)
  +label(18,81,'& mobile interfaces with code and AI-assisted workflows...',7.7,'#b6bec6',600)
  +mono(18,94,`India · ${profile.followers} followers · ${repos.length} repositories · ★ ${stars} stars`,5.5)
  +rect(359,28,63,63,white)+rect(360.5,29.5,60,60,'#0d1117')
  +`<image x="362" y="31" width="57" height="57" href="${portrait}" style="image-rendering:pixelated"/>`)
const stats=[[commits.total_count,'COMMITS'],[pulls.total_count,'PULL REQS'],[stars,'STARS'],[best+'D','BEST STREAK']]
svg('stats',436,42,stats.map(([value,title],i)=>{
  const x=14+i*106
  return `<g class="float" style="animation-delay:-${i*.6}s">${pixels(x,9,String(value),2,white)}</g>`+pixels(x,28,title,1,muted)
}).join(''))
svg('projects',436,12,pixels(0,1,'> PROJECTS',1.45)+repeat(57,i=>
  rect(96+i*6,5,3,1,'#253040')+`<g class="shine" opacity="0" style="animation-delay:${i*.055-6}s">${rect(96+i*6,5,3,1,green)}</g>`),false)

const projects=[
  ['VoidFrame',['Narrative scrollytelling web','experience built with Next.js,','GSAP ScrollTrigger, and Lenis.'],'#173659','#3381d3'],
  ['Advocat',['Offline-first mobile legal','practice workspace for case files,','deadlines, and Indian legal codes.'],'#173659','#3381d3'],
  ['Line',['A native Android dialer with','custom contact posters and a','distinctive live call experience.'],'#4e3974','#ae7cff'],
  ['easyConnect',['Accessibility-first Android','communication app with photos,','facial cues and voice support.'],'#004d4c','#00c4b1']
]
const sprites=[
  ['001010','000111','110101','011011','001110','111101','000101','000111','001100','010000','100100'],
  ['001100','010011','100100','111010','001101','010111','101011','011010','100010','001010','010010'],
  ['111000','001100','010011','011000','001111','101001','110100','001111','011101','111111','001100'],
  ['100011','010010','101010','110011','011111','111101','001110','110011','101001','100111','011010']
]
const cards=projects.map(([name,desc,bg,fg],i)=>{
  const repo=repos.find(r=>r.name===name)
  const lang=repo.language
  const icon=lang==='TypeScript'?rect(156,69,8,8,'#3178c6')+label(157,76,'TS',5,panel,700)
    :lang==='Kotlin'?'<path d="M170 69h8l-4 4 4 4h-8Z" fill="#a371f7"/>'
    :'<path d="M175 69l5 1v7h-6l-3-4Z" fill="#00b4ab"/>'
  const art=sprites[i].map((row,y)=>repeat(11,x=>row[Math.min(x,10-x)]==='1'?rect(11+x*3.8,19+y*3.8,3.85,3.85,fg):'')).join('')
  svg(name,213,84,rect(7,15,50,50,bg,4)+`<g class="float" style="animation-delay:-${i*.75}s">${art}</g>`+label(65,21,name,7.5,white,800)
    +desc.map((line,j)=>label(65,34+j*9.5,line,6.5,muted)).join('')
    +mono(65,76,'☆ '+repo.stargazers_count,8,green)+icon+mono(205-lang.length*3.7,76,lang,5.8))
  return `<a href="${repo.html_url}"><img src="./.github/studio/${name}.svg" width="49%" alt="${name} — ${desc.join(' ')} (${lang})" /></a>`
})
const recent=days.slice(-(25*7+new Date(days.at(-1).date).getUTCDay()+1))
const graph=recent.map(({level},i)=>rect(18+Math.floor(i/7)*7.95,42+(i%7)*7.95,6.5,6.5,
  ['#1c232c','#0e4429','#006d32','#26a641','#39d353'][level])).join('')
const activity=[['CURRENT STREAK',streak+' days'],['BEST STREAK',best+' days'],['THIS YEAR',year.toLocaleString('en-US')]]
const wave=repeat(26,i=>`<g class="shine" opacity="0" style="animation-delay:${i*.12-6}s">${repeat(7,j=>rect(18+i*7.95,42+j*7.95,6.5,6.5,'#83ff982b'))}</g>`)
svg('activity',436,131,pixels(18,20,'> ACTIVITY')+graph+wave+activity.map(([title,value],i)=>
  mono(257,46+i*27.5,title,5.5)+label(257,59+i*27.5,value,10.5,white,900)).join(''))

// GitHub embeds the individual images without pointer events. The standalone
// SVG shares their artwork and supports hover and keyboard focus.
function section(name,x,y,url){
  const source=files[name]
  const [,w,h]=source.match(/viewBox="0 0 (\d+) (\d+)"/)
  // raw.githubusercontent.com blocks embedded bitmap images.
  const contents=source.slice(source.indexOf('>')+1,-6).replace(motion,'')
    .replace(/<image [^>]+\/>/,`<g transform="translate(365 39) scale(2) translate(-367 -150)">${head}</g>`)
  return `<g transform="translate(${x} ${y})"><a href="${url}" aria-label="${name}" tabindex="0">
    <g class="tile">${rect(0,0,w,h,'transparent')}${contents}
    <rect class="outline" width="${w}" height="${h}" rx="5" fill="none" stroke="${green}" opacity="0"/>
    </g></a></g>`
}
const github='https://github.com/'+user
files.interactive=`<svg xmlns="http://www.w3.org/2000/svg" data-weather="${date} ${clock}" width="936" height="1640" viewBox="0 0 468 820">
<title>Santhosh Reddy · Interactive Pixel Studio</title>
${motion}
<style>
a:hover .outline,a:focus .outline{opacity:1}
@media (prefers-reduced-motion:no-preference){
.tile,.outline{transition:transform .24s ease,opacity .24s ease}
a:hover .tile,a:focus .tile{transform:translateY(-3px)}
a:hover .scroll,a:focus .scroll{animation-play-state:paused}
a:hover .wag{animation-duration:.32s}
}
</style>
${rect(0,0,468,820,'#0d1117')}
${section('room',16,16,'https://santjsx.github.io/santjsx/')}
${mono(16,255,'Hover to pause the laptop feed · Select a project to open it',6)}
${section('about',16,268,github)}
${section('stats',16,394,github+'?tab=overview')}
${section('projects',16,452,github+'?tab=repositories')}
${projects.map(([name],i)=>section(name,16+i%2*223,480+Math.floor(i/2)*96,github+'/'+name)).join('')}
${section('activity',16,672,github+'?tab=overview')}
</svg>`

const markdown=readFileSync('readme.source.md','utf8').replace(/^\uFEFF/,'')
  .replace('{{weather}}', `Hyderabad · ${temp}°C · ${skyLabel} · ${date} at ${clock} IST`)
  .replace('{{stats}}',stats.map(a=>a.join(' ')).join(' · '))
  .replace('{{projects}}',cards.slice(0,2).join(' ')+'\n\n'+cards.slice(2).join(' '))
  .replace('{{activity}}','Last 26 weeks of activity. '+activity.map(a=>a.join(' ')).join(' · '))
mkdirSync(dir,{recursive:true})
for(const [name,data] of Object.entries(files)) writeFileSync(dir+'/'+name+'.svg',data.replace(/[ \t]+$/gm,''))
writeFileSync('README.md',markdown)
