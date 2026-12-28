/* Sean3D V10 native multi-canvas engine. Extracted from Sean's original V10.
 * No embedded HTML, iframes, or substitute rendering engine.
 * Original CPU rasterizer and WGSL WebGPU shader retained.
 */
(function(global){'use strict';
const instances=new Set();
function createRenderer(options={}){
 let canvas=typeof options.canvas==='string'?document.querySelector(options.canvas):options.canvas;
 if(!(canvas instanceof HTMLCanvasElement))throw Error('Sean3D: supply a canvas');
 let alive=true;const callbacks=[];
 const scheduleFrame=(fn)=>requestAnimationFrame(t=>{if(alive)fn(t)});
 const controls=new Map();
 function control(id){if(!controls.has(id)){
  const c={value:'',checked:true,textContent:'',onclick:null,handlers:new Map(),
   addEventListener(type,fn){if(!this.handlers.has(type))this.handlers.set(type,[]);this.handlers.get(type).push(fn)},
   dispatch(type){for(const fn of this.handlers.get(type)||[])fn({target:this})},
   click(){if(typeof this.onclick==='function')this.onclick();this.dispatch('click')}};
  if(id==='res')c.value=String(options.resolution||2);
  if(id==='windSpeed')c.value='165';
  if(id==='daytime')c.value='27';
  if(id==='metalness')c.value='98';
  if(id==='chlorine')c.value='36';
  if(id==='waterDirt')c.value='4';
  if(id==='season')c.value='autumn';
  if(id==='weather')c.value='rain';
  controls.set(id,c);
 }return controls.get(id)}
 const settings={...(options.world||{})};
 const alias={cloudCoverage:'clouds',dirtyWater:'dirty_water'};
 const meta={getAttribute(name){
  if(name==='gpu_accelleration')return String(options.backend==='webgpu'||(options.backend!=='cpu'&&settings.gpu_accelleration===true));
  const key=Object.keys(alias).find(k=>alias[k]===name)||name;
  if(Object.prototype.hasOwnProperty.call(settings,key))return String(settings[key]);
  const defaults={season:'autumn',weather:'rain',clouds:'.7',chlorine:'.36',dirty_water:'.04',sky:'true',hyperrealisticsystems:'true'};
  return defaults[name]??null;
 },hasAttribute(name){return this.getAttribute(name)!==null}};
 const dom={querySelector(selector){if(selector==='#view')return canvas;if(selector==='meta#Sean3d')return meta;if(selector.startsWith('#'))return control(selector.slice(1));return null},
 addEventListener(type,fn){if(type==='keydown'){const h=e=>{if(document.activeElement===canvas)fn(e)};canvas.addEventListener(type,h);callbacks.push(()=>canvas.removeEventListener(type,h));}}};
 const scope=Object.create(global);
 const location={href:global.location.href,search:options.backend==='webgpu'?'?gpu=1':''};
 const replaceCanvas=fresh=>{canvas.replaceWith(fresh);canvas=fresh;instance.canvas=fresh};
 const instance={canvas,backend:options.backend||'cpu',backendStatus:'Initializing',get objects(){return scope.Sean3D?.objects},get world(){return scope.Sean3D?.world},get systems(){return scope.Sean3D?.systems},
 createNewObjects(...a){return scope.Sean3D.createNewObjects(...a)},updateObject(...a){return scope.Sean3D.updateObject(...a)},removeObject(...a){return scope.Sean3D.removeObject(...a)},
 initSystems(...a){return scope.Sean3D.initSystems(...a)},setSeason(...a){return scope.Sean3D.setSeason(...a)},setWeather(...a){return scope.Sean3D.setWeather(...a)},setWind(...a){return scope.Sean3D.setWind(...a)},setTime(...a){return scope.Sean3D.setTime(...a)},setSkybox(...a){return scope.Sean3D.setSkybox(...a)},
 enableWindAudio(){return scope.Sean3D.enableWindAudio()},getStatus(){return control('backend').textContent},
 destroy(){alive=false;callbacks.forEach(f=>f());const a=scope.Sean3D?._audio;if(a){a.source.stop();a.ctx.close()}instances.delete(instance);if(api.defaultRenderer===instance)api.defaultRenderer=instances.values().next().value||null;},
 get controls(){return controls}};
 // V10's original initialization, now scoped to this canvas and its own controls.

dom.querySelector('#weather').addEventListener('change',e=>scope.Sean3D.setWeather(e.target.value));
dom.querySelector('#chlorine').addEventListener('input',e=>scope.Sean3D.world.chlorine=Number(e.target.value)/100);
dom.querySelector('#waterDirt').addEventListener('input',e=>scope.Sean3D.world.dirtyWater=Number(e.target.value)/100);
dom.querySelector('#season').addEventListener('change',e=>scope.Sean3D.setSeason(e.target.value));
dom.querySelector('#leafBurst').addEventListener('click',()=>{if(scope.Sean3DLeafBurst)scope.Sean3DLeafBurst();});
dom.querySelector('#metalness').addEventListener('input',e=>{const ob=[...scope.Sean3D.objects.keys()][0];if(ob)scope.Sean3D.updateObject(ob,{metallic:Number(e.target.value)/100});});
dom.querySelector('#windAudio').addEventListener('click',async()=>{let ok=await scope.Sean3D.enableWindAudio();dom.querySelector('#windAudio').textContent=ok?'🔊 Wind playing':'Audio unavailable';});
dom.querySelector('#daytime').addEventListener('input',e=>scope.Sean3D.setTime(Number(e.target.value)/100));
dom.querySelector('#windSpeed').addEventListener('input',e=>scope.Sean3D.setWind(Number(e.target.value)/100));
/* Public engine API: scene registry and configurable environmental systems. */
scope.Sean3D=(()=>{
 const objects=new Map();let next=1;
 const systems={wind:true,grass:true,trees:true,leaves:true,sky:true,dayNight:true,sound:false,hyperrealisticsystems:true};
 const config=dom.querySelector('meta#Sean3d');
 const metaSeason=(config?.getAttribute('season')||'autumn').toLowerCase();
 const number=(name,defaultValue,min,max)=>{const v=Number(config?.getAttribute(name));return Number.isFinite(v)&&config?.hasAttribute(name)?Math.max(min,Math.min(max,v)):defaultValue};
 const initialWeather=(config?.getAttribute('weather')||'clear').toLowerCase();
 const seasons=['spring','summer','autumn','winter'];
 const world={time:.27,windSpeed:1.65,windDirection:0,dayLength:180,skybox:'procedural',season:seasons.includes(metaSeason)?metaSeason:'summer',weather:['clear','rain','thunder'].includes(initialWeather)?initialWeather:'clear',cloudCoverage:number('clouds',.62,0,1),chlorine:number('chlorine',.36,0,1),dirtyWater:number('dirty_water',.04,0,1),rainIntensity:1};
 const palettes={spring:{foliage:[93,178,92],grass:[91,162,70],leaf:[116,185,88]},summer:{foliage:[40,136,65],grass:[54,145,60],leaf:[68,147,64]},autumn:{foliage:[190,105,38],grass:[132,137,62],leaf:[195,113,38]},winter:{foliage:[117,127,115],grass:[155,162,150],leaf:[143,125,95]}};
 function setWeather(name){name=String(name).toLowerCase();if(!['clear','rain','thunder'].includes(name))return false;world.weather=name;return name;}
 function setSeason(name){name=String(name).toLowerCase();if(!seasons.includes(name))return false;world.season=name;return name;}

 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const validate=(o)=>{const v=(a,d)=>Number.isFinite(Number(a))?clamp(Number(a),-1000,1000):d;
  const p=Array.isArray(o.position)?o.position:[o.x||0,o.y||0,o.z||0];
  const color=Array.isArray(o.color)?o.color:[o.r??130,o.g??165,o.b??210];
  return {type:String(o.type||'box').toLowerCase(),position:p.slice(0,3).map((x)=>v(x,0)),size:clamp(Math.abs(v(o.size,1)),.02,40),width:clamp(Math.abs(v(o.width,o.size||1)),.02,40),height:clamp(Math.abs(v(o.height,o.size||1)),.02,40),depth:clamp(Math.abs(v(o.depth,o.size||1)),.02,40),color:color.slice(0,3).map(x=>clamp(v(x,150),0,255)),metallic:clamp(v(o.metallic,0),0,1),roughness:clamp(v(o.roughness,.5),.02,1),segments:Math.round(clamp(v(o.segments,12),5,24))};};
 function createNewObjects(type,settings={}){const obj=validate({...settings,type:typeof type==='string'?type:type?.type||'box'});const id='object_'+next++;objects.set(id,obj);return id;}
 function updateObject(id,changes){if(!objects.has(id))return false;objects.set(id,validate({...objects.get(id),...changes}));return true;}
 function removeObject(id){return objects.delete(id)}
 function initSystems(options={}){for(const [k,v] of Object.entries(options)){if(k in systems)systems[k]=Boolean(v);if(k==='time')world.time=((Number(v)%1)+1)%1;if(k==='windSpeed')world.windSpeed=clamp(Number(v)||0,0,5);if(k==='dayLength')world.dayLength=clamp(Number(v)||180,10,86400);if(k==='season')setSeason(v);if(k==='weather')setWeather(v);if(k==='chlorine')world.chlorine=clamp(Number(v)||0,0,1);if(k==='dirtyWater')world.dirtyWater=clamp(Number(v)||0,0,1);if(k==='cloudCoverage')world.cloudCoverage=clamp(Number(v)||0,0,1);}return {systems:{...systems},world:{...world}};}
 function setTime(t){world.time=((Number(t)%1)+1)%1;return world.time}
 function setWind(speed,direction=world.windDirection){world.windSpeed=clamp(Number(speed)||0,0,5);world.windDirection=Number(direction)||0;return world.windSpeed}
 function setSkybox(name='procedural'){world.skybox=String(name);systems.sky=true;return world.skybox}
 const wind=(t,x,z)=>world.windSpeed*(.53*Math.sin(t*1.5+x*.7+z*.4)+.24*Math.sin(t*3.9+x*1.8-z*1.4)+.15*Math.sin(t*7.4+x*3.3+z*2.1)+.08*Math.sin(t*13.1-x*2.2+z*4.3));
 return {objects,systems,world,palettes,setSeason,setWeather,wind,createNewObjects,updateObject,removeObject,initSystems,setTime,setWind,setSkybox};
})();
scope.createNewObjects=scope.Sean3D.createNewObjects;
scope.initSean3DSystems=scope.Sean3D.initSystems;
dom.querySelector('#season').value=scope.Sean3D.world.season;
dom.querySelector('#weather').value=scope.Sean3D.world.weather;
dom.querySelector('#chlorine').value=Math.round(scope.Sean3D.world.chlorine*100);
dom.querySelector('#waterDirt').value=Math.round(scope.Sean3D.world.dirtyWater*100);
// Procedural wind: filtered broadband turbulence and canopy rustle; starts only on click.
scope.Sean3D.enableWindAudio=async function(){
 const e=scope.Sean3D;if(e._audio){if(e._audio.ctx.state==='suspended')await e._audio.ctx.resume();return true;}
 const AC=scope.AudioContext||scope.webkitAudioContext;if(!AC)return false;
 const ctx=new AC(),length=ctx.sampleRate*4,buf=ctx.createBuffer(1,length,ctx.sampleRate),data=buf.getChannelData(0);
 let low=0;for(let i=0;i<length;i++){const white=Math.random()*2-1;low=low*.94+white*.06;data[i]=white*.38+low*.65;}
 const source=ctx.createBufferSource();source.buffer=buf;source.loop=true;
 const rumble=ctx.createBiquadFilter();rumble.type='lowpass';rumble.frequency.value=480;
 const rustle=ctx.createBiquadFilter();rustle.type='bandpass';rustle.frequency.value=2700;rustle.Q.value=.45;
 const lowGain=ctx.createGain(),leafGain=ctx.createGain(),master=ctx.createGain();master.gain.value=.18;
 source.connect(rumble).connect(lowGain).connect(master);source.connect(rustle).connect(leafGain).connect(master);master.connect(ctx.destination);source.start();
 e._audio={ctx,source,rumble,rustle,lowGain,leafGain,master};e.systems.sound=true;
 let timer=setInterval(()=>{if(ctx.state==='closed'){clearInterval(timer);return;}const t=ctx.currentTime,w=Math.abs(e.wind(t*1.2,3,5));let speed=e.world.windSpeed;lowGain.gain.setTargetAtTime(.12+speed*(.15+.17*w),t,.13);leafGain.gain.setTargetAtTime(e.systems.trees?(.05+speed*(.08+.17*w)):.018,t,.11);rumble.frequency.setTargetAtTime(220+speed*310+110*w,t,.15);rustle.frequency.setTargetAtTime(1700+speed*1600+800*w,t,.2);},80);
 return true;
};

dom.querySelector("#trygpu").onclick=()=>{const u=new URL(location.href);u.searchParams.set("gpu","1");console.warn('Sean3D: select GPU backend when creating renderer')};
scope.Sean3DSoftwareStart=function(){

(()=>{'use strict';const canvas=dom.querySelector('#view'),ctx=canvas.getContext('2d',{alpha:false}),spin=dom.querySelector('#spin'),light=dom.querySelector('#light'),fog=dom.querySelector('#fog'),res=dom.querySelector('#res'),stats=dom.querySelector('#stats');let W,H,img,zbuf,az=.52,el=.32,dist=13,target=[0,0,0],paused=false,clock=0,last=performance.now(),frameCount=0,fpsTime=last,fps=0;const V=(x,y,z)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const SUN=norm([-.5,.9,-.65]);let tris=[];const engine=scope.Sean3D;const {systems,world}=engine;let leaves=[];let leafClock=0;function addTri(a,b,c,color,kind='solid'){tris.push({a,b,c,color,kind})}function quad(a,b,c,d,color,kind='solid'){addTri(a,b,c,color,kind);addTri(a,c,d,color,kind)}function box(cx,cy,cz,sx,sy,sz,col){let x=sx/2,y=sy/2,z=sz/2,p=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]].map(v=>add(v,[cx,cy,cz]));for(let f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[1,2,6,5],[0,4,7,3]])quad(p[f[0]],p[f[1]],p[f[2]],p[f[3]],col)}function sphere(cx,cy,cz,r,col,segments=16,rings=10){for(let j=0;j<rings;j++){let p0=Math.PI*j/rings,p1=Math.PI*(j+1)/rings;for(let i=0;i<segments;i++){let t0=i*2*Math.PI/segments,t1=(i+1)*2*Math.PI/segments;const point=(p,t)=>[cx+r*Math.sin(p)*Math.cos(t),cy+r*Math.cos(p),cz+r*Math.sin(p)*Math.sin(t)];quad(point(p0,t0),point(p1,t0),point(p1,t1),point(p0,t1),col)}}}function build(t){tris=[];for(let x=-7;x<7;x++)for(let z=-7;z<7;z++){let c=((x+z)&1)?[34,49,83]:[43,62,101];quad([x,-1.55,z],[x,-1.55,z+1],[x+1,-1.55,z+1],[x+1,-1.55,z],c)}box(0,-1.25,0,5,.55,4,[54,76,121]);box(0,-.93,0,4.6,.13,3.6,[85,110,166]);for(let [x,z] of [[-2,-1.5],[2,-1.5],[-2,1.5],[2,1.5]]){box(x,-.4,z,.22,1.1,.22,[96,157,203]);sphere(x,.25,z,.19,[97,222,255],10,7)}box(-1.25,-.15,0,1.55,1.55,1.55,[157,104,255]);sphere(1.18,.1,0,1.03,[61,185,255],20,14);sphere(0,1.58,0,.27,[255,198,85],12,8);for(let i=0;i<9;i++){let a=i*Math.PI*2/9+t*.35;let x=Math.cos(a)*3.35,z=Math.sin(a)*2.8;box(x,-1.17,z,.24,.76,.24,[72,111,169]);sphere(x,-.65,z,.19,[95,231,245],10,7)}// Additional world objects shared with the GPU scene
function renderBendingTree(x,z,t,scale=1,leafColor=[48,130,62]){
 const base=-1.53,wind=systems.wind?engine.wind(t,x,z):0;
 // Elastic bending: fixed root, increasing displacement toward the crown.
 const bend=wind*.32*scale, swayZ=wind*.11*scale;
 const path=u=>[x+bend*u*u,base+2.6*scale*u,z+swayZ*u*u];
 const rings=7,sides=6;
 for(let r=0;r<rings;r++){
  let u=r/rings,v=(r+1)/rings,pa=path(u),pb=path(v);
  let ra=scale*(.21*(1-u)+.065),rb=scale*(.21*(1-v)+.065);
  for(let k=0;k<sides;k++){
   let a=k*2*Math.PI/sides,b=(k+1)*2*Math.PI/sides;
   let p1=[pa[0]+Math.cos(a)*ra,pa[1],pa[2]+Math.sin(a)*ra],p2=[pa[0]+Math.cos(b)*ra,pa[1],pa[2]+Math.sin(b)*ra];
   let p3=[pb[0]+Math.cos(b)*rb,pb[1],pb[2]+Math.sin(b)*rb],p4=[pb[0]+Math.cos(a)*rb,pb[1],pb[2]+Math.sin(a)*rb];
   quad(p1,p2,p3,p4,[99+r*2,67+r,40]);
  }
 }
 // Branches and leaf clusters follow the trunk, not an independently sliding sphere.
 for(let k=0;k<5;k++){
  let u=.55+k*.095,pa=path(u),angle=k*2.3999,reach=.55*scale;
  let tip=[pa[0]+Math.cos(angle)*reach,pa[1]+.35*scale,pa[2]+Math.sin(angle)*reach];
  let mid=[(pa[0]+tip[0])*.5,(pa[1]+tip[1])*.5,(pa[2]+tip[2])*.5];
  box(mid[0],mid[1],mid[2],.11*scale,.13*scale,.12*scale,[92,65,40]);
  sphere(tip[0],tip[1],tip[2],.56*scale,leafColor,9,6);
 }
 let top=path(1);sphere(top[0],top[1],top[2],.69*scale,leafColor,12,8);
}
if(systems.trees)for(let j=0;j<6;j++){
 let x=j%2?5.7:-5.7,z=-3.8+Math.floor(j/2)*3.5;
 renderBendingTree(x,z,t,1,engine.palettes[world.season].foliage);
}
for(let x=-7;x<7;x++){quad([x,-1.514,-6.05],[x,-1.514,-3.95],[x+1,-1.514,-3.95],[x+1,-1.514,-6.05],[49,53,60]);quad([x,-1.505,3.15],[x,-1.505,4.85],[x+1,-1.505,4.85],[x+1,-1.505,3.15],[110,114,117]);if(x%2===0)quad([x+.1,-1.492,-5.04],[x+.1,-1.492,-4.96],[x+.8,-1.492,-4.96],[x+.8,-1.492,-5.04],[221,180,83])}
// Procedural outer world: green hills and a compact city district.
for(let i=0;i<10;i++){
 const a=i*2.3999632,rad=10+(i%3)*1.8,x=Math.cos(a)*rad,z=Math.sin(a)*rad;
 // Low-profile overlapping mounds make a continuous-looking distant terrain silhouette.
 sphere(x,-2.55+(i%3)*.18,z,2.1+(i%3)*.55,[43+i%3*7,98+i%4*9,55],12,7);
}
for(let i=0;i<15;i++){
 let x=-12+(i%5)*2.25,z=-11+Math.floor(i/5)*2.25,h=1.8+(i*13%9)*.48;
 let c=i%3===0?[106,127,148]:i%3===1?[130,143,151]:[90,108,128];
 box(x,-1.55+h/2,z,1.4,h,1.35,c);
 for(let floor=0;floor<Math.min(8,Math.floor(h/.62));floor++)for(let j=0;j<2;j++){
 box(x-.33+j*.65,-1.12+floor*.62,z+.686,.22,.3,.025,[167,199,218]);
 }
}
// PC showcase: metal chassis, display, reflective-looking glass, and keyboard.
box(0,-.69,3.15,2.6,.17,1.5,[95,107,118]);
box(-.72,-.07,3.18,.55,1.08,.85,[133,148,163]);
box(-.72,-.06,3.625,.43,.85,.028,[48,68,83]);
box(.40,.20,3.38,1.45,.88,.12,[92,107,119]);
box(.40,.20,3.445,1.28,.73,.025,[37,135,165]);
box(.40,-.31,3.38,.12,.25,.12,[136,150,164]);
box(.40,-.45,3.38,.55,.06,.37,[129,143,155]);
box(.42,-.57,4.0,1.15,.07,.36,[86,94,104]);
for(let j=0;j<12;j++)box(-.08+j*.09,-.522,4.04,.06,.013,.09,[155,167,173]);
// Tall rooted grass: the same multi-frequency wind field as the trees.
// Each strand bends progressively, with a flexible upper section and stable root.
if(systems.grass)for(let i=0;i<650;i++){
 let x=((i*37)%211)/211*13-6.5,z=((i*79)%199)/199*13-6.5;
 if(Math.abs(x)<2.7&&Math.abs(z)<2.2)continue;
 let h=.38+((i*17)%13)/13*.42;
 let wind=systems.wind?engine.wind(t,x,z):0;
 let wx=wind*.32, wz=wind*.11;
 let y=-1.548,mid=[x+wx*.25,y+h*.52,z+wz*.25],tip=[x+wx,y+h,z+wz];
 let base=engine.palettes[world.season].grass;
 let c=base.map((v,k)=>Math.min(255,Math.max(0,v+(i%3-1)*(k===1?10:7))));
 let ctip=c.map(v=>Math.min(255,v+22));
 // Both windward and reverse faces so blades do not disappear from camera angles.
 quad([x-.045,y,z],[x+.045,y,z],[mid[0]+.035,mid[1],mid[2]],[mid[0]-.035,mid[1],mid[2]],c);
 quad([mid[0]-.035,mid[1],mid[2]],[mid[0]+.035,mid[1],mid[2]],[tip[0]+.003,tip[1],tip[2]],[tip[0]-.003,tip[1],tip[2]],ctip);
 quad([x+.045,y,z],[x-.045,y,z],[mid[0]-.035,mid[1],mid[2]],[mid[0]+.035,mid[1],mid[2]],c);
 quad([mid[0]+.035,mid[1],mid[2]],[mid[0]-.035,mid[1],mid[2]],[tip[0]-.003,tip[1],tip[2]],[tip[0]+.003,tip[1],tip[2]],ctip);
}
// Stateful leaves: detach from wind-bent crowns, drift in tilt direction, land, and accumulate.
if(systems.leaves&&systems.trees){
 const dt=Math.max(0,Math.min(.08,t-leafClock));leafClock=t;
 const spawn=i=>{
  let tree=i%6,tx=tree%2?5.7:-5.7,tz=-3.8+Math.floor(tree/2)*3.5;
  let w=systems.wind?engine.wind(t,tx,tz):0;
  return {tree,x:tx+w*.32+Math.sin(i*12.9)*.5,y:1.1+Math.sin(i*2.1)*.32,z:tz+w*.1+Math.cos(i*7.4)*.48,
  vx:w*.40,vz:w*.13,vy:0,angle:i*1.27,rest:false};
 };
 while(leaves.length<170){let i=leaves.length;let leaf=spawn(i);
  // Pre-existing litter demonstrates pile formation immediately, while other leaves keep falling.
  if(i%4===0){leaf.rest=true;leaf.x+=(i%7)*.14;leaf.y=-1.525+(i%5)*.006;leaf.z+=(i%9)*.07;}
  else leaf.y-=i%5*.4;
  leaves.push(leaf);
 }
 for(let i=0;i<leaves.length;i++){
  let l=leaves[i],tx=l.tree%2?5.7:-5.7,tz=-3.8+Math.floor(l.tree/2)*3.5;
  if(!l.rest&&dt>0){
   let w=systems.wind?engine.wind(t,l.x,l.z):0;
   // Horizontal drag and turbulent gusts follow the same wind that bends the tree.
   l.vx+=(w*.56-l.vx*.65)*dt;
   l.vz+=(w*.17+Math.sin(t*3+i)*.16-l.vz*.72)*dt;
   l.vy+=(-3.5-l.vy*.12)*dt;
   l.x+=l.vx*dt;l.z+=l.vz*dt;l.y+=l.vy*dt;
   l.angle+=(1.2+Math.abs(w)*.7)*dt;
   if(l.y<=-1.525){l.y=-1.525+(i%6)*.007;l.vx=l.vz=l.vy=0;l.rest=true;}
  }
  const base=engine.palettes[world.season].leaf;
  const c=base.map((v,k)=>Math.min(255,Math.max(0,v+(i%4-2)*(k===0?12:7))));
  let dx=Math.cos(l.angle)*.095,dz=Math.sin(l.angle)*.08;
  if(l.rest){
   // Layered flat leaf quads overlap to form piles instead of vanishing on impact.
   let y=l.y+.004,rr=.10;
   quad([l.x-rr,y,l.z-.055],[l.x-rr,y,l.z+.055],[l.x+rr,y,l.z+.055],[l.x+rr,y,l.z-.055],c);
  }else{
   quad([l.x-dx,l.y,l.z-dz],[l.x+dx,l.y,l.z+dz],[l.x+dx*.7,l.y+.12,l.z+dz*.7],[l.x-dx*.7,l.y+.12,l.z-dz*.7],c);
   quad([l.x+dx,l.y,l.z+dz],[l.x-dx,l.y,l.z-dz],[l.x-dx*.7,l.y+.12,l.z-dz*.7],[l.x+dx*.7,l.y+.12,l.z+dz*.7],c);
  }
 }
}
scope.Sean3DLeafBurst=()=>{
 for(let i=0;i<leaves.length;i++)if(i%3!==0){let l=leaves[i];l.x+=world.windSpeed*(.3+(i%5)*.1);l.y=-1.525+(i%6)*.007;l.z+=(i%7)*.09;l.rest=true;}
};
// Rain droplets: gravity + wind advection; kinetic-energy-scaled splash rings.
if(world.weather!=='clear'){
 const count=world.weather==='thunder'?240:160;
 for(let i=0;i<count;i++){
  let x=((i*47)%191)/191*15-7.5,z=((i*89)%173)/173*15-7.5;
  const speed=14+((i*13)%17)*.55;
  const wind=systems.wind?engine.wind(t,x,z):0;
  let phase=(t*speed*.13+i*.067)%1;
  let travel=7.2*phase*phase; // downward acceleration from gravity
  let y=5.2-travel;
  x+=wind*(5.2-y)/speed*.9;
  if(y<-1.55)continue;
  const ke=.5*.00004*speed*speed; // illustrative kinetic energy of one droplet (joules)
  const length=.13+Math.min(.22,ke*25);
  const dx=wind*.014;
  quad([x-.015,y,z],[x+.015,y,z],[x+dx+.01,y+length,z],[x+dx-.01,y+length,z],[139,184,212]);
  if(i%12===0 && phase>.84){let impactAge=(phase-.84)/.16;
   let rr=.035+Math.min(.24,ke*14)*impactAge;
   let py=-1.49;
   for(let k=0;k<8;k++){let a=k*Math.PI/4,b=(k+1)*Math.PI/4;
    quad([x+Math.cos(a)*rr,py,z+Math.sin(a)*rr],[x+Math.cos(b)*rr,py,z+Math.sin(b)*rr],[x+Math.cos(b)*(rr+.018),py,z+Math.sin(b)*(rr+.018)],[x+Math.cos(a)*(rr+.018),py,z+Math.sin(a)*(rr+.018)],[150,183,196],'water');
   }
  }
 }
}
// Public API scene objects. This is live in the CPU renderer.
for(const obj of engine.objects.values()){
 let [x,y,z]=obj.position,sz=obj.size,c=obj.color;
 switch(obj.type){
 case 'tree':{renderBendingTree(x,z,t,sz*.55,c);break}
 case 'grass':case 'grassstrand':{let w=systems.wind?engine.wind(t,x,z)*.2:0;quad([x-.04,y,z],[x+.04,y,z],[x+w+.01,y+sz,z],[x+w-.01,y+sz,z],c);break}
 case 'hill':{sphere(x,y-sz*.65,z,sz*1.3,c,obj.segments,8);break}
 case 'sphere':{sphere(x,y,z,sz*.5,c,obj.segments,10);break}
 case 'water':{
 const cols=30,rows=14;
 for(let a=0;a<cols;a++)for(let b=0;b<rows;b++){
  let x0=x+(a/cols-.5)*obj.width,x1=x+((a+1)/cols-.5)*obj.width;
  let z0=z+(b/rows-.5)*obj.depth,z1=z+((b+1)/rows-.5)*obj.depth;
  const wave=(xx,zz)=>.025*Math.sin(xx*6+t*2.2)+.018*Math.sin(zz*8-t*3.4)+.012*Math.sin((xx+zz)*12+t*4);
  const h00=y+wave(x0,z0),h01=y+wave(x0,z1),h11=y+wave(x1,z1),h10=y+wave(x1,z0);
  const chlor=world.chlorine,dirty=world.dirtyWater;
  const base=[85-chlor*32+dirty*48,106+chlor*34-dirty*30,115+chlor*79-dirty*38];
  const sparkle=Math.max(0,Math.sin(x0*13+t*3)*Math.cos(z0*11-t*2))**15*110;
  const color=base.map(v=>Math.max(0,Math.min(255,v+sparkle)));
  quad([x0,h00,z0],[x0,h01,z1],[x1,h11,z1],[x1,h10,z0],color,'water');
 }
 break}
case 'road':{box(x,y,z,obj.width,.08,obj.depth,c);break}
 default:{box(x,y,z,obj.width,obj.height,obj.depth,c);break}
 }
}
for(let i=0;i<4;i++){let a=i*Math.PI/2+t*.45;sphere(Math.cos(a)*1.7,.8+Math.sin(t*1.2+i)*.14,Math.sin(a)*1.5,.16,[251,134,226],10,7)}}function resize(){let s=+res.value;W=Math.round(960/s);H=Math.round(540/s);canvas.width=W;canvas.height=H;img=ctx.createImageData(W,H);zbuf=new Float32Array(W*H)}function camera(){let eye=add(target,[dist*Math.sin(az)*Math.cos(el),dist*Math.sin(el)+2.0,dist*Math.cos(az)*Math.cos(el)]),forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);return {eye,right,up,forward}}function project(p,cam){let d=sub(p,cam.eye),x=dot(d,cam.right),y=dot(d,cam.up),z=dot(d,cam.forward);return {x:W/2+x*(H*.99)/z,y:H/2-y*(H*.99)/z,z}}function paint(x,y,z,color,alpha=1){let k=y*W+x;if(z>=zbuf[k])return;zbuf[k]=z;let q=k*4;img.data[q]=img.data[q]*(1-alpha)+color[0]*alpha;img.data[q+1]=img.data[q+1]*(1-alpha)+color[1]*alpha;img.data[q+2]=img.data[q+2]*(1-alpha)+color[2]*alpha;img.data[q+3]=255}function draw(a,b,c,color,alpha=1){let area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(area)<1e-6)return;let x0=clamp(Math.floor(Math.min(a.x,b.x,c.x)),0,W-1),x1=clamp(Math.ceil(Math.max(a.x,b.x,c.x)),0,W-1),y0=clamp(Math.floor(Math.min(a.y,b.y,c.y)),0,H-1),y1=clamp(Math.ceil(Math.max(a.y,b.y,c.y)),0,H-1);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){let px=x+.5,py=y+.5,u=((b.x-px)*(c.y-py)-(b.y-py)*(c.x-px))/area,v=((c.x-px)*(a.y-py)-(c.y-py)*(a.x-px))/area,w=1-u-v;if(u<0||v<0||w<0)continue;let inv=u/a.z+v/b.z+w/c.z;if(inv<=0)continue;let z=1/inv;let f=fog.checked?clamp((z-8)/20,0,.75):0;paint(x,y,z,color.map((n,i)=>n*(1-f)+[24,37,69][i]*f),alpha)}}function clipNear(poly,cam,near=.15){let out=[];const depth=p=>dot(sub(p,cam.eye),cam.forward);for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],da=depth(a),db=depth(b),inside=da>=near;if(inside)out.push(a);if((da>=near)!=(db>=near)){let t=(near-da)/(db-da);out.push(add(a,mul(sub(b,a),t)))}}return out}function render(){let d=img.data;for(let y=0;y<H;y++){let t=y/H;for(let x=0;x<W;x++){let k=(y*W+x)*4;d[k]=Math.round(13+25*t);d[k+1]=Math.round(23+31*t);d[k+2]=Math.round(49+39*t);d[k+3]=255}}zbuf.fill(Infinity);let cam=camera();
if(systems.sky){
 const hash=(x,y)=>{let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
 const noise=(x,y)=>{let ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
  let a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
  return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy};
 const fbm=(x,y)=>{let v=0,a=.55;for(let j=0;j<4;j++){v+=a*noise(x,y);x=x*2.07+7.1;y=y*2.03+3.4;a*=.5;}return v};
 const phase=world.time*2*Math.PI,day=Math.max(0,Math.sin(phase)),night=1-day;
 for(let y=0;y<H;y++){let t=y/H;for(let x=0;x<W;x++){let k=(y*W+x)*4;d[k]=18+day*(85+35*t);d[k+1]=25+day*(120+32*t);d[k+2]=48+day*(168+12*t);d[k+3]=255}}
 // Layered cloud density from fractal Brownian motion, sun-facing illumination and storm darkness.
 const weather=world.weather,storm=weather==='thunder',coverage=world.cloudCoverage;
 const flash=storm&&Math.sin(clock*1.83)> .997 ? 115:0;
 for(let yy=0;yy<H;yy+=2)for(let xx=0;xx<W;xx+=2){
  let ux=(xx/W-.5)*4+az*.65+clock*world.windSpeed*.003;
  let uy=(yy/H-.48)*2.3+el*.3;
  let density=fbm(ux*1.7,uy*1.7);
  let detail=fbm(ux*5.1+11,uy*5.1+4);
  let cloud=Math.max(0,Math.min(1,(density*.83+detail*.17-(.55-coverage*.22))*5));
  cloud*=Math.max(0,Math.min(1,(.85-yy/H)*2.1));
  let shade=storm?85:weather==='rain'?150:228;
  let lightEdge=Math.max(0,detail-density)*48;
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
   let x=xx+dx,y=yy+dy;if(x>=W||y>=H)continue;let k=(y*W+x)*4;
   for(let c=0;c<3;c++)d[k+c]=d[k+c]*(1-cloud*.91)+(shade+lightEdge+(c===2?7:0))*cloud*.91+flash;
  }
 }
 const disk=(direction,r,color)=>{let worldPoint=add(cam.eye,mul(direction,500)),p=project(worldPoint,cam);if(p.z<=0)return;let cx=Math.round(p.x),cy=Math.round(p.y);for(let y=Math.max(0,cy-r);y<Math.min(H,cy+r);y++)for(let x=Math.max(0,cx-r);x<Math.min(W,cx+r);x++){let rr=(x-cx)**2+(y-cy)**2;if(rr<r*r){let k=(y*W+x)*4;let glow=rr<(r*.6)**2?1:.6;d[k]=Math.min(255,color[0]*glow);d[k+1]=Math.min(255,color[1]*glow);d[k+2]=Math.min(255,color[2]*glow)}}};
 disk(norm(V(Math.cos(phase),Math.sin(phase),-.35)),Math.max(3,Math.round(H*.035)),[255,228,154]);
 disk(norm(V(-Math.cos(phase),-Math.sin(phase),.35)),Math.max(2,Math.round(H*.025)),[207,223,250]);
 if(night>.2)for(let i=0;i<130;i++){let dir=norm(V(Math.sin(i*127.1)*2-1,Math.cos(i*33.1),Math.sin(i*47.7)));let p=project(add(cam.eye,mul(dir,500)),cam);if(p.z>0&&p.x>=0&&p.x<W&&p.y>=0&&p.y<H){let k=(Math.floor(p.y)*W+Math.floor(p.x))*4;d[k]=Math.min(255,d[k]+night*130);d[k+1]=Math.min(255,d[k+1]+night*140);d[k+2]=Math.min(255,d[k+2]+night*160)}}
}
build(clock);for(let tri of tris){let n=norm(cross(sub(tri.b,tri.a),sub(tri.c,tri.a)));let center=mul(add(add(tri.a,tri.b),tri.c),1/3);if(dot(n,sub(cam.eye,center))<=0)continue;let diffuse=Math.max(0,dot(n,SUN)),view=norm(sub(cam.eye,center)),half=norm(add(SUN,view)),spec=Math.pow(Math.max(0,dot(n,half)),28);let daylight=systems.dayNight?Math.max(0,Math.sin(world.time*Math.PI*2)):1;let shade=(light.checked?.24+diffuse*.76:1)*(.18+.82*daylight)*(world.weather==='thunder'?.55:world.weather==='rain'?.76:1);let col=tri.color.map(v=>clamp(v*shade+(light.checked?spec*65:0),0,255));let poly=clipNear([tri.a,tri.b,tri.c],cam);for(let i=1;i<poly.length-1;i++)draw(project(poly[0],cam),project(poly[i],cam),project(poly[i+1],cam),col,tri.kind==='water'?.55+.35*world.dirtyWater:1)}ctx.putImageData(img,0,0)}let dragging=false,px=0,py=0;canvas.addEventListener('pointerdown',e=>{dragging=true;px=e.clientX;py=e.clientY;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointermove',e=>{if(!dragging)return;az+=(e.clientX-px)*.008;el=clamp(el+(e.clientY-py)*.006,-1.25,1.25);px=e.clientX;py=e.clientY});canvas.addEventListener('wheel',e=>{e.preventDefault();dist=clamp(dist*Math.exp(e.deltaY*.001),5,28)},{passive:false});dom.querySelector('#reset').onclick=()=>{az=.52;el=.32;dist=13;target=[0,0,0]};dom.querySelector('#pause').onclick=()=>{paused=!paused;dom.querySelector('#pause').textContent=paused?'Resume':'Pause'};dom.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(k===' '){e.preventDefault();dom.querySelector('#pause').click()}let v=.25;if(k==='w'||k==='arrowup')target[2]-=v;if(k==='s'||k==='arrowdown')target[2]+=v;if(k==='a'||k==='arrowleft')target[0]-=v;if(k==='d'||k==='arrowright')target[0]+=v});res.onchange=resize;resize();function loop(now){let dt=Math.min((now-last)/1000,.05);last=now;if(!paused&&spin.checked){clock+=dt;if(systems.dayNight)world.time=(world.time+dt/world.dayLength)%1;}render();frameCount++;if(now-fpsTime>750){fps=Math.round(frameCount*1000/(now-fpsTime));frameCount=0;fpsTime=now;stats.textContent=`${fps} FPS · ${tris.length.toLocaleString()} triangles · ${W}×${H}`}scheduleFrame(loop)}scheduleFrame(loop)})();

};
/* Sean3D V2: original software engine plus optional native WebGPU raymarcher. No WebGL, Three.js, imports or CDN. */
(async()=>{
const hostCanvas=dom.querySelector('#view');
const canvas=document.createElement('canvas'),status=dom.querySelector('#stats');
const gpuLabel=dom.querySelector('#backend');
const meta=dom.querySelector('meta#Sean3d');
const pref=(name,defaultValue)=>{const v=meta?.getAttribute(name);return v===null?defaultValue:/^(true|1|yes)$/i.test(v.trim())};
const wantGPU=new URLSearchParams(location.search).has('gpu') || pref('gpu_accelleration',false);
const wantSky=pref('sky',true),wantHyper=pref('hyperrealisticsystems',true);
if(!wantGPU){gpuLabel.textContent='CPU software renderer (visible default)';startSoftware();return;}
if(!navigator.gpu || !global.isSecureContext){gpuLabel.textContent='Software CPU (WebGPU unavailable / insecure context)';startSoftware();return;}
let adapter,device;
try{adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!adapter)throw Error('No adapter');device=await adapter.requestDevice();}
catch(e){gpuLabel.textContent='Software CPU ('+e.message+')';startSoftware();return;}
const context=canvas.getContext('webgpu');if(!context){gpuLabel.textContent='Software CPU (no WebGPU context)';startSoftware();return;}
const format=navigator.gpu.getPreferredCanvasFormat();
const shader=`
struct Params { viewport:vec4f, camera:vec4f, options:vec4f, environment:vec4f, weather:vec4f };
@group(0) @binding(0) var<uniform> p:Params;
struct GPUObject {posType:vec4f, dimsMetal:vec4f, colorRough:vec4f};
@group(0) @binding(1) var<storage,read> sceneObjects:array<GPUObject>;

struct Out { @builtin(position) pos:vec4f, @location(0) uv:vec2f };
@vertex fn vertex(@builtin(vertex_index) i:u32)->Out {
 var xy=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));
 var o:Out;o.pos=vec4f(xy[i],0.,1.);o.uv=xy[i];return o;
}
fn rotY(v:vec3f,a:f32)->vec3f {let c=cos(a);let s=sin(a);return vec3f(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
fn sdBox(p:vec3f,b:vec3f)->f32 {let q=abs(p)-b;return length(max(q,vec3f(0.)))+min(max(q.x,max(q.y,q.z)),0.);}
fn sdSphere(p:vec3f,r:f32)->f32{return length(p)-r;}
fn sdCapsule(p:vec3f,a:vec3f,b:vec3f,r:f32)->f32{let pa=p-a;let ba=b-a;let h=clamp(dot(pa,ba)/max(dot(ba,ba),.0001),0.,1.);return length(pa-ba*h)-r;}

fn scene(x:vec3f)->vec2f {
 var d=x.y+1.55;var mat=20.;
 // Repeated grass tufts, with blade height and upper bending driven by tree wind.
 // Ground height is -1.55; local grass stems rise above it.
 let cellId=floor(x.xz*3.6);let cellCenter=(cellId+vec2f(.5)) / 3.6;
 let hash=fract(sin(dot(cellId,vec2f(127.1,311.7)))*43758.5453);
 let grassHeight=.38+hash*.42;
 let wind=(.53*sin(p.options.x*1.5+cellCenter.x*.7+cellCenter.y*.4)+.24*sin(p.options.x*3.9+cellCenter.x*1.8-cellCenter.y*1.4))*p.environment.y;
 let above=clamp((x.y+1.55)/grassHeight,0.,1.);
 let sway=wind*.32*above*above;
 let horizontal=length(x.xz-cellCenter-vec2f(sway,sway*.34));
 let grassBlade=max(horizontal-(.055*(1.-above)+.009),max(-x.y-1.55,x.y+1.55-grassHeight));
 if(grassBlade<d){d=grassBlade;mat=21.;}
 // Procedural asphalt highway and concrete sidewalk, laid across the ground
 let asphalt=sdBox(x-vec3f(0.,-1.534,-5.0),vec3f(13.,.018,1.05));
 if(asphalt<d){d=asphalt;mat=10.;}
 let walkway=sdBox(x-vec3f(0.,-1.531,4.0),vec3f(13.,.022,.85));
 if(walkway<d){d=walkway;mat=11.;}
 // SDF trees: tapered trunks and layered irregular canopy spheres
 for(var j:i32=0;j<6;j=j+1){
  let fi=f32(j);let tx=select(-5.7,5.7,j%2==1);let tz=-3.8+f32(j/2)*3.5;
  let wind=(.53*sin(p.options.x*1.5+tx*.7+tz*.4)+.24*sin(p.options.x*3.9+tx*1.8-tz*1.4))*p.environment.y;
  let root=vec3f(tx,-1.53,tz);
  let mid=root+vec3f(wind*.13,1.3,wind*.04);
  let tip=root+vec3f(wind*.48,2.6,wind*.16);
  let trunk=min(sdCapsule(x,root,mid,.19),sdCapsule(x,mid,tip,.13));
  if(trunk<d){d=trunk;mat=12.;}
  let crown=sdSphere(x-tip,.78)+sin(x.x*12.+fi)*sin(x.y*10.)*sin(x.z*11.)*.04;
  if(crown<d){d=crown;mat=13.;}
  for(var branch:i32=0;branch<3;branch=branch+1){
   let a=f32(branch)*2.094+fi;let end=tip+vec3f(cos(a)*.68,-.28,sin(a)*.68);
   let twig=sdCapsule(x,mid+vec3f(0.,.5,0.),end,.07);
   if(twig<d){d=twig;mat=12.;}
   let cluster=sdSphere(x-end,.58);
   if(cluster<d){d=cluster;mat=13.;}
  }
  // Detached leaves, drifting independently and descending under gravity.
  for(var leaf:i32=0;leaf<4;leaf=leaf+1){
   let phase=fract(p.options.x*.12+fi*.37+f32(leaf)*.21);
   let px=tip.x+sin(fi*12.9+f32(leaf)*2.1)*.6+phase*p.environment.y*1.3;
   let pz=tip.z+cos(fi*7.3+f32(leaf)*3.7)*.5+sin(p.options.x*1.8+fi)*.2;
   let py=max(-1.52,tip.y-5.2*phase*phase);
   let petal=sdBox(x-vec3f(px,py,pz),vec3f(.10,.016,.065));
   if(petal<d){d=petal;mat=13.;}
  }
 }
 // Distant hills with rounded contours and city blocks
 for(var j:i32=0;j<10;j=j+1){
  let a=f32(j)*2.3999632;let rad=10.+f32(j%3)*1.8;
  let hp=vec3f(cos(a)*rad,-2.55+f32(j%3)*.18,sin(a)*rad);
  let hill=sdSphere(x-hp,2.1+f32(j%3)*.55);
  if(hill<d){d=hill;mat=14.;}
 }
 for(var j:i32=0;j<15;j=j+1){
  let bx=-12.+f32(j%5)*2.25;let bz=-11.+f32(j/5)*2.25;
  let height=1.8+f32((j*13)%9)*.48;
  let city=sdBox(x-vec3f(bx,-1.55+height*.5,bz),vec3f(.7,height*.5,.675));
  if(city<d){d=city;mat=15.;}
 }
 // Showcase PC on a desk with metallic chassis and monitor.
 let desk=sdBox(x-vec3f(0.,-.69,3.15),vec3f(1.3,.085,.75));if(desk<d){d=desk;mat=16.;}
 let chassis=sdBox(x-vec3f(-.72,-.07,3.18),vec3f(.275,.54,.425));if(chassis<d){d=chassis;mat=17.;}
 let panel=sdBox(x-vec3f(-.72,-.06,3.625),vec3f(.215,.425,.014));if(panel<d){d=panel;mat=18.;}
 let display=sdBox(x-vec3f(.40,.20,3.38),vec3f(.725,.44,.06));if(display<d){d=display;mat=17.;}
 let glass=sdBox(x-vec3f(.40,.20,3.445),vec3f(.64,.365,.013));if(glass<d){d=glass;mat=19.;}
 let stand=sdBox(x-vec3f(.40,-.31,3.38),vec3f(.06,.125,.06));if(stand<d){d=stand;mat=17.;}
 let keyboard=sdBox(x-vec3f(.42,-.57,4.),vec3f(.575,.035,.18));if(keyboard<d){d=keyboard;mat=18.;}
 // Custom scene objects uploaded from JavaScript, including metallicity and roughness.
 for(var k:u32=0u;k<u32(p.environment.z);k=k+1u){
  let ob=sceneObjects[k];let q=x-ob.posType.xyz;
  var objDist=sdBox(q,max(ob.dimsMetal.xyz*.5,vec3f(.01)));
  if(ob.posType.w>1.5&&ob.posType.w<2.5){objDist=sdSphere(q,ob.dimsMetal.x*.5);}
  if(ob.posType.w>2.5&&ob.posType.w<3.5){objDist=sdSphere(q+vec3f(0.,ob.dimsMetal.x*.75,0.),ob.dimsMetal.x*1.3);}
  if(ob.posType.w>3.5&&ob.posType.w<4.5){
   let wave=.023*sin(q.x*7.+p.options.x*2.3)+.018*sin(q.z*8.-p.options.x*3.1);
   objDist=sdBox(q-vec3f(0.,wave,0.),vec3f(ob.dimsMetal.x*.5,.022,ob.dimsMetal.z*.5));
  }
  if(objDist<d){d=objDist;mat=select(100.+f32(k),22.,ob.posType.w>3.5&&ob.posType.w<4.5);}
 }
 let platform=sdBox(x-vec3f(0.,-1.24,0.),vec3f(2.5,.3,2.));
 if(platform<d){d=platform;mat=2.;}
 let deck=sdBox(x-vec3f(0.,-.91,0.),vec3f(2.31,.07,1.81));
 if(deck<d){d=deck;mat=3.;}
 let cube=sdBox(rotY(x-vec3f(-1.2,-.12,0.),p.options.x*.3),vec3f(.79));
 if(cube<d){d=cube;mat=4.;}
 let ball=sdSphere(x-vec3f(1.13,.12,0.),1.02);
 if(ball<d){d=ball;mat=5.;}
 let sunball=sdSphere(x-vec3f(0.,1.65,0.),.29);
 if(sunball<d){d=sunball;mat=6.;}
 for(var i:i32=0;i<9;i=i+1){let a=f32(i)*6.2831853/9.+p.options.x*.12;let pos=vec3f(cos(a)*3.35,-1.1,sin(a)*2.8);let pillar=sdBox(x-pos,vec3f(.13,.45,.13));if(pillar<d){d=pillar;mat=7.;}let cap=sdSphere(x-pos-vec3f(0.,.51,0.),.19);if(cap<d){d=cap;mat=8.;}}
 for(var i:i32=0;i<4;i=i+1){let a=f32(i)*1.5708+p.options.x*.28;let pos=vec3f(cos(a)*1.8,.85+sin(p.options.x+f32(i))*.13,sin(a)*1.6);let orb=sdSphere(x-pos,.16);if(orb<d){d=orb;mat=9.;}}
 return vec2f(d,mat);
}
fn normal(x:vec3f)->vec3f {let e=.002;return normalize(vec3f(scene(x+vec3f(e,0.,0.)).x-scene(x-vec3f(e,0.,0.)).x,scene(x+vec3f(0.,e,0.)).x-scene(x-vec3f(0.,e,0.)).x,scene(x+vec3f(0.,0.,e)).x-scene(x-vec3f(0.,0.,e)).x));}
fn shadow(ro:vec3f,rd:vec3f)->f32 {var t=.025;var sh=1.;for(var i=0;i<36;i=i+1){let h=scene(ro+rd*t).x;sh=min(sh,14.*h/t);t+=clamp(h,.025,.35);if(h<.001||t>17.){break;}}return clamp(sh,0.,1.);}
fn ao(x:vec3f,n:vec3f)->f32 {var occ=0.;var weight=1.;for(var i=1;i<=4;i=i+1){let h=f32(i)*.13;occ+=(h-scene(x+n*h).x)*weight;weight*=.65;}return clamp(1.-occ*1.5,.35,1.);}
fn seasonalFoliage()->vec3f {
 let season=p.environment.w;
 if(season<.5){return vec3f(.29,.66,.30);}
 if(season<1.5){return vec3f(.045,.29,.075);}
 if(season<2.5){return vec3f(.72,.31,.055);}
 return vec3f(.39,.45,.40);
}
fn seasonalGrass()->vec3f {
 let season=p.environment.w;
 if(season<.5){return vec3f(.23,.49,.17);}
 if(season<1.5){return vec3f(.06,.27,.045);}
 if(season<2.5){return vec3f(.40,.39,.12);}
 return vec3f(.54,.58,.51);
}
fn material(id:f32,x:vec3f)->vec3f {
 if(id<1.5){let checker=(i32(floor(x.x))+i32(floor(x.z)))&1;return select(vec3f(.10,.16,.28),vec3f(.17,.25,.40),checker==1);}
 if(id<2.5){return vec3f(.16,.25,.46);}if(id<3.5){return vec3f(.36,.48,.72);}
 if(id<4.5){return vec3f(.34,.43,.55);}if(id<5.5){return vec3f(.035,.48,.95);}
 if(id<6.5){return vec3f(1.,.58,.12);}if(id<7.5){return vec3f(.24,.42,.69);}
 if(id<8.5){return vec3f(.11,.82,1.);}
 if(id<9.5){return vec3f(.16,.62,.29);}
 if(id<10.5){let noise=fract(sin(dot(floor(x.xz*30.),vec2f(127.1,311.7)))*43758.5453);let stripe=select(.0,1.,abs(fract(x.x*.23)-.5)<.014);return mix(vec3f(.075,.078,.09)+noise*.075,vec3f(.95,.78,.33),stripe);}
 if(id<11.5){let seam=select(.72,1.,abs(fract(x.x*.5)-.5)>.015);return vec3f(.44,.45,.46)*seam;}
 if(id<12.5){return vec3f(.23,.105,.048);}
 if(id<13.5){return seasonalFoliage()*(.86+.14*sin(x.x*17.)*sin(x.y*14.));}
 if(id<14.5){return seasonalGrass()*.95;}
 if(id<15.5){return vec3f(.34,.43,.52);}
 if(id<16.5){return vec3f(.38,.43,.47);}
 if(id<17.5){return vec3f(.66,.73,.79);}
 if(id<18.5){return vec3f(.14,.18,.22);}
 if(id<19.5){return vec3f(.025,.22,.34);}
 if(id<20.5){
 let n=fract(sin(dot(floor(x.xz*50.),vec2f(127.1,311.7)))*43758.5);
 let grass=seasonalGrass()*(.88+.2*n);
 var nearTrees=0.;for(var i:i32=0;i<6;i=i+1){let tx=select(-5.7,5.7,i%2==1);let tz=-3.8+f32(i/2)*3.5;nearTrees=max(nearTrees,1.-smoothstep(.5,3.5,distance(x.xz,vec2f(tx,tz))));}
 let leafSpot=step(.76,n)*nearTrees;
 return mix(grass,seasonalFoliage()*vec3f(1.13,.81,.53),leafSpot*.86);
 }
 if(id<21.5){return seasonalGrass()*vec3f(.83,1.12,.76);}
 if(id<22.5){return mix(vec3f(.37,.39,.40),vec3f(.08,.36,.68),p.weather.z); }
 if(id>=100.){let index=u32(id-100.);return sceneObjects[index].colorRough.xyz;}
 return vec3f(.4,.4,.4);
}
fn hash3(p:vec3f)->f32{return fract(sin(dot(p,vec3f(127.1,311.7,74.7)))*43758.5453);}
fn noise3(x:vec3f)->f32{let i=floor(x);let f=fract(x);let u=f*f*(vec3f(3.)-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3f(1.,0.,0.)),u.x),mix(hash3(i+vec3f(0.,1.,0.)),hash3(i+vec3f(1.,1.,0.)),u.x),u.y),
 mix(mix(hash3(i+vec3f(0.,0.,1.)),hash3(i+vec3f(1.,0.,1.)),u.x),mix(hash3(i+vec3f(0.,1.,1.)),hash3(i+vec3f(1.,1.,1.)),u.x),u.y),u.z);}
fn cloudDensity(p0:vec3f)->f32{
 var pos=p0;var value=0.;var weight=.52;
 for(var j=0;j<4;j=j+1){value+=noise3(pos)*weight;pos=pos*2.07+vec3f(13.,7.,19.);weight*=.48;}
 return clamp((value-(.62-p.weather.y*.32))*4.5,0.,1.);
}
fn sky(rd:vec3f)->vec3f {
 let t=clamp(rd.y*.5+.5,0.,1.);
 let a=p.environment.x*6.2831853;let sun=normalize(vec3f(cos(a),sin(a),-.35));let moon=-sun;
 let sunDot=max(dot(rd,sun),0.);let moonDot=max(dot(rd,moon),0.);
 let day=max(.0,sin(a));let daylight=mix(vec3f(.015,.025,.07),mix(vec3f(.30,.48,.75),vec3f(.015,.075,.23),pow(t,.65)),day);
 let sunDisk=smoothstep(.9991,.99985,sunDot)*vec3f(7.,4.3,1.9)*day;
 let sunGlow=pow(sunDot,32.)*vec3f(.5,.29,.12)*day;
 let moonDisk=smoothstep(.99945,.99975,moonDot)*vec3f(.45,.55,.72)*(1.-day);
 let stars=step(.9986,fract(sin(dot(floor(rd.xz*410.+rd.y*233.),vec2f(127.1,311.7)))*43758.5453));
 var col=daylight+sunDisk+sunGlow+moonDisk+vec3f(stars*.3)*(1.-day)*smoothstep(.15,.85,t);
 var opacity=0.;var clouds=vec3f(0.);
 if(rd.y>-.1){
 for(var j=0;j<5;j=j+1){
  let distance=12.+f32(j)*4.;let sample=rd*distance+vec3f(p.options.x*.055*p.environment.y,3.7,0.);
  let density=cloudDensity(sample*.19)*(.20+max(rd.y,0.)*.11);
  let lighting=.55+.45*max(dot(rd,normalize(vec3f(-.5,.9,-.65))),0.);
  let storm=select(1.,.45,p.weather.x>1.5);
  let c=vec3f(.86,.89,.92)*lighting*storm;
  clouds+=c*density*(1.-opacity);opacity+=density*(1.-opacity);
 }
 }
 col=mix(col,clouds,clamp(opacity,0.,.93));
 return col;
}
fn trace(ro:vec3f,rd:vec3f)->vec2f {var t=.01;for(var i=0;i<115;i=i+1){let h=scene(ro+rd*t);if(h.x<.0015*(1.+t*.08)){return vec2f(t,h.y);}t+=max(h.x*.8,.007);if(t>65.){break;}}return vec2f(-1.,0.);}
fn shade(ro:vec3f,rd:vec3f,hit:vec2f,secondary:bool)->vec3f {
 if(hit.x<0.){return sky(rd);}
 let x=ro+rd*hit.x;var n=normal(x);
 if(hit.y>=100.||(hit.y>16.5&&hit.y<19.5)){let micro=vec3f(sin(x.x*421.+x.z*231.),sin(x.y*357.+x.x*189.),sin(x.z*393.+x.y*271.));n=normalize(n+micro*.006);}let a=p.environment.x*6.2831853;let sun=normalize(vec3f(cos(a),sin(a),-.35));let v=-rd;let h=normalize(sun+v);
 let sh=select(1.,shadow(x+n*.01,sun),p.options.y>.5);let occ=ao(x,n);
 let base=material(hit.y,x);
 var metal=select(.04,.76,hit.y>3.5&&hit.y<5.5);
 var rough=select(.63,.20,hit.y>3.5&&hit.y<5.5);
 if(hit.y>16.5&&hit.y<17.5){metal=.95;rough=.12;}
 if(hit.y>18.5&&hit.y<19.5){metal=.2;rough=.09;}
 if(hit.y>21.5&&hit.y<22.5){metal=.28;rough=.06;}
 if(hit.y>=100.){let ob=sceneObjects[u32(hit.y-100.)];metal=clamp(ob.dimsMetal.w,0.,1.);rough=clamp(ob.colorRough.w,.035,1.);}
 let ndl=max(dot(n,sun),0.);let ndv=max(dot(n,v),.001);let ndh=max(dot(n,h),0.);let vdh=max(dot(v,h),0.);
 let alpha=rough*rough;let a2=alpha*alpha;
 let D=a2/(3.14159265*pow(max(ndh*ndh*(a2-1.)+1.,.001),2.));
 let k=pow(rough+1.,2.)/8.;
 let Gv=ndv/(ndv*(1.-k)+k);let Gl=ndl/(ndl*(1.-k)+k);
 let F0=mix(vec3f(.04),base,metal);let F=F0+(vec3f(1.)-F0)*pow(1.-vdh,5.);
 let specular=D*Gv*Gl*F/max(4.*ndv*ndl,.001);
 let diffuse=(vec3f(1.)-F)*(1.-metal)*base/3.14159265;
 var col=(diffuse+specular)*vec3f(1.,.94,.84)*ndl*sh*3.2+base*.13*occ*(1.-metal*.7);
 col*=.25+.75*max(0.,sin(a));
 if(hit.y>5.5&&hit.y<6.5){col+=vec3f(2.1,1.0,.24);}if(hit.y>7.5&&hit.y<8.5){col+=vec3f(.07,.5,.9);}if(hit.y>8.5&&hit.y<9.5){col+=vec3f(.08,.28,.15);}
 if(!secondary && metal>.15){let reflected=reflect(rd,n);let bounce=trace(x+n*.018,reflected);let reflectedCol=select(sky(reflected),material(bounce.y,x+reflected*max(bounce.x,0.)),bounce.x>0.);let fres=pow(1.-max(dot(n,v),0.),5.);col=mix(col,reflectedCol,clamp(metal*(.13+.65*fres)*(1.-rough*.65),0.,.7));}
 if(hit.y>21.5&&hit.y<22.5){
  let reflected=sky(reflect(rd,n));let fres=pow(1.-max(dot(n,v),0.),5.);
  let transparent=mix(base*.58,reflected,.14+.63*fres);
  col=mix(transparent,col,.35+.45*p.weather.w);
 }
 var fog=select(0.,1.-exp(-hit.x*hit.x*.0008),p.options.z>.5);
 if(hit.y>21.5&&hit.y<22.5){fog=0.;}
 return mix(col,sky(rd),fog);
}
@fragment fn fragment(i:Out)->@location(0) vec4f {
 let uv=i.pos.xy/p.viewport.xy;let screen=(uv*2.-1.)*vec2f(p.viewport.x/p.viewport.y,-1.);
 let az=p.camera.x;let el=p.camera.y;let dist=p.camera.z;
 let ro=vec3f(dist*sin(az)*cos(el),dist*sin(el)+2.,dist*cos(az)*cos(el));
 let f=normalize(-ro);let right=normalize(cross(f,vec3f(0.,1.,0.)));let up=cross(right,f);
 let rd=normalize(f+screen.x*right*.92+screen.y*up*.92);
 let hit=trace(ro,rd);var col=shade(ro,rd,hit,false);
 if(p.weather.x>.5){
  // Gravity-driven screen-space droplets: speed varies per drop, horizontal drift follows wind.
  // Impact energy E = 0.5 * mass * velocity^2 controls the size of splash rings.
  let storm=select(1.,1.55,p.weather.x>1.5);
  let density=170.*storm;
  let column=floor(uv.x*density);
  let seed=fract(sin(column*127.1+13.73)*43758.5453);
  let speed=(.72+seed*.65)*storm;
  let mass=.00004*(.65+seed*.7);
  let energy=.5*mass*pow(speed*22.,2.);
  let period=.34+seed*.29;
  let cycle=fract(p.options.x*speed*.8+seed*17.31);
  let dropY=cycle*1.4-.2;
  let windShift=p.environment.y*.022*cycle;
  let xDist=abs(uv.x-(column+seed*.72+.14)/density-windShift);
  let yDist=uv.y-dropY;
  let streakLength=.018+min(.075,energy*.75);
  let streak=(1.-smoothstep(.001,.004,xDist))*step(0.,yDist)*step(yDist,streakLength);
  col=mix(col,vec3f(.64,.80,.96),clamp(streak*.82,0.,.82));
  // Secondary staggered rain layer for depth and continuous falling motion.
  let grid=vec2f(floor((uv.x+p.environment.y*.012*p.options.x)*110.),floor((uv.y-p.options.x*speed*.85)*65.));
  let scatter=fract(sin(dot(grid,vec2f(127.1,311.7)))*43758.5453);
  col=mix(col,vec3f(.54,.68,.83),step(.975,scatter)*.24);
  // Surface impact rings appear when the falling drop reaches the lower image region.
  let impactAge=fract(cycle-.87);
  let splashRadius=(.006+min(.023,energy*.22))*impactAge;
  let splashPos=vec2f((column+seed*.72+.14)/density+p.environment.y*.022, .88);
  let offset=(uv-splashPos)*vec2f(p.viewport.x/p.viewport.y,1.);
  let radius=length(offset);
  let ring=(1.-smoothstep(.001,.003,abs(radius-splashRadius)))*step(.87,cycle)*step(uv.y,.98);
  col=mix(col,vec3f(.72,.88,.98),ring*.55);
  if(p.weather.x>1.5&&sin(p.options.x*1.83)>.998){col+=vec3f(.65,.68,.78);}
 }if(p.options.w<.5 && hit.x<0.){col=vec3f(.035,.045,.075);}
 col=col/(col+vec3f(1.));col=pow(col,vec3f(1./2.2));
 let vig=1.-.17*dot(uv*2.-1.,uv*2.-1.);return vec4f(col*vig,1.);
}`;
let pipeline,bindGroup,uniform,objectBuffer;
try{
const module=device.createShaderModule({code:shader});
const info=await module.getCompilationInfo();const errors=info.messages.filter(m=>m.type==='error');if(errors.length)throw Error(errors.map(m=>m.message).join('; '));
pipeline=device.createRenderPipeline({layout:'auto',vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'fragment',targets:[{format}]},primitive:{topology:'triangle-list'}});
uniform=device.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
objectBuffer=device.createBuffer({size:32*48,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
bindGroup=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniform}},{binding:1,resource:{buffer:objectBuffer}}]});
}catch(e){gpuLabel.textContent='GPU initialization failed; switching to CPU';console.error(e);startSoftware();return;}
let az=.52,el=.32,dist=13,clock=0,last=performance.now(),paused=false,drag=false,px=0,py=0,frames=0,stamp=last,probeFrames=0,probeStarted=false,failed=false;
const res=dom.querySelector('#res');function resize(){const scale=Number(res.value)||2;canvas.width=Math.round(960/scale);canvas.height=Math.round(540/scale);hostCanvas.width=canvas.width;hostCanvas.height=canvas.height;context.configure({device,format,alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});}res.onchange=resize;resize();
hostCanvas.addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY;hostCanvas.setPointerCapture?.(e.pointerId)});hostCanvas.addEventListener('pointerup',()=>drag=false);hostCanvas.addEventListener('pointermove',e=>{if(!drag)return;az+=(e.clientX-px)*.008;el=Math.max(-1.25,Math.min(1.25,el+(e.clientY-py)*.006));px=e.clientX;py=e.clientY});hostCanvas.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(5,Math.min(28,dist*Math.exp(e.deltaY*.001)))},{passive:false});
dom.querySelector('#reset').onclick=()=>{az=.52;el=.32;dist=13};dom.querySelector('#pause').onclick=()=>{paused=!paused;dom.querySelector('#pause').textContent=paused?'Resume':'Pause'};dom.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();dom.querySelector('#pause').click()}});
gpuLabel.textContent='Native WebGPU · raymarching · shadows · AO · reflections';
function frame(now){if(failed)return;const dt=Math.min((now-last)/1000,.05);last=now;if(!paused&&dom.querySelector('#spin').checked)clock+=dt;
const world=scope.Sean3D.world,sys=scope.Sean3D.systems;
if(!paused&&sys.dayNight)world.time=(world.time+dt/world.dayLength)%1;
const objectData=new Float32Array(32*12);let objectCount=0;
for(const ob of scope.Sean3D.objects.values()){
 if(objectCount>=32)break;let i=objectCount*12;
 let type=ob.type==='sphere'?2:ob.type==='hill'?3:ob.type==='water'?4:1;
 objectData.set([...ob.position,type,ob.width,ob.height,ob.depth,ob.metallic,...ob.color.map(v=>v/255),ob.roughness],i);
 objectCount++;
}
device.queue.writeBuffer(objectBuffer,0,objectData);
const values=new Float32Array([canvas.width,canvas.height,0,0,az,el,dist,0,clock,dom.querySelector('#light').checked?1:0,dom.querySelector('#fog').checked?1:0,sys.sky?1:0,world.time,world.windSpeed,objectCount,['spring','summer','autumn','winter'].indexOf(world.season),['clear','rain','thunder'].indexOf(world.weather),world.cloudCoverage,world.chlorine,world.dirtyWater]);device.queue.writeBuffer(uniform,0,values);
const encoder=device.createCommandEncoder(),texture=context.getCurrentTexture(),pass=encoder.beginRenderPass({colorAttachments:[{view:texture.createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:1}}]});pass.setPipeline(pipeline);pass.setBindGroup(0,bindGroup);pass.draw(3);pass.end();
// One-time GPU output health check: a successfully compiled pipeline can still output black.
let readback=null;
if(!probeStarted && ++probeFrames===20){
 probeStarted=true;readback=device.createBuffer({size:256,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
 encoder.copyTextureToBuffer({texture,origin:{x:Math.floor(canvas.width/2),y:Math.floor(canvas.height/2),z:0}},{buffer:readback,bytesPerRow:256},{width:1,height:1,depthOrArrayLayers:1});
}
device.queue.submit([encoder.finish()]);
try{hostCanvas.getContext('2d').drawImage(canvas,0,0,hostCanvas.width,hostCanvas.height);}catch(copyError){gpuLabel.textContent='GPU presentation failed; CPU fallback';failed=true;startSoftware();return;}
if(readback){readback.mapAsync(GPUMapMode.READ).then(()=>{
 const pixel=new Uint8Array(readback.getMappedRange()).slice(0,4);readback.unmap();readback.destroy();
 if(pixel[0]+pixel[1]+pixel[2]<5){failed=true;gpuLabel.textContent='GPU output was blank; automatic CPU fallback';
 startSoftware();}
 }).catch(e=>console.warn('GPU output check unavailable',e));}
frames++;if(now-stamp>800){status.textContent=Math.round(frames*1000/(now-stamp))+' FPS · '+canvas.width+'×'+canvas.height;frames=0;stamp=now;}scheduleFrame(frame)}scheduleFrame(frame);
function startSoftware(){scope.Sean3DSoftwareStart?.()}
})();

scope.Sean3D.createNewObjects("sphere",{position:[1.55,.30,3.3],size:.60,color:[207,220,235],metallic:.98,roughness:.075});
scope.Sean3D.createNewObjects("water",{position:[0,-1.48,6.1],width:5.2,depth:2.1,height:.08,color:[90,115,128],metallic:.18,roughness:.06});



 instance.backendStatus=control('backend').textContent;
 instances.add(instance);if(!api.defaultRenderer)api.defaultRenderer=instance;
 return instance;
}
const api={version:'10.0-native-multicanvas',defaultRenderer:null,createRenderer,
 get objects(){return this.defaultRenderer?.objects},get world(){return this.defaultRenderer?.world},get systems(){return this.defaultRenderer?.systems}};
for(const method of ['createNewObjects','updateObject','removeObject','initSystems','setSeason','setWeather','setWind','setTime','setSkybox','enableWindAudio'])api[method]=(...args)=>api.defaultRenderer?.[method](...args);
global.Sean3D=api;
})(window);
