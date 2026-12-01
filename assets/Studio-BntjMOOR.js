import{F as e,I as t,L as n,N as r,P as i,at as a,ht as o,it as s,ot as c}from"./index-C_GWNx31.js";import{l,o as u,x as d}from"./render-IwJ2ZvaY.js";import{r as f,t as p}from"./fonts-D0M58pgt.js";import{a as m,l as h,n as g,o as _,r as v,t as y}from"./art-CtdYL8cx.js";import{n as b,t as x}from"./ui-CBLaLLUK.js";var S=o(),C=`H Hydrogen 1.008 nonmetal Waterstof
He Helium 4.0026 noble
Li Lithium 6.94 alkali
Be Beryllium 9.0122 alkaline
B Boron 10.81 metalloid Boor
C Carbon 12.011 nonmetal Koolstof
N Nitrogen 14.007 nonmetal Stikstof
O Oxygen 15.999 nonmetal Zuurstof
F Fluorine 18.998 halogen Fluor
Ne Neon 20.180 noble
Na Sodium 22.990 alkali Natrium
Mg Magnesium 24.305 alkaline
Al Aluminium 26.982 post
Si Silicon 28.085 metalloid Silicium
P Phosphorus 30.974 nonmetal Fosfor
S Sulfur 32.06 nonmetal Zwavel
Cl Chlorine 35.45 halogen Chloor
Ar Argon 39.95 noble
K Potassium 39.098 alkali Kalium
Ca Calcium 40.078 alkaline
Sc Scandium 44.956 transition
Ti Titanium 47.867 transition Titaan
V Vanadium 50.942 transition
Cr Chromium 51.996 transition Chroom
Mn Manganese 54.938 transition Mangaan
Fe Iron 55.845 transition IJzer
Co Cobalt 58.933 transition Kobalt
Ni Nickel 58.693 transition Nikkel
Cu Copper 63.546 transition Koper
Zn Zinc 65.38 transition Zink
Ga Gallium 69.723 post
Ge Germanium 72.630 metalloid
As Arsenic 74.922 metalloid Arseen
Se Selenium 78.971 nonmetal Seleen
Br Bromine 79.904 halogen Broom
Kr Krypton 83.798 noble
Rb Rubidium 85.468 alkali
Sr Strontium 87.62 alkaline
Y Yttrium 88.906 transition
Zr Zirconium 91.224 transition Zirkonium
Nb Niobium 92.906 transition
Mo Molybdenum 95.95 transition Molybdeen
Tc Technetium [98] transition
Ru Ruthenium 101.07 transition
Rh Rhodium 102.91 transition
Pd Palladium 106.42 transition
Ag Silver 107.87 transition Zilver
Cd Cadmium 112.41 transition
In Indium 114.82 post
Sn Tin 118.71 post
Sb Antimony 121.76 metalloid Antimoon
Te Tellurium 127.60 metalloid Telluur
I Iodine 126.90 halogen Jood
Xe Xenon 131.29 noble
Cs Caesium 132.91 alkali Cesium
Ba Barium 137.33 alkaline
La Lanthanum 138.91 lanthanide Lanthaan
Ce Cerium 140.12 lanthanide
Pr Praseodymium 140.91 lanthanide
Nd Neodymium 144.24 lanthanide
Pm Promethium [145] lanthanide
Sm Samarium 150.36 lanthanide
Eu Europium 151.96 lanthanide
Gd Gadolinium 157.25 lanthanide
Tb Terbium 158.93 lanthanide
Dy Dysprosium 162.50 lanthanide
Ho Holmium 164.93 lanthanide
Er Erbium 167.26 lanthanide
Tm Thulium 168.93 lanthanide
Yb Ytterbium 173.05 lanthanide
Lu Lutetium 174.97 lanthanide
Hf Hafnium 178.49 transition
Ta Tantalum 180.95 transition Tantaal
W Tungsten 183.84 transition Wolfraam
Re Rhenium 186.21 transition Renium
Os Osmium 190.23 transition
Ir Iridium 192.22 transition
Pt Platinum 195.08 transition Platina
Au Gold 196.97 transition Goud
Hg Mercury 200.59 transition Kwik
Tl Thallium 204.38 post
Pb Lead 207.2 post Lood
Bi Bismuth 208.98 post Bismut
Po Polonium [209] post
At Astatine [210] halogen Astaat
Rn Radon [222] noble
Fr Francium [223] alkali
Ra Radium [226] alkaline
Ac Actinium [227] actinide
Th Thorium 232.04 actinide
Pa Protactinium 231.04 actinide
U Uranium 238.03 actinide Uraan
Np Neptunium [237] actinide
Pu Plutonium [244] actinide
Am Americium [243] actinide
Cm Curium [247] actinide
Bk Berkelium [247] actinide
Cf Californium [251] actinide
Es Einsteinium [252] actinide
Fm Fermium [257] actinide
Md Mendelevium [258] actinide
No Nobelium [259] actinide
Lr Lawrencium [266] actinide
Rf Rutherfordium [267] transition
Db Dubnium [268] transition
Sg Seaborgium [269] transition
Bh Bohrium [270] transition
Hs Hassium [269] transition
Mt Meitnerium [278] unknown
Ds Darmstadtium [281] unknown
Rg Roentgenium [282] unknown
Cn Copernicium [285] unknown
Nh Nihonium [286] unknown
Fl Flerovium [289] unknown
Mc Moscovium [290] unknown
Lv Livermorium [293] unknown
Ts Tennessine [294] unknown
Og Oganesson [294] unknown`.split(`
`).map((e,t)=>{let[n,r,i,a,o]=e.split(` `);return{n:t+1,symbol:n,name:r,nl:o??r,mass:i,family:a}}),w=new Map(C.map(e=>[e.symbol.toLowerCase(),e]));function T(e){return e.split(/\s+/).filter(Boolean).map(e=>{let t=e.normalize(`NFD`).replace(/[̀-ͯ]/g,``),n=t.toLowerCase(),r=n.length,i=Array(r+1).fill(1/0),a=Array(r+1).fill(null);i[0]=0;for(let e=0;e<r;e++)if(i[e]!==1/0){for(let t of[2,1]){let o=w.get(n.slice(e,e+t));o&&e+t<=r&&i[e]+1<i[e+t]&&(i[e+t]=i[e]+1,a[e+t]={from:e,tile:{element:o}})}i[e]+100<i[e+1]&&(i[e+1]=i[e]+100,a[e+1]={from:e,tile:{char:t[e]}})}let o=[];for(let e=r;e>0&&a[e];e=a[e].from)o.unshift(a[e].tile);return o})}var E=c(),D=`element-name`,O={en:{steps:{name:`Name`,text:`Words`,style:`Style`,tiles:`Tiles`},loading:`Balancing the equation…`,nameTitle:`The name`,nameLead:`A name, a word or two names, spelled with the symbols of the periodic table. Each word gets its own row. Letters no element has (like J and Q) get a plain tile.`,name:`Name or words`,namePh:`e.g. Nico`,made:e=>`Made of ${e} ${e===1?`element`:`elements`}`,plain:e=>`No element for: ${e}`,textLead:`An emptied field is left off the design.`,subtitlePh:`Born 3 June 2026`,line:`Detail line`,linePh:`e.g. Pure chemistry`,showNames:`List the element names`,tilesTitle:`The tiles`,fill:`Tiles`,outline:`Outline`,solid:`Solid`,family:`By family`,showNumber:`Atomic number`,showMass:`Atomic mass`,showName:`Element name`,gap:`Space between tiles`,round:`Rounded corners`},nl:{steps:{name:`Naam`,text:`Woorden`,style:`Stijl`,tiles:`Tegels`},loading:`De vergelijking kloppend maken…`,nameTitle:`De naam`,nameLead:`Een naam, een woord of twee namen, gespeld met de symbolen van het periodiek systeem. Elk woord krijgt een eigen rij. Letters zonder element (zoals J en Q) krijgen een gewone tegel.`,name:`Naam of woorden`,namePh:`bv. Nico`,made:e=>`Gemaakt van ${e} ${e===1?`element`:`elementen`}`,plain:e=>`Geen element voor: ${e}`,textLead:`Een leeggemaakt veld komt niet in het ontwerp.`,subtitlePh:`Geboren op 3 juni 2026`,line:`Detailregel`,linePh:`bv. Pure chemie`,showNames:`Namen van de elementen opsommen`,tilesTitle:`De tegels`,fill:`Tegels`,outline:`Omtrek`,solid:`Vol`,family:`Per familie`,showNumber:`Atoomnummer`,showMass:`Atoommassa`,showName:`Naam van het element`,gap:`Ruimte tussen tegels`,round:`Afgeronde hoeken`}},k=(e,t)=>e===`nonmetal`||e===`halogen`||e===`noble`?t.accent:e===`metalloid`||e===`lanthanide`||e===`actinide`||e===`unknown`?t.accent2:t.ink;function A(e,t,n,r,i){let a=r.palette,o=v(e,t,n,a.bg),s=g(e.width,e.height,r.poster),c=_(r.font),d=r.rows.length?r.rows:[[]],f=Math.max(1,...d.map(e=>e.length)),p=r.gap,h=Math.min(s.w/(f+p*(f-1)),s.h/(d.length+p*(d.length-1)),s.w/2.6),y=h*(1+p),b=s.y+(s.h-(d.length*y-h*p))/2;d.forEach((e,t)=>{let n=s.x+(s.w-(e.length*y-h*p))/2;e.forEach((e,i)=>{let s=n+i*y,d=b+t*y,f=r.round?h*.06:0,p=Math.max(1,h*.022);if(o.beginPath(),o.roundRect(s+p/2,d+p/2,h-p,h-p,f),`char`in e){o.setLineDash([h*.05,h*.04]),o.strokeStyle=l(a.ink,.5),o.lineWidth=p,o.stroke(),o.setLineDash([]),o.fillStyle=l(a.text,.6),o.font=`${c.titleWeight} ${h*.46}px ${c.title}`,o.textAlign=`center`,o.textBaseline=`middle`,o.fillText(e.char.toUpperCase(),s+h/2,d+h*.52);return}let m=e.element,g=r.fill!==`outline`,_=r.fill===`family`?k(m.family,a):a.ink,v=g?a.bg:a.ink;g?(o.fillStyle=_,o.fill()):(o.strokeStyle=a.ink,o.lineWidth=p*1.4,o.stroke()),o.fillStyle=v,o.textBaseline=`alphabetic`;let x=h*.09;r.showNumber&&(o.font=`600 ${h*.12}px ${c.body}`,o.textAlign=`left`,o.fillText(String(m.n),s+x,d+x+h*.1)),r.showMass&&(o.font=`400 ${h*.085}px ${c.body}`,o.textAlign=`right`,o.fillStyle=l(v,.85),o.fillText(m.mass,s+h-x,d+x+h*.08),o.fillStyle=v);let S=u(o,m.symbol,c.title,c.titleWeight,h*.5,h*.8);if(o.font=`${c.titleWeight} ${S}px ${c.title}`,o.textAlign=`center`,o.fillText(m.symbol,s+h/2,d+h*(r.showName?.64:.7)),r.showName){let e=(r.lang===`nl`?m.nl:m.name).toUpperCase(),t=u(o,e,c.body,600,h*.085,h-2*x,.12);o.font=`600 ${t}px ${c.body}`,o.fillStyle=l(v,.9);let n=[...e],i=n.map(e=>o.measureText(e).width),a=s+h/2-(i.reduce((e,t)=>e+t,0)+t*.12*(n.length-1))/2;o.textAlign=`left`,n.forEach((e,n)=>{o.fillText(e,a,d+h-x),a+=i[n]+t*.12})}})}),m(o,s,r,i)}function j(){let o=a(O),{lang:c}=s(),l=p(),{config:u,setConfig:m,loading:g,saving:_,error:v}=d(D,{name:`Nico`,titleText:null,subtitle:``,lineText:``,showNames:!0,layout:`poster`,frame:!1,theme:`paper`,font:`playfair`,colors:{},fill:`family`,showNumber:!0,showMass:!0,showName:!0,gap:.08,round:!1,paper:`a3`,dpi:300,presets:[]}),C=(e,t)=>m(n=>({...n,[e]:t})),w=(0,S.useMemo)(()=>T(u.name),[u.name]),k=(0,S.useMemo)(()=>w.flat().flatMap(e=>`element`in e?[e.element]:[]),[w]),j=(0,S.useMemo)(()=>w.flat().flatMap(e=>`char`in e?[e.char.toUpperCase()]:[]),[w]),M=(0,S.useMemo)(()=>k.map(e=>c===`nl`?e.nl:e.name).join(` · `),[k,c]),N=y[u.theme]??y.paper,P=(0,S.useMemo)(()=>({rows:w,lang:c,fill:u.fill,showNumber:u.showNumber,showMass:u.showMass,showName:u.showName,gap:u.gap,round:u.round,palette:{...N.palette,...u.colors},font:u.font,poster:u.layout===`poster`,frame:u.frame,title:u.titleText??``,subtitle:u.subtitle,lines:[u.lineText,u.showNames?M:``]}),[w,c,u,N,M]),F=(0,S.useCallback)((e,t,n,r)=>{A(e,t,n,P,r)},[P,l]),I=(0,S.useCallback)((e,t,n,r)=>{let i=y[e];A(t,n,r,{...P,palette:i.palette,font:i.font})},[P]),L=[{id:`name`,label:o.steps.name,content:(0,E.jsxs)(i,{children:[(0,E.jsxs)(`div`,{children:[(0,E.jsx)(`h2`,{className:`font-display text-3xl leading-none`,children:o.nameTitle}),(0,E.jsx)(`p`,{className:`mt-2 text-sm text-muted`,children:o.nameLead})]}),(0,E.jsx)(r,{label:o.name,children:(0,E.jsx)(`input`,{value:u.name,onChange:e=>C(`name`,e.target.value),placeholder:o.namePh,maxLength:40,className:`field font-display text-lg`})}),(0,E.jsxs)(`p`,{className:`-mt-2 text-xs text-muted`,children:[o.made(k.length),j.length>0&&(0,E.jsxs)(E.Fragment,{children:[` · `,(0,E.jsx)(`span`,{className:`text-rose-700`,children:o.plain([...new Set(j)].join(`, `))})]})]}),(0,E.jsx)(`p`,{className:`text-xs text-muted`,children:M})]})},{id:`text`,label:o.steps.text,content:(0,E.jsxs)(b,{config:u,setConfig:m,lead:o.textLead,autoTitle:``,subtitlePh:o.subtitlePh,children:[(0,E.jsx)(r,{label:o.line,children:(0,E.jsx)(`input`,{value:u.lineText,onChange:e=>C(`lineText`,e.target.value),placeholder:o.linePh,maxLength:80,className:`field`})}),(0,E.jsx)(n,{checked:u.showNames,onChange:e=>C(`showNames`,e),children:o.showNames})]})},{id:`style`,label:o.steps.style,content:(0,E.jsx)(x,{config:u,setConfig:m,palette:P.palette,drawThumb:I,colorKeys:[`bg`,`ink`,`accent`,`accent2`,`text`]})},{id:`tiles`,label:o.steps.tiles,content:(0,E.jsxs)(i,{children:[(0,E.jsx)(`h2`,{className:`font-display text-3xl leading-none`,children:o.tilesTitle}),(0,E.jsx)(r,{label:o.fill,children:(0,E.jsx)(e,{value:u.fill,onChange:e=>C(`fill`,e),options:[[`family`,o.family],[`solid`,o.solid],[`outline`,o.outline]]})}),(0,E.jsxs)(`div`,{className:`divide-y divide-line rounded-xl border border-line bg-white px-4`,children:[(0,E.jsx)(n,{checked:u.showNumber,onChange:e=>C(`showNumber`,e),children:o.showNumber}),(0,E.jsx)(n,{checked:u.showMass,onChange:e=>C(`showMass`,e),children:o.showMass}),(0,E.jsx)(n,{checked:u.showName,onChange:e=>C(`showName`,e),children:o.showName}),(0,E.jsx)(n,{checked:u.round,onChange:e=>C(`round`,e),children:o.round})]}),(0,E.jsx)(t,{label:o.gap,value:u.gap,min:0,max:.4,step:.01,onChange:e=>C(`gap`,e),format:e=>`${Math.round(e*100)}%`})]})}];return(0,E.jsx)(f,{appId:D,config:u,setConfig:m,loading:g,saving:_,error:v,steps:L,draw:w.length?F:null,loadingText:o.loading,background:P.palette.bg,momentKeys:[`name`,`titleText`,`subtitle`,`lineText`,`showNames`],fileName:`elements-${h(u.name,`name`)}`,pdfTitle:u.name||`Elements`,footer:k.map(e=>e.symbol).join(` · `)})}export{j as Studio};