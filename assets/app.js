'use strict';
(()=>{const E=DAH,$=id=>document.getElementById(id),root=document.documentElement,NS='http://www.w3.org/2000/svg';const fmt=new Intl.NumberFormat();const themes={obsidian:'Obsidian',neon:'Neon Grid',orbital:'Orbital Command',ghost:'Ghost Protocol',synth:'Synthwave'};const defaults={theme:'obsidian',appearance:'dark',effects:'balanced',timezone:'local'};let prefs={...defaults};try{const v=JSON.parse(localStorage.getItem('dah.appearance.v1')||'{}');for(const k of Object.keys(defaults))if(({theme:Object.keys(themes),appearance:['dark','light','system'],effects:['performance','balanced','cinematic'],timezone:['local','utc']}[k]).includes(v[k]))prefs[k]=v[k];}catch{}
let rows=[],report=null,tab='overview',focus=null,focusName='',cutoff=null,opts={ticket:true,incident:true,ip:false,temporal:false,physical:true,minutes:5},page=0,sort='desc',worker=null,generation=0,replayTimer=null,mapBox=null,graphBox=null,graphLevel='device',graphLimit=100,mapLimit=1000,demoMode=false,wall=false,renderTimer=null,loadTime=null;const f={search:'',severity:'',active:'',site:''};const content=$('content');
function el(tag,text,cls){const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function append(parent,...children){for(const c of children)if(c)parent.append(c);return parent;}
function button(text,fn,cls){const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
function svg(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
function svgRoot(w,h,label){return svg('svg',{viewBox:`0 0 ${w} ${h}`,class:'viz',role:'img','aria-label':label});}
function select(values,value,fn){const s=el('select');for(const [val,label] of values){const o=el('option',label);o.value=val;s.append(o);}s.value=value;s.addEventListener('change',()=>fn(s.value));return s;}
function label(text,control){control.setAttribute('aria-label',text);return append(el('label',text),control);}
function toggle(text,value,fn){const x=el('input');x.type='checkbox';x.checked=value;x.addEventListener('change',()=>fn(x.checked));return append(el('label',null,'toggle'),x,el('span',text));}
function note(t){return el('p',t,'note');}function pill(r){return el('span',r.severityRaw||r.severity,'pill '+r.severity);}
function time(t){if(t===null||!Number.isFinite(t))return 'Unknown time';return new Intl.DateTimeFormat(undefined,{dateStyle:'short',timeStyle:'medium',...(prefs.timezone==='utc'?{timeZone:'UTC'}:{})}).format(t)+(prefs.timezone==='utc'?' UTC':'');}
function short(t,n=26){return t.length>n?t.slice(0,n-1)+'…':t;}
function applyPrefs(save=false){root.dataset.theme=prefs.theme;root.dataset.appearance=prefs.appearance==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):prefs.appearance;root.dataset.effects=rows.length>3000?'performance':prefs.effects;document.title=`Device Alert Hub · ${themes[prefs.theme]}`;if(save)try{localStorage.setItem('dah.appearance.v1',JSON.stringify(prefs));}catch{} }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>applyPrefs());applyPrefs();
function visible(){return E.filter(rows,{...f,focus,cutoff});}function status(t){$('message').textContent=t;}
function panel(title,full=true){const p=el('section',null,'panel'),head=el('div',null,'panelhead');head.append(el('h2',title));if(full)head.append(button('⛶ Full screen',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await p.requestFullscreen();}catch{status('Fullscreen is unavailable in this browser.');}}));p.append(head);return p;}
function setTab(t){tab=t;page=0;for(const b of $('tabs').querySelectorAll('button')){if(b.dataset.tab===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}render();}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)setTab(b.dataset.tab);});
function stopReplay(){if(replayTimer!==null)clearInterval(replayTimer);replayTimer=null;}
function resetFilters(){graphBox=null;mapBox=null;Object.assign(f,{search:'',severity:'',active:'',site:''});focus=null;focusName='';cutoff=null;stopReplay();page=0;for(const k of ['search','severity','active','site'])$(k).value='';}
function syncOptions(){const idx=E.indexes(rows);for(const [id,values] of [['severity',[...new Set(rows.map(r=>r.severity))].sort().map(s=>[s,s])],['site',[...idx.sites].sort((a,b)=>a[1][0].site.localeCompare(b[1][0].site)).map(([k,rs])=>[k,rs[0].site])]]){const s=$(id);s.replaceChildren();const all=el('option',id==='site'?'All sites':'All');all.value='';s.append(all);for(const [k,v] of values){const o=el('option',v);o.value=k;s.append(o);}s.value=f[id];}}
function closeInspector(){$('inspector').hidden=true;$('inspector-content').replaceChildren();}
function clearRaw(){$('raw').value='';$('file').value='';$('input-error').textContent='';}
function invalidate(){generation++;if(worker){worker.terminate();worker=null;}$('submit').disabled=false;}
function wipe(){invalidate();stopReplay();rows=[];report=null;demoMode=false;loadTime=null;focus=null;focusName='';mapBox=null;graphBox=null;resetFilters();syncOptions();closeInspector();clearRaw();if($('input-dialog').open)$('input-dialog').close();applyPrefs();status('Snapshot cleared. No alerts loaded.');render();}
function accept(result,isDemo=false){rows=result.rows;report=result.report;demoMode=isDemo;loadTime=Date.now();resetFilters();syncOptions();mapBox=null;graphBox=null;closeInspector();clearRaw();if($('input-dialog').open)$('input-dialog').close();applyPrefs();status(`${isDemo?'Synthetic demo':'Snapshot loaded'} · ${fmt.format(rows.length)} accepted · ${report.duplicates} duplicates · ${report.invalid} invalid · ${report.conflicts} conflicting IDs · ${report.missing} incomplete${report.repaired?' · formatting repaired':''}`);render();}
function submitText(text){invalidate();const g=generation;$('submit').disabled=true;$('input-error').textContent='Validating locally…';function done(result){if(g!==generation)return;$('submit').disabled=false;if(worker){worker.terminate();worker=null;}if(result.ok)accept(result.result);else $('input-error').textContent=result.error;}
if(text.length>250000&&typeof Worker!=='undefined'&&location.protocol!=='file:'){try{worker=new Worker('assets/worker.js');worker.onmessage=e=>done(e.data);worker.onerror=()=>done({ok:false,error:'Local parser worker failed. Try a smaller snapshot.'});worker.postMessage(text);return;}catch{}}
try{done({ok:true,result:E.parse(text)});}catch(err){done({ok:false,error:err.message});}}
$('open-input').onclick=()=>{clearRaw();$('input-dialog').showModal();$('raw').focus();};$('close-input').onclick=$('cancel-input').onclick=()=>{invalidate();clearRaw();$('input-dialog').close();};$('input-dialog').addEventListener('cancel',()=>{invalidate();clearRaw();});$('submit').onclick=()=>submitText($('raw').value);$('file').onchange=async()=>{const file=$('file').files[0];if(!file)return;if(file.size>40_000_000){$('input-error').textContent='File exceeds 40 MB.';return;}const g=generation;try{const t=await file.text();if(g===generation&&$('input-dialog').open)$('raw').value=t;}catch{$('input-error').textContent='Unable to read local file.';}};$('clear').onclick=wipe;$('demo').onclick=()=>{invalidate();accept(E.parse(JSON.stringify(E.demo())),true);};$('close-inspector').onclick=closeInspector;$('wall').onclick=()=>{wall=!wall;document.body.classList.toggle('wallboard',wall);$('wall').textContent=wall?'Exit wallboard':'Wallboard';};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&wall&&!document.fullscreenElement){wall=false;document.body.classList.remove('wallboard');$('wall').textContent='Wallboard';}});
for(const k of ['search','severity','active','site'])$(k).addEventListener(k==='search'?'input':'change',()=>{f[k]=$(k).value;page=0;graphBox=null;mapBox=null;if(k==='search'){clearTimeout(renderTimer);renderTimer=setTimeout(render,100);}else render();});$('reset-filters').onclick=()=>{resetFilters();render();};$('unfocus').onclick=()=>{focus=null;focusName='';graphBox=null;mapBox=null;render();};
function focusOn(rs,name){focus=new Set(rs.map(r=>r.uid));focusName=name;page=0;graphBox=null;mapBox=null;render();}
function inspect(title,rs,r=null){const d=$('inspector-content');d.replaceChildren(el('h2',title),note(`${fmt.format(rs.length)} associated alert${rs.length===1?'':'s'}`));if(!r)d.append(button('Focus on these alerts',()=>focusOn(rs,title),'primary'));if(r){const kv=el('dl',null,'kv');for(const [k,v] of [['Alert ID',r.id],['Site',r.site],['Device',r.device],['Component',r.component],['Severity',r.severityRaw||'Unknown'],['Active',r.active===null?'Unknown':String(r.active)],['Status',r.status],['Created',time(r.created)],['Age at submission',r.created===null||loadTime===null?'Unknown':r.created>loadTime?'Timestamp is after submission':Math.floor((loadTime-r.created)/3600000)+'h '+Math.floor(((loadTime-r.created)%3600000)/60000)+'m'],['Updated',time(r.updated)],['Parent tickets',r.tickets.join(', ')||'None'],['IP addresses',r.ips.join(', ')||'None']])kv.append(el('dt',k),el('dd',v));d.append(kv,el('h3','Original JSON'),el('pre',JSON.stringify(r.raw,null,2)));}else{for(const a of rs.slice(0,100))d.append(append(el('div',null,'tree-row'),button(a.subject,()=>inspect(a.subject,[a],a)),pill(a)));if(rs.length>100)d.append(note('First 100 alerts shown. Use Focus and Alert Explorer for all records.'));}$('inspector').hidden=false;}
function metric(title,value){return append(el('div',null,'metric'),el('span',title,'label'),el('strong',fmt.format(value)));}
function empty(){const e=el('div',null,'empty');e.append(el('h2',rows.length?'No matching alerts':'Awaiting a snapshot'),note(rows.length?'Adjust filters or clear focus.':'Submit a JSON list or explore the synthetic demo. No alert data is stored.'),button(rows.length?'Reset filters':'Load synthetic demo',rows.length?()=>{resetFilters();render();}:()=>accept(E.parse(JSON.stringify(E.demo())),true),'primary'));return e;}
function legend(items){const l=el('div',null,'legend');for(const [k,name] of items)l.append(append(el('span',null,k),el('i',null,'swatch'),el('span',name)));return l;}
function bars(p,items,fn){const max=Math.max(1,...items.map(x=>x[1]));for(const [name,n,cl,rs] of items){const b=el('div',null,'barrow');b.append(fn?button(name,()=>fn(name,rs)):el('span',name));const track=el('div',null,'bartrack'),s=svg('svg',{viewBox:'0 0 100 8',preserveAspectRatio:'none','aria-hidden':'true'});s.append(svg('rect',{width:n/max*100,height:8,rx:2,fill:`var(--${cl||'accent'})`}));track.append(s);b.append(track,el('span',fmt.format(n)));p.append(b);}}
function overview(rs,idx,rels){if(!rs.length){content.append(empty());return;}const layout=el('div',null,'layout'),p=panel('Affected sites'),q=panel('Severity distribution');bars(p,[...idx.sites.values()].sort((a,b)=>b.length-a.length).slice(0,12).map(a=>[a[0].site,a.length,E.displaySeverity(a),a]),(n,a)=>inspect(n,a));const sm=E.group(rs,r=>r.severity);bars(q,['critical','error','warning','info','unknown'].filter(k=>sm.has(k)).map(k=>[k,sm.get(k).length,k,sm.get(k)]),(n,a)=>inspect(n,a));layout.append(p,q);content.append(layout);const mid=el('div',null,'layout');const t=panel('Event frequency');t.append(timelineChart(rs,false));const radar=panel('Impact radar');radar.append(radarChart(rs,idx),note('Counts of affected entities, not an impact or risk score.'));mid.append(t,radar);content.append(mid);const a=panel('Parent ticket explorer');ticketList(a,idx);content.append(a);const b=panel('Recent alerts');b.append(alertTable(rs.slice().sort((a,b)=>(b.created??-Infinity)-(a.created??-Infinity)).slice(0,12),false));content.append(b);}
function radarChart(rs,idx){const s=svgRoot(400,235,'Affected entity counts');const items=[['Sites',idx.sites.size,'ticket'],['Devices',idx.devices.size,'info'],['Components',idx.components.size,'accent'],['Alerts',rs.length,'error']];items.forEach(([name,num,c],i)=>{const radius=100-i*23;s.append(svg('circle',{cx:116,cy:117,r:radius,fill:'none',stroke:`var(--${c})`,'stroke-opacity':.65}),svg('circle',{cx:116,cy:117,r:radius,fill:`var(--${c})`,'fill-opacity':.025}));for(let j=0;j<Math.min(num,64);j++){const angle=j/Math.min(num,64)*Math.PI*2+i*.7;s.append(svg('circle',{cx:116+Math.cos(angle)*radius,cy:117+Math.sin(angle)*radius,r:2.6,fill:`var(--${c})`}));}s.append(svg('circle',{cx:245,cy:39+i*51,r:4,fill:`var(--${c})`}),svg('text',{x:258,y:38+i*51,class:'small'},name),svg('text',{x:258,y:57+i*51,class:'accent'},fmt.format(num)));});return s;}
function ticketList(p,idx){if(!idx.tickets.size){p.append(note('No parent ticket IDs in the current selection.'));return;}const sorted=[...idx.tickets].sort((a,b)=>b[1].length-a[1].length);for(const [k,rs] of sorted.slice(0,100)){const r=el('div',null,'tree-row');r.append(button(k,()=>inspect('Parent ticket '+k,rs)),el('span',`${rs.length} alerts · ${E.indexes(rs).sites.size} sites`,'muted'));p.append(r);}if(sorted.length>100)p.append(note('First 100 parent tickets shown. Search an exact ticket ID for additional results.'));}
function zoomable(s,initial,onChange,extent=initial[2]){let box=initial.slice(),drag=null;const set=b=>{box=b;s.setAttribute('viewBox',b.join(' '));onChange(b.slice());};set(box);s.addEventListener('wheel',e=>{e.preventDefault();const r=s.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,f=e.deltaY>0?1.16:.86;const nw=Math.max(extent/300,Math.min(extent*5,box[2]*f)),nh=nw*box[3]/box[2];set([box[0]+(box[2]-nw)*x,box[1]+(box[3]-nh)*y,nw,nh]);},{passive:false});s.addEventListener('pointerdown',e=>{if(e.target.closest('.node,.map-link')||e.button!==0||!e.isPrimary||drag)return;const isMap=s.classList.contains('mapviz');if(isMap){e.preventDefault();s.classList.add('is-panning');}drag={x:e.clientX,y:e.clientY,b:box.slice(),pointerId:e.pointerId};s.setPointerCapture(e.pointerId);});s.addEventListener('pointermove',e=>{if(!drag||drag.pointerId!==e.pointerId)return;const r=s.getBoundingClientRect();set([drag.b[0]-(e.clientX-drag.x)*box[2]/r.width,drag.b[1]-(e.clientY-drag.y)*box[3]/r.height,box[2],box[3]]);});const endDrag=e=>{if(!drag||drag.pointerId!==e.pointerId)return;drag=null;s.classList.remove('is-panning');};s.addEventListener('pointerup',endDrag);s.addEventListener('pointercancel',endDrag);s.addEventListener('lostpointercapture',endDrag);return {zoom:f=>{const w=Math.max(extent/300,Math.min(extent*5,box[2]*f)),h=w*box[3]/box[2];set([box[0]+(box[2]-w)/2,box[1]+(box[3]-h)/2,w,h]);},reset:b=>set(b)};}
function node(s,x,y,rs,name,kind='device',size=7,labelText=name){const g=svg('g',{class:'node',tabindex:0,role:'button','aria-label':`${name}, ${rs.length} alerts`});if(focus&&!rs.some(r=>focus.has(r.uid)))g.classList.add('dim');const cl=kind==='device'||kind==='site'||kind==='component'?E.displaySeverity(rs):kind;const fill=`var(--${cl})`;g.append(svg('title',{},`${name} — ${rs.length} alerts`));g.append(svg('circle',{cx:x,cy:y,r:size+5,fill,class:'halo'+(cl==='critical'&&rs.length<200?' pulse':'')}));if(kind==='ticket'||kind==='incident'||kind==='ip'||kind==='temporal'||kind==='physical')g.append(svg('path',{d:`M${x} ${y-size}L${x+size} ${y}L${x} ${y+size}L${x-size} ${y}Z`,fill,class:'dot'}));else g.append(svg('rect',{x:x-size,y:y-size,width:size*2,height:size*2,rx:kind==='site'?size:3,fill,class:'dot'}));if(labelText)g.append(svg('text',{x,y:y+size+13,'text-anchor':'middle',class:'small'},short(labelText,22)));const click=()=>inspect(name,rs);g.addEventListener('click',click);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}});s.append(g);}
function graph(rs,idx,rels){if(focus){rs=E.filter(rows,{...f,cutoff,focus:null});idx=E.indexes(rs);rels=E.relationships(rs,opts);}const p=panel('Correlation graph');const toolbar=el('div',null,'toolbar');toolbar.append(label('Graph detail',select([['device','Devices'],['component','Components'],['site','Sites']],graphLevel,v=>{graphLevel=v;graphBox=null;render();})),label('Entity limit',select([['50','50'],['100','100'],['250','250'],['500','500']],String(graphLimit),v=>{graphLimit=+v;graphBox=null;render();})));for(const [k,n] of [['ticket','Parent tickets'],['incident','Incidents'],['ip','Matching IPs'],['temporal','Time windows'],['physical','Explicit link IDs']])toolbar.append(toggle(n,opts[k],v=>{opts[k]=v;graphBox=null;render();}));if(opts.temporal){const inp=el('input');inp.type='number';inp.min=1;inp.max=1440;inp.value=opts.minutes;inp.onchange=()=>{opts.minutes=Math.max(1,Math.min(1440,+inp.value||5));render();};toolbar.append(label('Window minutes',inp));}p.append(toolbar);if(!rs.length){p.append(empty());content.append(p);return;}
const gmap=graphLevel==='site'?idx.sites:graphLevel==='component'?idx.components:idx.devices;const all=[...gmap].sort((a,b)=>b[1].length-a[1].length);const chosen=new Map(all.slice(0,graphLimit)),bySite=E.group([...chosen],pair=>pair[1][0].siteId);const width=1100,cols=Math.min(3,Math.max(1,bySite.size)),sw=(width-36)/cols;let siteY=26,rowH=0,i=0,coords=new Map(),boxes=[];for(const [site,entities] of bySite){const c=i%cols;if(c===0&&i){siteY+=rowH+18;rowH=0;}const x=12+c*(sw+4),h=48+Math.ceil(entities.length/3)*62;rowH=Math.max(h,rowH);boxes.push({x,y:siteY,w:sw-10,h,name:entities[0][1][0].site,entities});entities.forEach(([k,a],j)=>coords.set(k,{x:x+sw/6+(j%3)*sw/3,y:siteY+43+Math.floor(j/3)*62,rs:a,name:graphLevel==='site'?a[0].site:graphLevel==='component'?a[0].device+' / '+a[0].component:a[0].device}));i++;}const relationY=siteY+rowH+42;const getKey=r=>graphLevel==='site'?r.siteId:graphLevel==='component'?r.componentId:r.deviceId;const visibleRels=rels.map(r=>({...r,keys:[...new Set(r.rows.map(getKey))].filter(k=>coords.has(k))})).filter(r=>r.keys.length).slice(0,150);const height=Math.max(420,relationY+Math.ceil(visibleRels.length/8)*55+40);const s=svgRoot(width,height,'Grouped entities and matching relationship nodes');s.classList.add('graphviz');for(let x=0;x<width;x+=40)s.append(svg('line',{x1:x,x2:x,y1:0,y2:height,class:'gridline'}));for(let y=0;y<height;y+=40)s.append(svg('line',{x1:0,x2:width,y1:y,y2:y,class:'gridline'}));for(const b of boxes){s.append(svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,rx:7,class:'group'}),svg('text',{x:b.x+10,y:b.y+16,class:'accent'},short(b.name,40)));}visibleRels.forEach((r,j)=>{const x=70+j%8*137,y=relationY+Math.floor(j/8)*55;for(const k of r.keys){const q=coords.get(k);s.append(svg('path',{d:`M${q.x} ${q.y} Q${q.x} ${y-22} ${x} ${y}`,class:`edge ${r.type}${focus&&(!q.rs.some(a=>focus.has(a.uid))||!r.rows.some(a=>focus.has(a.uid)))?' dim':''}`}));}node(s,x,y,r.rows,`${r.type}: ${r.id}`,r.type,7,short(r.id,16));});for(const q of coords.values())node(s,q.x,q.y,q.rs,q.name,graphLevel,7,q.name);const init=[0,0,width,height],z=zoomable(s,graphBox||init,b=>graphBox=b);const controls=el('div',null,'toolbar');controls.append(button('＋ Zoom',()=>z.zoom(.8)),button('− Zoom',()=>z.zoom(1.25)),button('Reset view',()=>z.reset(init)));p.append(controls,s,legend([['ticket','Parent ticket'],['incident','PagerDuty incident'],['ip','Shared IP'],['temporal','Time proximity'],['physical','Explicit link/circuit ID']] ),note(`Showing ${chosen.size} of ${all.length} ${graphLevel} entities and ${visibleRels.length} of ${rels.length} relationship groups. Shared IDs indicate association, not confirmed physical connectivity or causation. Drag to pan; scroll to zoom.`));content.append(p);const t=panel('Parent ticket explorer');ticketList(t,idx);content.append(t);}
// All geography is bundled static public reference data; no alert values enter a URL.
let mapDetailState='idle';
function ensureMapDetails(){
  if(window.DAH_MAP||mapDetailState!=='idle')return;
  mapDetailState='loading';
  const script=el('script');
  script.src='assets/map-detail.js';
  script.onload=()=>{mapDetailState=window.DAH_MAP?'ready':'failed';if(tab==='map')render();};
  script.onerror=()=>{mapDetailState='failed';if(tab==='map')render();};
  document.head.append(script);
}
function geo(rs,idx,rels){
  const p=panel('Geographic view');
  if(!rs.length){p.append(empty());content.append(p);return;}
  ensureMapDetails();
  const map=window.DAH_MAP,data=[],missing=[],conflicts=[];
  for(const [k,a] of idx.sites){
    const c=E.coords(a);
    if(!c)missing.push(a[0].site);
    else if(c.conflict)conflicts.push(a[0].site);
    else data.push({k,rs:a,lat:c.lat,lon:c.lon,x:(c.lon+180)*2.5,y:(90-c.lat)*2.5});
  }
  const s=svgRoot(900,450,'Reference map of affected sites');
  s.classList.add('mapviz');s.setAttribute('preserveAspectRatio','xMidYMid meet');
  const low=svg('g',{'aria-hidden':'true',class:'map-world'});
  for(const d of window.WORLD_PATHS||[])low.append(svg('path',{d,class:'country','vector-effect':'non-scaling-stroke'}));
  s.append(low);
  const detailed=svg('g',{'aria-hidden':'true',class:'map-detail'});
  if(map){
    for(const d of map.land)detailed.append(svg('path',{d,class:'country','vector-effect':'non-scaling-stroke'}));
    for(const d of map.regions)detailed.append(svg('path',{d,class:'map-region','vector-effect':'non-scaling-stroke'}));
    for(const d of map.lakes)detailed.append(svg('path',{d,class:'map-lake','vector-effect':'non-scaling-stroke'}));
  }
  s.append(detailed);
  const grid=svg('g',{'aria-hidden':'true',class:'map-grid'});
  for(let x=0;x<=900;x+=75)grid.append(svg('line',{x1:x,x2:x,y1:0,y2:450,class:'gridline','vector-effect':'non-scaling-stroke'}));
  for(let y=0;y<=450;y+=75)grid.append(svg('line',{x1:0,x2:900,y1:y,y2:y,class:'gridline','vector-effect':'non-scaling-stroke'}));
  s.append(grid);
  const shown=data.slice(0,mapLimit),byId=new Map(shown.map(a=>[a.k,a]));
  const linkLayer=svg('g',{class:'map-links'}),pairs=new Map();
  for(const r of rels.filter(x=>x.type==='ticket'||x.type==='physical').slice(0,200)){
    const pts=[...new Set(r.rows.map(a=>a.siteId))].map(k=>byId.get(k)).filter(Boolean);
    if(pts.length<2)continue;
    const a=pts[0];
    for(const b of pts.slice(1,100)){
      const key=JSON.stringify([r.type,...[a.k,b.k].sort()]);
      if(!pairs.has(key))pairs.set(key,{a,b,type:r.type,ids:new Set(),records:new Map()});
      const pair=pairs.get(key);pair.ids.add(r.id);
      for(const record of r.rows)if(record.siteId===a.k||record.siteId===b.k)pair.records.set(record.uid,record);
    }
  }
  for(const pair of pairs.values()){
    const {a,b,type,ids,records}=pair,kind=type==='ticket'?'Ticket association':'Shared explicit ID';
    const title=kind+' · '+a.rs[0].site+' ↔ '+b.rs[0].site;
    const attrs={x1:a.x,y1:a.y,x2:b.x,y2:b.y,'vector-effect':'non-scaling-stroke'};
    const g=svg('g',{class:'map-link',tabindex:0,role:'button','aria-label':title});
    g.append(svg('title',{},title+' · '+[...ids].join(', ')),svg('line',{...attrs,class:'map-link-hit'}),svg('line',{...attrs,class:'edge '+type}));
    const open=()=>inspect(title,[...records.values()]);
    g.addEventListener('click',open);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
    linkLayer.append(g);
  }
  s.append(linkLayer);
  function fit(){
    if(!shown.length)return [0,0,900,450];
    const xs=shown.map(a=>a.x),ys=shown.map(a=>a.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const w=Math.min(900,Math.max(12,(x1-x0)*1.5,(y1-y0)*3)),h=w/2;
    return [Math.max(0,Math.min(900-w,(x0+x1-w)/2)),Math.max(0,Math.min(450-h,(y0+y1-h)/2)),w,h];
  }
  const labelLayer=svg('g',{class:'map-labels','aria-hidden':'true'}),markerLayer=svg('g',{class:'map-markers'});
  s.append(labelLayer,markerLayer);
  function markers(b){
    markerLayer.replaceChildren();
    const step=b[2]/55,groups=E.group(shown,a=>Math.floor(a.x/step)+','+Math.floor(a.y/step)),occupied=[];
    for(const a of groups.values()){
      const x=a.reduce((sum,p)=>sum+p.x,0)/a.length,y=a.reduce((sum,p)=>sum+p.y,0)/a.length,rr=a.flatMap(p=>p.rs),size=b[2]/185;
      if(x<b[0]-size||x>b[0]+b[2]+size||y<b[1]-size||y>b[1]+b[3]+size)continue;
      occupied.push([x-size*1.65,y-size*1.65,x+size*1.65,y+size*1.65]);
      const g=svg('g',{class:'node',tabindex:0,role:'button','aria-label':(a.length===1?a[0].rs[0].site:a.length+' sites')+', '+rr.length+' alerts'});
      const color='var(--'+E.displaySeverity(rr)+')';
      g.append(svg('title',{},a.map(p=>p.rs[0].site).join(', ')),svg('circle',{cx:x,cy:y,r:size*1.35,fill:color,opacity:.16}),svg('circle',{cx:x,cy:y,r:size,fill:color,class:'map-marker-dot','vector-effect':'non-scaling-stroke'}),svg('text',{x:0,y:3.5,transform:'translate('+x+' '+y+') scale('+size/8+')','text-anchor':'middle',class:'markertext'},String(rr.length)));
      const click=()=>inspect(a.length===1?a[0].rs[0].site:a.length+' geographic sites',rr);
      g.addEventListener('click',click);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}});
      markerLayer.append(g);
    }
    return occupied;
  }
  function labels(b,occupied){
    labelLayer.replaceChildren();if(!map)return;
    const scale=b[2]/900,z=2+Math.log2(900/b[2]),max=75;
    let count=0;
    const overlaps=(a,c)=>a[0]<c[2]&&a[2]>c[0]&&a[1]<c[3]&&a[3]>c[1];
    function add(items,kind,limit){
      let used=0;
      for(const [name,x,y,min] of items){
        if(count>=max||used>=limit)break;
        if(min>z+.45||x<b[0]||x>b[0]+b[2]||y<b[1]||y>b[1]+b[3])continue;
        const city=kind==='city',font=kind==='country'?12:kind==='region'?11:10;
        const width=Math.max(14,name.length*font*.58)*scale,height=(font+6)*scale;
        const options=city?[[8,-5],[8,13],[-8,-5],[-8,13]]:[[0,0],[0,-13],[0,13]];
        for(const [dx,dy] of options){
          const anchor=city?(dx<0?'end':'start'):'middle',cx=x+dx*scale,cy=y+dy*scale;
          const left=anchor==='start'?cx:anchor==='end'?cx-width:cx-width/2;
          const box=[left-3*scale,cy-height,left+width+3*scale,cy+5*scale];
          if(box[0]<b[0]||box[2]>b[0]+b[2]||box[1]<b[1]||box[3]>b[1]+b[3]||occupied.some(a=>overlaps(a,box)))continue;
          if(city){
            const dot=[x-2*scale,y-2*scale,x+2*scale,y+2*scale];
            if(occupied.some(a=>overlaps(a,dot)))continue;
            labelLayer.append(svg('circle',{cx:x,cy:y,r:2*scale,class:'map-city-dot'}));
            occupied.push(dot);
          }
          labelLayer.append(svg('text',{transform:'translate('+cx+' '+cy+') scale('+scale+')','text-anchor':anchor,class:'map-label map-label-'+kind},name));
          occupied.push(box);count++;used++;break;
        }
      }
    }
    if(b[2]>100)add(map.countries.slice().sort((a,b)=>a[4]-b[4]),'country',20);
    if(b[2]<350)add(map.regionLabels.slice().sort((a,b)=>a[4]-b[4]),'region',20);
    if(b[2]<250)add(map.lakeLabels,'lake',12);
    add(map.cities,'city',max);
  }
  const z=zoomable(s,mapBox||fit(),b=>{
    mapBox=b;
    const useDetail=!!map&&b[2]<=320;
    low.setAttribute('display',useDetail?'none':'inline');
    detailed.setAttribute('display',useDetail?'inline':'none');
    grid.setAttribute('display',b[2]>200?'inline':'none');
    labels(b,markers(b));
  },900);
  const bar=el('div',null,'toolbar');
  bar.append(button('＋ Zoom',()=>z.zoom(.8)),button('− Zoom',()=>z.zoom(1.25)),button('Fit sites',()=>z.reset(fit())),button('World',()=>z.reset([0,0,900,450])));
  bar.append(toggle('Show associations',true,v=>linkLayer.setAttribute('display',v?'inline':'none')));
  p.append(bar,s,legend([['critical','Critical'],['error','Error'],['warning','Warning'],['info','Info'],['ticket','Ticket association'],['physical','Shared explicit ID']]),note(shown.length+' of '+idx.sites.size+' sites mapped · '+missing.length+' without valid coordinates · '+conflicts.length+' with conflicting coordinates. Select a marker or line to inspect matching records. Lines are associations, not routes. '+(map?'Natural Earth public-domain reference geography; regional detail 1:50m, populated places 1:10m.':mapDetailState==='failed'?'Detailed local map unavailable; showing world reference boundaries.':'Loading local reference geography…')));
  if(missing.length||conflicts.length){const d=el('details');d.append(el('summary','Unmapped sites'),note([...missing.map(x=>x+' — no valid coordinates'),...conflicts.map(x=>x+' — conflicting coordinates')].slice(0,100).join('\n')));p.append(d);}
  content.append(p);
}
function siteExplorer(rs,idx){const p=panel('Site → device → component → alert');if(!rs.length){p.append(empty());content.append(p);return;}const sites=[...idx.sites].sort((a,b)=>a[1][0].site.localeCompare(b[1][0].site));const limit=50;const pages=Math.max(1,Math.ceil(sites.length/limit));page=Math.min(page,pages-1);for(const [k,a] of sites.slice(page*limit,(page+1)*limit)){const d=el('details');d.append(el('summary',`${a[0].site} · ${a.length} alerts`));const conflicts=new Set(a.map(r=>r.siteKey).filter(Boolean));d.append(note(`${E.indexes(a).devices.size} devices${conflicts.size>1?' · conflicting site keys':''}`),button('Inspect site',()=>inspect(a[0].site,a)));d.addEventListener('toggle',()=>{if(!d.open||d.dataset.built)return;d.dataset.built='1';for(const b of E.group(a,r=>r.deviceId).values()){const dev=el('details');dev.append(el('summary',`${b[0].device} · ${b.length} alerts`),button('Inspect device',()=>inspect(b[0].device,b)));dev.addEventListener('toggle',()=>{if(!dev.open||dev.dataset.built)return;dev.dataset.built='1';for(const c of E.group(b,r=>r.componentId).values()){const comp=el('details');comp.append(el('summary',`${c[0].component} · ${c.length} alerts`),button('Inspect component',()=>inspect(c[0].component,c)));comp.addEventListener('toggle',()=>{if(!comp.open||comp.dataset.built)return;comp.dataset.built='1';for(const r of c.slice(0,250))comp.append(append(el('div',null,'tree-row'),button(r.subject,()=>inspect(r.subject,[r],r)),pill(r)));if(c.length>250)comp.append(note('First 250 alerts shown. Focus on the component to explore all records.'));});dev.append(comp);}});d.append(dev);}});p.append(d);}p.append(pager(pages,sites.length,'sites'));content.append(p);}
function pager(pages,total,what){const b=el('div',null,'toolbar');const prev=button('Previous',()=>{page--;render();}),next=button('Next',()=>{page++;render();});prev.disabled=page<=0;next.disabled=page>=pages-1;b.append(prev,el('span',`Page ${page+1} of ${pages} · ${fmt.format(total)} ${what}`,'muted'),next);return b;}
function alertTable(rs,sortable=true){const wrap=el('div',null,'tablewrap alert-tablewrap'),table=el('table',null,'alert-table'),head=el('thead'),tr=el('tr');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Scrollable alert records');const cols=el('colgroup');for(const name of ['created','severity','site','component','subject','status'])cols.append(el('col',null,'alert-col-'+name));table.append(cols);for(const h of ['Created','Severity','Site / device','Component','Subject','Status']){const th=el('th');if(h==='Created'&&sortable)th.append(button(`Created ${sort==='desc'?'↓':'↑'}`,()=>{sort=sort==='desc'?'asc':'desc';page=0;render();}));else th.textContent=h;tr.append(th);}head.append(tr);table.append(head);const body=el('tbody');for(const r of rs){const row=el('tr');row.append(el('td',time(r.created)),append(el('td'),pill(r)),append(el('td'),el('div',r.site),el('div',r.device,'muted')),el('td',r.component),append(el('td'),button(r.subject,()=>inspect(r.subject,[r],r)),el('div',r.id,'muted')),append(el('td'),el('div',r.status),el('div',r.active===null?'Unknown':r.active?'Active':'Inactive',r.active===false?'inactive':'muted')));body.append(row);}table.append(body);wrap.append(table);return wrap;}
function alerts(rs){const p=panel('Alert explorer');if(!rs.length){p.append(empty());content.append(p);return;}const sorted=rs.slice().sort((a,b)=>sort==='desc'?(b.created??-Infinity)-(a.created??-Infinity):(a.created??Infinity)-(b.created??Infinity));const pages=Math.max(1,Math.ceil(rs.length/100));page=Math.min(page,pages-1);p.append(alertTable(sorted.slice(page*100,(page+1)*100)),pager(pages,rs.length,'alerts'));content.append(p);}
function timelineChart(rs,full){const valid=rs.filter(r=>r.created!==null);if(!valid.length)return note('No valid creation timestamps.');let min=Infinity,max=-Infinity;for(const r of valid){min=Math.min(min,r.created);max=Math.max(max,r.created);}const span=Math.max(1,max-min),count=Math.min(60,Math.max(1,Math.ceil(Math.sqrt(valid.length)*2))),bins=Array.from({length:count},()=>[]);for(const r of valid)bins[Math.min(count-1,Math.floor((r.created-min)/span*count))].push(r);const peak=Math.max(1,...bins.map(a=>a.length)),w=full?1000:600,h=240,s=svgRoot(w,h,'Alert count over time');const usable=w-70,barW=usable/count;for(let i=0;i<=4;i++){const y=195-i*40;s.append(svg('line',{x1:45,x2:w-12,y1:y,y2:y,class:'gridline'}),svg('text',{x:38,y:y+3,'text-anchor':'end',class:'small'},String(Math.round(peak*i/4))));}bins.forEach((a,i)=>{if(!a.length)return;const height=a.length/peak*160;const g=svg('g',{class:'node',tabindex:0,role:'button','aria-label':`${a.length} alerts at ${time(min+span*i/count)}`});g.append(svg('title',{},`${a.length} alerts · ${time(min+span*i/count)}`),svg('rect',{x:45+i*barW,y:195-height,width:Math.max(1,barW-3),height,rx:2,fill:`var(--${E.displaySeverity(a)})`}));const click=()=>inspect('Timeline interval',a);g.addEventListener('click',click);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}});s.append(g);});s.append(svg('text',{x:45,y:217,class:'small'},time(min)),svg('text',{x:w-12,y:217,class:'small','text-anchor':'end'},time(max)));return s;}
function timeline(rs){const p=panel('Timeline & event replay');const base=E.filter(rows,{...f,focus,cutoff:null});const times=[...new Set(base.filter(r=>r.created!==null).map(r=>r.created))].sort((a,b)=>a-b);if(times.length){const n=times.length-1,cur=cutoff===null?n:Math.max(0,times.findLastIndex(t=>t<=cutoff));const controls=el('div',null,'timeline-controls'),range=el('input',null,'range');range.type='range';range.min=0;range.max=n;range.value=cur;range.setAttribute('aria-label','Replay event position');range.onchange=()=>{stopReplay();cutoff=times[+range.value];render();};const play=button(replayTimer!==null?'Pause replay':'Play replay',()=>{if(replayTimer!==null){stopReplay();render();return;}let i=cutoff===null||cur===n?-1:cur;replayTimer=setInterval(()=>{i++;if(i>=times.length){stopReplay();render();return;}cutoff=times[i];render();},500);render();});controls.append(play,range,button('Show full snapshot',()=>{stopReplay();cutoff=null;render();}));p.append(controls,note(`Replay: ${cutoff===null?'full snapshot':time(cutoff)} · applies to every dashboard view; records with unknown creation times are excluded during replay.`));}p.append(timelineChart(rs,true),note('Bars show alert creation frequency, not a causal sequence or live network activity.'));content.append(p);const list=panel('Chronological alerts');list.append(alertTable(rs.slice().sort((a,b)=>(a.created??Infinity)-(b.created??Infinity)).slice(0,100),false));content.append(list);}
function settings(){const p=panel('Appearance engine',false),g=el('div',null,'settingsgrid');for(const [k,title,values,desc] of [['theme','Theme',Object.entries(themes),'Cosmetic palette only.'],['appearance','Appearance',[['dark','Dark'],['light','Light'],['system','System']],'Applies to all five themes.'],['effects','Visual effects',[['performance','Performance'],['balanced','Balanced'],['cinematic','Cinematic']],'Large snapshots automatically reduce effects. OS reduced motion is respected.'],['timezone','Time display',[['local','Browser local time'],['utc','UTC']],'Preserves original source timestamps.']]){const d=el('div',null,'setting');d.append(label(title,select(values,prefs[k],v=>{prefs[k]=v;applyPrefs(true);render();})),note(desc));g.append(d);}p.append(g,button('Reset appearance preferences',()=>{prefs={...defaults};applyPrefs(true);render();}));content.append(p);const q=panel('Privacy & input report',false);q.append(note('Only theme, appearance, effects and timezone preferences are persisted. Alerts, raw JSON, filters and correlation results remain in memory. No analytics, external map tiles, or API requests. Closing or refreshing normally clears the snapshot. Browser extensions, OS clipboard and crash recovery are outside the application’s control.'));if(report){const dl=el('dl',null,'kv');for(const [k,v] of Object.entries(report))if(k!=='errors')dl.append(el('dt',k),el('dd',String(v)));q.append(dl);for(const e of report.errors)q.append(note(e));}content.append(q);}
function render(){const rs=visible(),idx=E.indexes(rs),rels=E.relationships(rs,opts);$('metrics').replaceChildren(metric('Alerts',rs.length),metric('Active',rs.filter(r=>r.active===true).length),metric('Sites',idx.sites.size),metric('Devices',idx.devices.size),metric('Components',idx.components.size),metric('Correlation groups',rels.length));$('snapshot').textContent=rows.length?`${demoMode?'◆ SYNTHETIC DEMO':'◆ SNAPSHOT'} · ${rows.length} RECORDS`:'● NO SNAPSHOT';$('unfocus').hidden=!focus;$('unfocus').textContent=focus?'Clear focus: '+short(focusName,25):'Clear focus';$('filters').hidden=tab==='settings';content.replaceChildren();if(tab==='overview')overview(rs,idx,rels);else if(tab==='graph')graph(rs,idx,rels);else if(tab==='map')geo(rs,idx,rels);else if(tab==='sites')siteExplorer(rs,idx);else if(tab==='timeline')timeline(rs);else if(tab==='alerts')alerts(rs);else settings();}
window.addEventListener('pagehide',()=>{invalidate();stopReplay();rows=[];report=null;focus=null;resetFilters();syncOptions();clearRaw();closeInspector();content.replaceChildren();$('metrics').replaceChildren();$('snapshot').textContent='● NO SNAPSHOT';status('Snapshot discarded.');});window.addEventListener('pageshow',e=>{if(e.persisted)wipe();});document.addEventListener('visibilitychange',()=>{if(document.hidden){stopReplay();root.dataset.effects='performance';}else{applyPrefs();render();}});syncOptions();render();
})();
