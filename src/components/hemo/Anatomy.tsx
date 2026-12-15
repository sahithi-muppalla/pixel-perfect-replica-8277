import { useId } from 'react';
import type { Site } from '@/lib/hemo/analysis';
import type { ScenarioId } from '@/lib/hemo/scenarios';

/** Illustrative anatomy, not a patient image or a trained segmentation output. */
export function Anatomy({ site, scenario, xray }: { site: Site; scenario: ScenarioId; xray: boolean }) {
  const id = useId().replace(/:/g, '');
  const eye = site === 'conjunctiva';
  return <svg role="img" aria-label={eye ? 'Layered lower eyelid and conjunctival capillary illustration' : 'Fingernail bed and vascular capillary illustration'} viewBox="0 0 400 260" className="anatomy size-full" data-scenario={scenario}>
    <defs>
      <linearGradient id={`${id}-skin`} x2="0.8" y2="1"><stop stopColor="var(--skin)"/><stop offset="1" stopColor="var(--skin-shadow)"/></linearGradient>
      <linearGradient id={`${id}-tissue`} x2="0" y2="1"><stop stopColor="var(--eye-white)"/><stop offset=".22" stopColor="var(--tissue)"/><stop offset="1" stopColor="var(--vessel)"/></linearGradient>
      <radialGradient id={`${id}-iris`}><stop stopColor="var(--pupil)"/><stop offset=".45" stopColor="var(--iris)"/><stop offset=".85" stopColor="var(--iris)"/><stop offset="1" stopColor="var(--pupil)"/></radialGradient>
      <radialGradient id={`${id}-perfusion`}><stop stopColor="var(--vascular)" stopOpacity=".85"/><stop offset=".45" stopColor="var(--warning)" stopOpacity=".65"/><stop offset="1" stopColor="var(--cyan)" stopOpacity=".1"/></radialGradient>
      <pattern id={`${id}-grid`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="var(--obsidian-border)" strokeWidth=".4" opacity=".4"/></pattern>
      <clipPath id={`${id}-clip`}>{eye ? <path d="M62 143 Q200 181 338 143 Q305 230 200 219 Q95 230 62 143Z"/> : <path d="M153 43 Q200 21 247 43 Q262 67 254 154 Q200 177 146 154 Q138 67 153 43Z"/>}</clipPath>
    </defs>
    <rect width="400" height="260" fill={`url(#${id}-grid)`}/>
    {eye ? <g>
      <path d="M30 120Q200 -2 370 120Q349 169 320 206Q200 250 80 206Q43 168 30 120Z" fill={`url(#${id}-skin)`}/>
      <path d="M44 124Q200 21 356 124Q200 193 44 124Z" fill="var(--eye-white)"/>
      <ellipse cx="200" cy="104" rx="50" ry="51" fill={`url(#${id}-iris)`}/>
      <circle cx="200" cy="104" r="21" fill="var(--pupil)"/><ellipse cx="185" cy="83" rx="10" ry="7" fill="var(--eye-white)" opacity=".8"/>
      {Array.from({length: 32}, (_,i) => {const a=i*Math.PI/16; return <path key={i} d={`M${200+Math.cos(a)*27} ${104+Math.sin(a)*27}L${200+Math.cos(a)*45} ${104+Math.sin(a)*45}`} stroke="var(--eye-white)" opacity=".13" strokeWidth="1.1"/>;})}
      <path d="M44 124Q200 21 356 124" fill="none" stroke="var(--skin-shadow)" strokeWidth="9"/>
      <path d="M62 143Q200 181 338 143Q305 230 200 219Q95 230 62 143Z" fill={`url(#${id}-tissue)`}/>
      <path d="M62 143Q200 181 338 143" fill="none" stroke="var(--tissue)" strokeWidth="5"/>
      <path d="M75 229Q200 260 325 229" fill="none" stroke="var(--skin-shadow)" strokeWidth="2" opacity=".8"/>
    </g> : <g>
      <path d="M134 260L128 103Q120 17 200 11Q280 17 272 103L266 260Z" fill={`url(#${id}-skin)`}/>
      <path d="M153 43Q200 21 247 43Q262 67 254 154Q200 177 146 154Q138 67 153 43Z" fill={`url(#${id}-tissue)`} stroke="var(--skin-shadow)" strokeWidth="3"/>
      <path d="M153 43Q200 21 247 43L249 63Q200 47 151 63Z" fill="var(--eye-white)" opacity=".8"/>
      <path d="M146 149Q200 130 254 149Q245 176 200 173Q155 176 146 149Z" fill="var(--eye-white)" opacity=".45"/>
      <path d="M146 190Q200 179 254 190M147 198Q200 187 253 198" fill="none" stroke="var(--skin-shadow)" opacity=".5"/>
      {scenario === 'C' && <path d="M163 65Q200 137 237 65Q230 144 200 148Q170 144 163 65Z" fill="var(--skin-shadow)" opacity=".22"/>}
    </g>}
    <g clipPath={`url(#${id}-clip)`} fill="none" stroke="var(--vessel)" strokeLinecap="round" opacity=".7">
      {Array.from({length: 18},(_,i)=> {const x=eye ? 67+i*16 : 149+i*6; const y=eye ? 172+(i%4)*6 : 78+(i%3)*12; return <g key={i}><path d={`M${x} ${y+65}Q${x-7} ${y+23} ${x+5} ${y}M${x+1} ${y+29}l-10 -16M${x+2} ${y+18}l11 -13`} strokeWidth={i%3===0?1.6:.7}/><path d={`M${x-4} ${y+48}l-13 -10M${x} ${y+38}l13 -15`} strokeWidth=".55"/></g>;})}
    </g>
    {xray && <g clipPath={`url(#${id}-clip)`}><rect width="400" height="260" fill="var(--cyan)" opacity=".19"/>{Array.from({length:12},(_,i)=><path key={i} d={`M0 ${i*24}L400 ${i*24-120}`} stroke="var(--cyan)" strokeWidth=".6" opacity=".7"/>)}</g>}
    {xray && <g clipPath={`url(#${id}-clip)`}>{[0,1,2].map(i=><ellipse key={i} cx={eye?125+i*80:180+i*20} cy={eye?185:95+i*20} rx={eye?70:35} ry="36" fill={`url(#${id}-perfusion)`}/>)}</g>}
    {xray && <rect x={eye?59:139} y={eye?140:28} width={eye?282:122} height={eye?88:151} fill="none" stroke="var(--cyan)" strokeWidth="1.4" strokeDasharray="4 3"/>}
    {xray && <path d={eye ? 'M62 143Q200 181 338 143Q305 230 200 219Q95 230 62 143Z' : 'M153 43Q200 21 247 43Q262 67 254 154Q200 177 146 154Q138 67 153 43Z'} fill="none" stroke="var(--cyan)" strokeWidth="1.8" strokeDasharray="5 3"/>}
    <g stroke="var(--cyan)" fill="none" strokeWidth="1" opacity=".65"><path d="M15 40V20H35M365 20H385V40M15 220V240H35M365 240H385V220"/></g>
    {scenario === 'D' && <g fill="var(--eye-white)"><ellipse cx={eye?155:190} cy={eye?170:95} rx="33" ry="18" opacity=".94"/><ellipse cx={eye?275:225} cy={eye?186:130} rx="18" ry="12" opacity=".88"/></g>}
  </svg>;
}
