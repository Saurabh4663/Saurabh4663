import {writeFile} from 'node:fs/promises'

export function summarize(days) {
  if (days.length !== 365) throw Error('Incomplete calendar')
  let current = 0, best = 0, total = 0, active = 0
  for (const [i, day] of days.entries()) {
    const n = day.contributionCount
    if (!Number.isSafeInteger(n) || n < 0 ||
        (i && Date.parse(day.date) - Date.parse(days[i-1].date) !== 86400000))
      throw Error('Invalid contribution data')
    total += n
    if (n) { active++; current++ }
    else if (i < days.length - 1) current = 0 // Today is still in progress.
    best = Math.max(best, current)
  }
  return {current, best, total, active}
}

const dateLabel = date => new Date(date).toLocaleDateString('en-GB',
  {day:'numeric',month:'short',timeZone:'UTC'})
const label = (x,y,value,size=19,color='#bdcee8',weight=400,anchor='start') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${value}</text>`

export function render(days,repos) {
  const {current,best,total,active} = summarize(days)
  const last = days.at(-1).date
  const recent = days.slice(-30)
  const peak = Math.max(2,...recent.map(d=>d.contributionCount))
  const scale = Math.ceil(peak/2)*2
  const mint = '#86f5da', purple = '#b7a5ff'
  const stats = [['Public repos',repos],['Contributions',total],['Active days',active],
    ['Current streak',current],['Best streak',best]]
  const cards = stats.map(([title,n],i)=>{
    const x = 42+i*213
    return label(x,111,title,21)+label(x,161,n.toLocaleString('en-US'),41,i>=3?mint:'#f7fbff',700)
      +(i>=3?label(x+String(n).length*25+7,161,n===1?'day':'days',19,mint):'')
  }).join('\n')
  const x = i=>92+33*i
  const y = n=>382-120*n/scale
  const points = recent.map((d,i)=>x(i)+','+y(d.contributionCount)).join(' ')
  const grid = [0,scale/2,scale].map(n=>
    label(62,y(n)+6,n,17,'#bdcee8',400,'end')+
    `<path d="M76 ${y(n)}H1065" stroke="#324562"/>`).join('\n')
  const dots = recent.map(({date,contributionCount:n},i)=>
    `<circle cx="${x(i)}" cy="${y(n)}" r="${n?5:3}" fill="${n?mint:purple}"><title>${date} · ${n}</title></circle>`
    +([0,6,12,18,24,29].includes(i)?label(x(i),418,dateLabel(date),17,'#bdcee8',400,'middle'):'')).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 450" width="1120" height="450" role="img" aria-labelledby="title desc">
<title id="title">GitHub activity · ${last}</title>
<desc id="desc">${repos} public repositories. ${total} contributions on ${active} days over 365 days. Current streak ${current} days, best ${best} days. Last 30 days in order: ${recent.map(d=>d.contributionCount).join(', ')}.</desc>
<defs>
<linearGradient id="bg"><stop stop-color="#0b162a"/><stop offset="1" stop-color="#142741"/></linearGradient>
<linearGradient id="area" x2="0" y2="1"><stop stop-color="${purple}" stop-opacity=".42"/><stop offset="1" stop-color="${purple}" stop-opacity=".03"/></linearGradient>
</defs>
<rect width="1120" height="450" rx="22" fill="url(#bg)"/>
<g font-family="Segoe UI,Arial,sans-serif">
${label(42,52,'GitHub activity',29,'#f7fbff',700)}
${label(1075,51,'Last 365 days   ·   '+dateLabel(last)+' '+last.slice(0,4),20,mint,500,'end')}
${cards}
<path d="M42 193H1078" stroke="#324562"/>
${label(42,232,'Daily contributions',23,'#f7fbff',600)}
${label(1075,232,'Last 30 days',19,purple,500,'end')}
${grid}
<polygon points="92,382 ${points} 1049,382" fill="url(#area)"/>
<polyline points="${points}" stroke="${purple}" stroke-width="3" fill="none" stroke-linejoin="round"/>
${dots}
</g>
</svg>\n`
}

if (import.meta.main) {
  const query = `query($login:String!){
    user(login:$login){
      repositories(privacy:PUBLIC,ownerAffiliations:[OWNER]){totalCount}
      contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}
    }
  }`
  const response = await fetch('https://api.github.com/graphql',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.GH_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify({query,variables:{login:process.env.GITHUB_REPOSITORY_OWNER}})
  })
  if (!response.ok) throw Error('GitHub HTTP '+response.status)
  const {data,errors} = await response.json()
  if (errors) throw Error(JSON.stringify(errors))
  const weeks = data.user.contributionsCollection.contributionCalendar.weeks
  const days = weeks.flatMap(w=>w.contributionDays).filter(d=>d.date<=new Date().toISOString().slice(0,10)).slice(-365)
  const svg = render(days,data.user.repositories.totalCount)
  await writeFile('assets/activity.svg',svg)
}
