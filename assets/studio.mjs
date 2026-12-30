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
  get('https://api.open-meteo.com/v1/forecast?latitude=28.61&longitude=77.21&current=weather_code').then(r => r.json())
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
function svg(name,w,h,content,card=true){
  files[name]=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}">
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

const code=weather.current.weather_code
const sky=code>3?'#8092a6':['#599ada','#779bc3','#8092a6','#798798'][code]
const cloud=(x,y)=>rect(x,y,32,6,'white')+rect(x+5,y-4,14,4,'white')+rect(x+14,y-2,11,2,'white')
const windowArt=rect(16,24,103,84,'#0d1117')+rect(20,28,95,75,sky)
  +(code<=1?rect(83,36,13,13,'#ffe693'):'')
  +(code?cloud(50,40)+cloud(20,58)+cloud(20,75):'')
  +(code>=51?`<g clip-path="url(#glass)"><g class="rain">${repeat(42,i=>rect(21+i*37%93,12+i*19%92,1.6,6,'#bbdcff'))}</g></g>`:'')
  +rect(65,27,4,78,'#0d1117')+rect(18,63,99,4,'#0d1117')+rect(12,107,111,6,'#6b503a')
const messages=commits.items.map(c=>c.repository.name+': '+c.commit.message.split('\n')[0])
const lines=messages.concat(messages).map((s,i)=>mono(170,66+8*i,s.slice(0,45),4.6,'#66ef85')).join('')
const monitor=rect(163,55,118,72,'#393f49')+rect(168,60,108,62,'#0b1019')
  +`<g clip-path="url(#screen)"><g class="scroll">${lines}</g></g>`
  +rect(206,127,32,6,'#444956')+rect(191,131,58,3,'#484e5e')
const books=languages.map((lang,i)=>{
  const x=385-(i+1)*46/languages.length, h=[24,22,22,21,18][i%5],w=46/languages.length-0.6
  return `<g><title>${esc(lang)}</title>${rect(x,87-h,w,h,['#f2ca4b','#fe7329','#00af98','#3073bc','#a371f7'][i%5])}${rect(x,91-h,w,1.4,'#352c35')}</g>`
}).join('')
svg('room',436,222,`<defs>
<clipPath id="room">${rect(0,0,436,222,'white',7)}</clipPath>
<clipPath id="glass">${rect(20,28,95,75,'white')}</clipPath>
<clipPath id="screen">${rect(168,60,108,62,'white')}</clipPath>
</defs>
<style>@media (prefers-reduced-motion:no-preference){
.scroll{animation:scroll ${messages.length*2}s linear infinite}
@keyframes scroll{to{transform:translateY(-${messages.length*8}px)}}
.rain{animation:fall 1s linear infinite}
@keyframes fall{to{transform:translateY(16px)}}
}</style>
<g clip-path="url(#room)" shape-rendering="crispEdges">
${rect(0,0,436,222,'#1d2230')+repeat(14,i=>rect(i*32,0,16,175,'#202534'))}
${rect(0,174,436,48,'#503c30')+rect(0,178,436,44,'#392c24')}
${repeat(3,j=>repeat(6,i=>rect(i*91-45*(j%2),188+j*12,86,2,'#32261f')))}
${rect(123,20,180,26,'#0c0e16')+rect(126,22,175,22,'#f5ead6')+pixels(131,26,'SANTHOSH REDDY',2,'#30251b')}
${windowArt}
<circle cx="381" cy="31.5" r="14" stroke="#0b0e17" stroke-width="2" fill="#f6ebd7"/>
<path d="M371 28L381 32L387 27" fill="none" stroke="#30241b"/>
${books+rect(337,87,87,6,'#694a34')+rect(337,123,87,6,'#694a34')}
${rect(82,123,4,35,'#258a44')+rect(86,127,14,6,'#2ba24e')+rect(72,131,11,6,'#2ba24e')+rect(68,140,14,6,'#2ba24e')+rect(86,139,13,6,'#2ba24e')+rect(71,157,24,21,'#995b39')+rect(69,155,28,5,'#70402b')}
<path d="M139 74H163L182 131H123Z" fill="#ffdc70" opacity=".08"/>
${rect(147,76,4,55,'#45454a')+rect(139,67,26,10,'#f5cd58')+monitor}
${rect(131,131,182,8,'#6c4b32')+rect(131,139,182,4,'#4e3424')+rect(139,143,6,35,'#64432c')+rect(299,143,6,35,'#64432c')}
${rect(273,114,12,17,'#ded5c1')+rect(285,119,4,6,'#ded5c1')+rect(218,147,36,6,'#32363b')+rect(232,153,6,25,'#32363b')+rect(246,122,6,29,'#32363b')}
${rect(349,166,31,12,'#e7a254')+rect(373,158,11,12,'#eba458')+rect(377,158,4,3,'#62432d')+rect(383,164,2,2,'#372c28')+rect(353,170,20,2,'#bf793c')+rect(342,172,10,4,'#d78e43')+rect(337,173,6,4,'#d78e43')+pixels(395,131,'Z',1.4,'#505564')}
</g>`,false)


svg('about',436,114,pixels(18,20,'> ABOUT')
  +label(18,52,'Santhosh Reddy',15,white,900,'Georgia,serif')
  +label(18,69,'Frontend Developer & Creative Builder. Building thoughtful web',7.7,'#b6bec6',600)
  +label(18,81,'& mobile interfaces with code and AI-assisted workflows...',7.7,'#b6bec6',600)
  +mono(18,94,`India · ${profile.followers} followers · ${repos.length} repositories · ★ ${stars} stars`,5.5)
  +rect(359,28,63,63,white)+rect(360.5,29.5,60,60,'#0d1117')
  +`<image x="362" y="31" width="57" height="57" href="${portrait}" style="image-rendering:pixelated"/>`)
const stats=[[commits.total_count,'COMMITS'],[pulls.total_count,'PULL REQS'],[stars,'STARS'],[best+'D','BEST STREAK']]
svg('stats',436,42,stats.map(([value,title],i)=>{
  const x=14+i*106
  return pixels(x,9,String(value),2,white)+pixels(x,28,title,1,muted)
}).join(''))
svg('projects',436,12,pixels(0,1,'> PROJECTS',1.45)+repeat(57,i=>rect(96+i*6,5,3,.55,'#253040')),false)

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
  svg(name,213,84,rect(7,15,50,50,bg,4)+art+label(65,21,name,7.5,white,800)
    +desc.map((line,j)=>label(65,34+j*9.5,line,6.5,muted)).join('')
    +mono(65,76,'☆ '+repo.stargazers_count,8,green)+icon+mono(205-lang.length*3.7,76,lang,5.8))
  return `<a href="${repo.html_url}"><img src="./.github/studio/${name}.svg" width="49%" alt="${name} — ${desc.join(' ')} (${lang})" /></a>`
})
const recent=days.slice(-(25*7+new Date(days.at(-1).date).getUTCDay()+1))
const graph=recent.map(({level},i)=>rect(18+Math.floor(i/7)*7.95,42+(i%7)*7.95,6.5,6.5,
  ['#1c232c','#0e4429','#006d32','#26a641','#39d353'][level])).join('')
const activity=[['CURRENT STREAK',streak+' days'],['BEST STREAK',best+' days'],['THIS YEAR',year.toLocaleString('en-US')]]
svg('activity',436,131,pixels(18,20,'> ACTIVITY')+graph+activity.map(([title,value],i)=>
  mono(257,46+i*27.5,title,5.5)+label(257,59+i*27.5,value,10.5,white,900)).join(''))

const markdown=readFileSync('readme.source.md','utf8').replace(/^\uFEFF/,'')
  .replace('{{stats}}',stats.map(a=>a.join(' ')).join(' · '))
  .replace('{{projects}}',cards.slice(0,2).join(' ')+'\n\n'+cards.slice(2).join(' '))
  .replace('{{activity}}','Last 26 weeks of activity. '+activity.map(a=>a.join(' ')).join(' · '))
mkdirSync(dir,{recursive:true})
for(const [name,data] of Object.entries(files)) writeFileSync(dir+'/'+name+'.svg',data)
writeFileSync('README.md',markdown)
