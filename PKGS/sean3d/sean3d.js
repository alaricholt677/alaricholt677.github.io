/* Sean3D reusable canvas engine, compatibility rebuild. Pure JS Canvas 2D. */
(function(global){'use strict';
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const palettes={spring:['#4e9b56','#67b74b','#8dc66b'],summer:['#287b43','#398e3b','#4f9b49'],autumn:['#a56a2e','#8c8641','#bc7430'],winter:['#6c796b','#a5ac9b','#9d9484']};
const rand=(a,b)=>a+Math.random()*(b-a);
function meta(){const m=document.querySelector('meta#Sean3d');const get=(k,d)=>m?.getAttribute(k)??d;return {weather:get('weather','clear'),season:get('season','summer'),cloudCoverage:Number(get('clouds','.45')),chlorine:Number(get('chlorine','.35')),dirtyWater:Number(get('dirty_water','.05')),windSpeed:1.4,time:.3,gpu_accelleration:get('gpu_accelleration','false')==='true',sky:get('sky','true')!=='false',hyperrealisticsystems:get('hyperrealisticsystems','true')!=='false',grass:get('grass','true')!=='false',trees:get('trees','true')!=='false',leaves:get('leaves','true')!=='false',rainIntensity:Number(get('rain_intensity','1')),dayNight:get('day_night','true')!=='false',dayLength:Number(get('day_length','240'))};}
class Renderer{
 constructor(opts={}){this.canvas=typeof opts.canvas==='string'?document.querySelector(opts.canvas):opts.canvas;if(!(this.canvas instanceof HTMLCanvasElement))throw Error('Sean3D: supply a canvas element');this.ctx=this.canvas.getContext('2d');if(!this.ctx)throw Error('Sean3D: Canvas 2D unavailable');this.world={...meta(),...opts.world};if(opts.world?.clouds!==undefined)this.world.cloudCoverage=Number(opts.world.clouds);this.requestedBackend=opts.backend||(this.world.gpu_accelleration?'webgpu':'cpu');this.backend='cpu';this.backendStatus=this.requestedBackend==='webgpu'?'WebGPU initialization requested':'CPU Canvas 2D';this.objects=new Map();this.next=1;this.running=false;this.last=0;this.t=0;this.camera={x:0,y:3.8,z:-11,yaw:0,pitch:-.11,fov:440,...opts.camera};this.rain=Array.from({length:210},()=>({x:Math.random(),y:Math.random(),z:rand(.4,1.7)}));this.leaves=[];this.fallenLeaves=[];this.leafClock=0;this.grass=[];this.audioContext=null;this.audioNode=null;this._seedGrass();this._buildWorld();this._bind();if(opts.autostart!==false)this.start();if(this.requestedBackend==='webgpu')queueMicrotask(()=>this._initGPU());}
 _seedGrass(){let seed=17;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<550;i++)this.grass.push({x:(rnd()-.5)*42,z:rnd()*40-4,h:.35+rnd()*.9,phase:rnd()*TAU});}
 _buildWorld(){this.city=[];let seed=911;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<35;i++){let x=(i%7-3)*5.4+14,z=Math.floor(i/7)*7+17;this.city.push({position:[x,0,z],width:2.8+rnd()*1.7,height:3+rnd()*13,depth:3+rnd()*2,color:[80+rnd()*35,98+rnd()*35,115+rnd()*45],metallic:.4});}}
 _city(){for(const o of this.city)this._box(o);for(let i=0;i<3;i++){const x=13+i*5.4;this._poly([[x,-.12,5],[x+2.2,-.12,5],[x+2.2,-.12,60],[x,-.12,60]],'#626a70');this._line([x+1.1,-.1,5],[x+1.1,-.1,60],'rgba(245,230,165,.7)',.6);}}
 _bind(){this._down=null;this.canvas.style.touchAction='none';this.canvas.addEventListener('pointerdown',e=>{this._down=[e.clientX,e.clientY];this.canvas.setPointerCapture(e.pointerId)});this.canvas.addEventListener('pointerup',()=>this._down=null);this.canvas.addEventListener('pointermove',e=>{if(!this._down)return;this.camera.yaw+=(e.clientX-this._down[0])*.005;this.camera.pitch=clamp(this.camera.pitch-(e.clientY-this._down[1])*.004,-1,1);this._down=[e.clientX,e.clientY]});this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.camera.z+=Math.sign(e.deltaY)*.65},{passive:false});}
 createNewObjects(type,settings={}){const id='object_'+this.next++;this.objects.set(id,{type,position:[0,0,5],size:1,color:[170,185,200],metallic:0,roughness:.6,...settings});return id;}
 updateObject(id,settings){const o=this.objects.get(id);if(!o)return false;Object.assign(o,settings);return true;}
 removeObject(id){return this.objects.delete(id)}
 initSystems(settings={}){Object.assign(this.world,settings);return this}
 setWeather(v){if(['clear','rain','thunder'].includes(v))this.world.weather=v;return this}
 setSeason(v){if(palettes[v])this.world.season=v;return this}
 setWind(v){this.world.windSpeed=clamp(Number(v)||0,0,12);return this}
 setTime(v){this.world.time=((Number(v)%1)+1)%1;return this}
 setSkybox(v){this.world.skybox=v;return this}
 setGPUAcceleration(enabled){this.world.gpu_accelleration=!!enabled;this.requestedBackend=enabled?'webgpu':'cpu';this.backendStatus=enabled?'WebGPU initialization requested':'CPU Canvas 2D';if(enabled)this._initGPU();else if(this._gpu){this._gpu.overlay.remove();this._gpu=null;this.backend='cpu';}return this}
 enableWindAudio(){if(this.audioContext)return Promise.resolve(true);const A=window.AudioContext||window.webkitAudioContext;if(!A)return Promise.resolve(false);const ac=new A(),len=ac.sampleRate*3,buf=ac.createBuffer(1,len,ac.sampleRate),out=buf.getChannelData(0);let lp=0;for(let i=0;i<len;i++){const noise=Math.random()*2-1;lp=lp*.97+noise*.03;out[i]=lp*.85+noise*.045;}const source=ac.createBufferSource();source.buffer=buf;source.loop=true;const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=700;const gain=ac.createGain();gain.gain.value=.12;source.connect(filter).connect(gain).connect(ac.destination);source.start();this.audioContext=ac;this.audioNode={source,gain};return ac.resume().then(()=>true)}
 setWater(chlorine,dirt){this.world.chlorine=clamp(chlorine,0,1);this.world.dirtyWater=clamp(dirt,0,1);return this}
 addWaterRipple(x,z){this.leaves.push({ripple:true,x,z,age:0});return this}
 _project(x,y,z){let dx=x-this.camera.x,dy=y-this.camera.y,dz=z-this.camera.z;const a=this.camera.yaw,c=Math.cos(a),s=Math.sin(a);let xx=dx*c-dz*s,zz=dx*s+dz*c;const p=this.camera.pitch,cp=Math.cos(p),sp=Math.sin(p);let yy=dy*cp-zz*sp;zz=dy*sp+zz*cp;if(zz<=.15)return null;const f=Math.min(this.canvas.width,this.canvas.height)*1.08;return {x:this.canvas.width/2+xx*f/zz,y:this.canvas.height/2-yy*f/zz,z:zz};}
 _poly(points,color,alpha=1){const p=points.map(v=>this._project(...v));if(p.some(v=>!v))return;const c=this.ctx;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.moveTo(p[0].x,p[0].y);for(let i=1;i<p.length;i++)c.lineTo(p[i].x,p[i].y);c.closePath();c.fill();c.globalAlpha=1;}
 _line(a,b,color,width=1){const x=this._project(...a),y=this._project(...b);if(!x||!y)return;const c=this.ctx;c.strokeStyle=color;c.lineWidth=Math.max(.5,width*12/x.z);c.beginPath();c.moveTo(x.x,x.y);c.lineTo(y.x,y.y);c.stroke();}
 _box(o){const [x,y,z]=o.position,s=Number(o.size)||1;const w=o.width||s,h=o.height||s,d=o.depth||s;const color=Array.isArray(o.color)?`rgb(${o.color.join(',')})`:o.color;const dark='rgba(10,20,35,.36)';this._poly([[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y+h,z-d/2],[x-w/2,y+h,z-d/2]],color);this._poly([[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x+w/2,y+h,z+d/2],[x+w/2,y+h,z-d/2]],dark);this._poly([[x-w/2,y+h,z-d/2],[x+w/2,y+h,z-d/2],[x+w/2,y+h,z+d/2],[x-w/2,y+h,z+d/2]],'rgba(235,245,255,.24)');if(o.metallic>.5)this._line([x-w/2,y+h,z-d/2],[x+w/2,y+h,z-d/2],'rgba(255,255,255,.8)',1.8);}
 _tree(o){if(this.world.trees===false)return;const [x,y,z]=o.position;const size=o.size||3;const wind=this.world.windSpeed;const sway=Math.sin(this.t*1.5+x*.9+z*.4)*wind*.12;const tip=[x+sway*size,y+size*1.7,z+Math.sin(this.t*1.3+z)*wind*.08*size];this._line([x,y,z],[x+sway*size*.35,y+size*.8,z],'#5c3925',size*.75);this._line([x+sway*size*.35,y+size*.8,z],tip,'#64412d',size*.48);for(let k=0;k<4;k++){const t=.5+k*.12;const bx=x+sway*size*t,by=y+size*1.7*t,bz=z;this._line([bx,by,bz],[bx+(k%2?-.5:.5)*size+sway*size*.25,by+size*.25,bz+(k%2?-.2:.2)*size],'#73513b',size*.16);}const c=this.ctx,p=this._project(...tip);if(!p)return;const r=clamp(size*110/p.z,5,125);const col=palettes[this.world.season]?.[2]||'#438e51';for(let i=0;i<5;i++){const a=i*TAU/5;const cx=p.x+Math.cos(a)*r*.45,cy=p.y+Math.sin(a)*r*.34;const g=c.createRadialGradient(cx-r*.25,cy-r*.3,1,cx,cy,r*.72);g.addColorStop(0,'#b4bd79');g.addColorStop(.25,col);g.addColorStop(1,'rgba(13,39,30,.92)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,r*.72,0,TAU);c.fill();}}
 _sphere(o){const p=this._project(...o.position);if(!p)return;const c=this.ctx,r=clamp((o.size||1)*125/p.z,2,200);const col=Array.isArray(o.color)?`rgb(${o.color.join(',')})`:o.color;const g=c.createRadialGradient(p.x-r*.4,p.y-r*.5,1,p.x,p.y,r);g.addColorStop(0,o.metallic>.5?'#f8fbff':'#d9ebec');g.addColorStop(.4,col);g.addColorStop(1,'#122334');c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.fill();}
 _water(o){const [x,y,z]=o.position,w=o.width||5,d=o.depth||5;const t=this.t;const wave=(a,b)=>Math.sin(a*1.8+t*2+b*.8)*.045+Math.sin(b*2.2-t*1.5)*.025;const blue=this.world.chlorine||0,dirty=this.world.dirtyWater||0;const c=`rgba(${Math.round(70+dirty*45)},${Math.round(115-dirty*32+blue*18)},${Math.round(130+blue*80-dirty*35)},.72)`;for(let j=0;j<9;j++)for(let i=0;i<14;i++){const xa=x-w/2+w*i/14,xb=x-w/2+w*(i+1)/14,za=z-d/2+d*j/9,zb=z-d/2+d*(j+1)/9;this._poly([[xa,y+wave(xa,za),za],[xb,y+wave(xb,za),za],[xb,y+wave(xb,zb),zb],[xa,y+wave(xa,zb),zb]],c,.85);}for(let i=0;i<12;i++){const xx=x-w/2+w*i/12;this._line([xx,y+.05,z-d/2],[xx+.18,y+.06,z+d/2],'rgba(230,247,255,.6)',.55);}}
 _sky(w,h){if(this.world.sky===false){this.ctx.fillStyle='#152333';this.ctx.fillRect(0,0,w,h);return;}const c=this.ctx,day=Math.max(0,Math.sin(this.world.time*TAU));const storm=this.world.weather==='thunder';const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,storm?'#293445':day>.2?'#3677b7':'#071327');g.addColorStop(1,storm?'#707783':day>.2?'#bdd8e9':'#334465');c.fillStyle=g;c.fillRect(0,0,w,h);const sunX=w*(.15+.7*this.world.time),sunY=h*(.18+.26*(1-day));if(day>.08){const glow=c.createRadialGradient(sunX,sunY,2,sunX,sunY,110);glow.addColorStop(0,'rgba(255,252,217,.96)');glow.addColorStop(.18,'rgba(255,234,170,.55)');glow.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=glow;c.fillRect(sunX-115,sunY-115,230,230);}const cover=clamp(this.world.cloudCoverage??.5,0,1);for(let i=0;i<Math.floor(9+cover*20);i++){const xx=((i*137+this.t*3*(1+this.world.windSpeed*.1))%(w+220))-110,yy=25+(i*59)%(h*.43);const r=35+(i*23)%70;const cg=c.createRadialGradient(xx,yy,3,xx,yy,r);cg.addColorStop(0,storm?'rgba(56,67,79,.82)':'rgba(250,252,255,.73)');cg.addColorStop(1,'rgba(245,249,255,0)');c.fillStyle=cg;c.fillRect(xx-r,yy-r,r*2,r*2);}}
 _hills(){const c=this.ctx,w=this.canvas.width,h=this.canvas.height;const season=this.world.season;const color=season==='winter'?'#81908b':season==='autumn'?'#677956':'#427a64';c.fillStyle=color;c.beginPath();c.moveTo(0,h*.65);for(let x=0;x<=w;x+=5){const y=h*(.57+.06*Math.sin(x/w*11)+.025*Math.sin(x/w*27));c.lineTo(x,y)}c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill();}
 _terrain(){const c=this.ctx,w=this.canvas.width,h=this.canvas.height;c.fillStyle=palettes[this.world.season]?.[1]||'#4b9456';c.fillRect(0,h*.59,w,h*.41);this._poly([[-100,-.2,1],[100,-.2,1],[100,-.2,100],[-100,-.2,100]],palettes[this.world.season]?.[1]||'#4b9456');for(let i=0;i<25;i++){const z=i*2+2;this._line([-35,-.17,z],[35,-.17,z],'rgba(18,51,34,.11)',.5);}}
 _leafSimulation(dt){if(this.world.leaves===false)return;this.leafClock+=dt;if(this.leafClock>.08){this.leafClock=0;for(const o of this.objects.values())if(o.type==='tree'&&this.leaves.length<170){const [x,y,z]=o.position,sz=o.size||3;this.leaves.push({x:x+Math.sin(this.t*1.5+x*.9+z*.4)*this.world.windSpeed*.12*sz+rand(-sz*.7,sz*.7),y:y+sz*1.5,z:z+rand(-sz*.4,sz*.4),vx:this.world.windSpeed*.5+rand(-.5,.5),vy:rand(-.2,.1),spin:rand(0,6),age:0});}}
 const next=[];for(const l of this.leaves){if(l.ripple){next.push(l);continue;}l.age+=dt;l.vy-=3.2*dt;l.x+=l.vx*dt;l.y+=l.vy*dt;l.z+=Math.sin(this.t*2+l.spin)*dt*.18;if(l.y<=0){if(this.fallenLeaves.length<850)this.fallenLeaves.push({x:l.x,z:l.z,angle:l.spin});continue;}const p=this._project(l.x,l.y,l.z);if(p){const r=clamp(25/p.z,1,6),c=this.ctx;c.fillStyle=this.world.season==='autumn'?'#d5963b':'#9ac663';c.save();c.translate(p.x,p.y);c.rotate(l.spin+this.t*2);c.fillRect(-r/2,-r/4,r,r*.5);c.restore();}next.push(l);}this.leaves=next;
 const c=this.ctx;c.fillStyle=this.world.season==='autumn'?'rgba(165,101,37,.75)':'rgba(104,143,67,.7)';for(const l of this.fallenLeaves){const p=this._project(l.x,.02,l.z);if(p){const r=clamp(35/p.z,.8,5);c.fillRect(p.x,p.y,r,r*.45);}}}
 _grass(){if(this.world.grass===false)return;const col=palettes[this.world.season]?.[0]||'#498c4b';for(const b of this.grass){const bend=Math.sin(this.t*2+b.phase)*this.world.windSpeed*.13;this._line([b.x,0,b.z],[b.x+bend,b.h,b.z],col,.38);}}
 _rain(dt){if(this.world.weather==='clear')return;const c=this.ctx,w=this.canvas.width,h=this.canvas.height,wind=this.world.windSpeed;const n=Math.floor((this.world.weather==='thunder'?this.rain.length:this.rain.length*.7)*clamp(this.world.rainIntensity??1,0,1));for(let i=0;i<n;i++){const d=this.rain[i];d.y+=dt*(.65+d.z*.6);d.x+=dt*wind*.17*d.z;if(d.y>1){d.y=0;d.x=Math.random();}if(d.x>1)d.x=0;const x=d.x*w,y=d.y*h;const length=clamp(d.z*19,8,36);c.strokeStyle=`rgba(214,237,255,${.3+d.z*.24})`;c.lineWidth=clamp(d.z,1,2.5);c.beginPath();c.moveTo(x,y);c.lineTo(x+wind*length*.14,y+length);c.stroke();}}
 _draw(dt){const c=this.ctx,w=this.canvas.width,h=this.canvas.height;c.clearRect(0,0,w,h);this._sky(w,h);this._hills();this._terrain();this._city();const objects=[...this.objects.values()].sort((a,b)=>(b.position?.[2]||0)-(a.position?.[2]||0));for(const o of objects){if(o.type==='tree')this._tree(o);else if(o.type==='sphere'){if(!this._gpu)this._sphere(o);}else if(o.type==='water')this._water(o);else this._box(o);}this._grass();this._leafSimulation(dt);for(const r of this.leaves){if(!r.ripple)continue;r.age+=dt;const radius=r.age*2.5;for(let a=0;a<24;a++){const t=a*TAU/24,u=(a+1)*TAU/24;this._line([r.x+Math.cos(t)*radius,.04,r.z+Math.sin(t)*radius],[r.x+Math.cos(u)*radius,.04,r.z+Math.sin(u)*radius],'rgba(220,245,255,.6)',.55);}}this.leaves=this.leaves.filter(r=>r.age<1.8);this._rain(dt);if(this.world.weather==='thunder'&&Math.sin(this.t*3.4)> .997){c.fillStyle='rgba(230,240,255,.18)';c.fillRect(0,0,w,h);}}
 _frame=(ms)=>{if(!this.running)return;const dt=clamp((ms-(this.last||ms))/1000,0,.06);this.last=ms;this.t+=dt;if(this.world.dayNight)this.world.time=(this.world.time+dt/(this.world.dayLength||240))%1;const bounds=this.canvas.getBoundingClientRect();const width=Math.max(1,Math.round(bounds.width||this.canvas.width||640)),height=Math.max(1,Math.round(bounds.height||this.canvas.height||360));if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}this._draw(dt);if(this._gpu)this._drawGPU();requestAnimationFrame(this._frame)};
 start(){if(!this.running){this.running=true;this.last=0;requestAnimationFrame(this._frame);}return this}
 stop(){this.running=false;return this}
 destroy(){this._gpu?.overlay.remove();this.stop();this.audioNode?.source.stop();this.audioContext?.close();this.objects.clear();this.grass.length=0;}
}

/* Experimental WebGPU overlay: genuine GPU ray-sphere rendering with GGX BRDF.
   CPU still renders terrain, vegetation, weather, and water. */
const WGSL_SPHERES = `
struct Params { viewport:vec4f, cam:vec4f, orientation:vec4f, sun:vec4f, count:vec4f };
@group(0) @binding(0) var<uniform> params:Params;
@group(0) @binding(1) var<storage,read> balls:array<vec4f,32>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 var pos=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));return vec4f(pos[i],0.,1.);
}
fn hash(p:vec3f)->f32{return fract(sin(dot(p,vec3f(127.1,311.7,74.7)))*43758.5453);}
fn noise(p:vec3f)->f32{let i=floor(p);let f=fract(p);let u=f*f*(3.-2.*f);
 let a=mix(hash(i),hash(i+vec3f(1.,0.,0.)),u.x);
 let b=mix(hash(i+vec3f(0.,1.,0.)),hash(i+vec3f(1.,1.,0.)),u.x);
 let c=mix(hash(i+vec3f(0.,0.,1.)),hash(i+vec3f(1.,0.,1.)),u.x);
 let d=mix(hash(i+vec3f(0.,1.,1.)),hash(i+vec3f(1.,1.,1.)),u.x);
 return mix(mix(a,b,u.y),mix(c,d,u.y),u.z);}
fn fbm(p:vec3f)->f32{var v=0.;var amp=.5;var q=p;for(var i=0;i<5;i++){v+=amp*noise(q);q*=2.03;amp*=.5;}return v;}
fn sdBox(p:vec3f,b:vec3f)->f32{let q=abs(p)-b;return length(max(q,vec3f(0.)))+min(max(q.x,max(q.y,q.z)),0.);}
fn city(p:vec3f)->f32{let q=p-vec3f(18.,0.,23.);let cell=floor((q.xz+vec2f(3.))/6.);let center=(cell*6.);let h=3.+hash(vec3f(cell.x,0.,cell.y))*12.;let r=vec3f(q.x-center.x,q.y-h*.5,q.z-center.y);return sdBox(r,vec3f(1.6,h*.5,1.9));}
fn scene(p:vec3f)->vec2f{var d=city(p);var mat=2.;
 let ground=p.y+.2;if(ground<d){d=ground;mat=3.;}
 let water=abs(p.y+.1+sin(p.x*2.+params.sun.x)*.025+sin(p.z*2.5-params.sun.x*1.3)*.02)-.025;
 if(abs(p.x)<4.5 && p.z>4. && p.z<14. && water<d){d=water;mat=4.;}
 for(var i:i32=0;i<16;i++){if(f32(i)>=params.count.x){break;}let b=balls[u32(i)*2u];let v=length(p-b.xyz)-b.w;if(v<d){d=v;mat=10.+f32(i);}}
 return vec2f(d,mat);}
fn normal(p:vec3f)->vec3f{let e=.008;return normalize(vec3f(scene(p+vec3f(e,0.,0.)).x-scene(p-vec3f(e,0.,0.)).x,scene(p+vec3f(0.,e,0.)).x-scene(p-vec3f(0.,e,0.)).x,scene(p+vec3f(0.,0.,e)).x-scene(p-vec3f(0.,0.,e)).x));}
fn sky(d:vec3f)->vec3f {let t=clamp(d.y*.5+.5,0.,1.);return mix(vec3f(.16,.25,.36),vec3f(.49,.70,.95),t);}
fn distribution(nh:f32,rough:f32)->f32 {let a=max(.02,rough*rough);let a2=a*a;let v=nh*nh*(a2-1.)+1.;return a2/(3.14159265*v*v+1e-5);}
fn geometry(nv:f32,rough:f32)->f32 {let k=(rough+1.)*(rough+1.)/8.;return nv/(nv*(1.-k)+k+1e-5);}
@fragment fn fs(@builtin(position) pixel:vec4f)->@location(0) vec4f {
 let uv=(pixel.xy/params.viewport.xy)*2.-1.;let yaw=params.orientation.x;let pitch=params.orientation.y;
 let cy=cos(yaw);let sy=sin(yaw);let cp=cos(pitch);let sp=sin(pitch);
 let aspect=params.viewport.x/params.viewport.y;
 let local=normalize(vec3f(uv.x*aspect*.78,-uv.y*.78,1.));
 let rotated=vec3f(local.x*cy+local.z*sy,local.y,local.z*cy-local.x*sy);
 let dir=normalize(vec3f(rotated.x,rotated.y*cp+rotated.z*sp,rotated.z*cp-rotated.y*sp));
 let eye=params.cam.xyz;var dist=0.;var material=-1.;var point=eye;
 for(var j=0;j<90;j++){point=eye+dir*dist;let hit=scene(point);if(hit.x<.012){material=hit.y;break;}dist+=max(.01,hit.x*.8);if(dist>85.){break;}}
 if(material<0.){let cloud=fbm(vec3f(dir.xz*2.8,params.sun.x*.015)+vec3f(0.,dir.y*3.,0.));let mask=smoothstep(.49,.68,cloud)*smoothstep(-.05,.3,dir.y);return vec4f(vec3f(.84,.87,.93),mask*.30);}
 // Preserve the CPU world as the background. The GPU overlays reflective water, metal and buildings only.
 if(material==3.){return vec4f(0.,0.,0.,0.);}
 let n=normal(point);let l=normalize(vec3f(-.45,.82,-.34));let v=normalize(-dir);let h=normalize(l+v);
 var base=vec3f(.44,.52,.61);var metallic=.45;var rough=.36;
 if(material==4.){base=vec3f(.20,.33,.43);metallic=.2;rough=.07;}
 if(material>=10.){let index=u32(material-10.);let mat=balls[index*2u+1u];base=mat.rgb;metallic=clamp(mat.a,0.,1.);rough=max(.05,params.sun.w);}
 let nl=max(dot(n,l),0.);let nv=max(dot(n,v),.0001);let nh=max(dot(n,h),0.);let vh=max(dot(v,h),0.);
 let f0=mix(vec3f(.04),base,metallic);let fresnel=f0+(vec3f(1.)-f0)*pow(1.-vh,5.);
 let spec=distribution(nh,rough)*geometry(nl,rough)*geometry(nv,rough)*fresnel/max(4.*nl*nv,.001);
 let diffuse=(vec3f(1.)-fresnel)*(1.-metallic)*base/3.14159265;
 let reflected=sky(reflect(dir,n));let color=(diffuse+spec)*nl*vec3f(2.5,2.4,2.1)+reflected*fresnel*(1.-rough*.65)+base*.06;
 let mapped=color/(color+vec3f(1.));return vec4f(pow(mapped,vec3f(1./2.2)),select(.93,.63,material==4.));
}
`;
Renderer.prototype._initGPU=async function(){
 if(this._gpu || !navigator.gpu)return false;
 try{
 const adapter=await navigator.gpu.requestAdapter();if(!adapter)return false;
 const device=await adapter.requestDevice();if(!this.canvas.isConnected)return false;
 const overlay=document.createElement('canvas');const parent=this.canvas.parentElement;if(!parent)return false;
 if(getComputedStyle(parent).position==='static')parent.style.position='relative';
 Object.assign(overlay.style,{position:'absolute',left:this.canvas.offsetLeft+'px',top:this.canvas.offsetTop+'px',width:this.canvas.offsetWidth+'px',height:this.canvas.offsetHeight+'px',pointerEvents:'none',zIndex:'2'});
 parent.appendChild(overlay);const context=overlay.getContext('webgpu');if(!context)throw Error('No WebGPU context');
 const format=navigator.gpu.getPreferredCanvasFormat();context.configure({device,format,alphaMode:'premultiplied'});
 const shader=device.createShaderModule({code:WGSL_SPHERES});
 const info=await shader.getCompilationInfo();const errors=info.messages.filter(m=>m.type==='error');if(errors.length)throw Error(errors.map(m=>m.message).join('; '));
 const pipeline=device.createRenderPipeline({layout:'auto',vertex:{module:shader,entryPoint:'vs'},fragment:{module:shader,entryPoint:'fs',targets:[{format}]},primitive:{topology:'triangle-list'}});
 const uniforms=device.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const sphereBuffer=device.createBuffer({size:32*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniforms}},{binding:1,resource:{buffer:sphereBuffer}}]});
 this._gpu={device,context,overlay,pipeline,uniforms,sphereBuffer,bind};this.backend='webgpu-overlay';this.backendStatus='WebGPU SDF raymarching / GGX / clouds / water + CPU environment';return true;
 }catch(e){this.backendStatus='WebGPU unavailable: '+String(e.message||e);this.backend='cpu';this._gpu?.overlay.remove();this._gpu=null;return false;}
};
Renderer.prototype._drawGPU=function(){const g=this._gpu;if(!g)return;const w=this.canvas.width,h=this.canvas.height;if(g.overlay.width!==w||g.overlay.height!==h){g.overlay.width=w;g.overlay.height=h;}
 const spheres=[...this.objects.values()].filter(o=>o.type==='sphere').slice(0,16);g.overlay.style.display='block';g.overlay.style.left=this.canvas.offsetLeft+'px';g.overlay.style.top=this.canvas.offsetTop+'px';g.overlay.style.width=this.canvas.offsetWidth+'px';g.overlay.style.height=this.canvas.offsetHeight+'px';const uniforms=new Float32Array(20);
 uniforms.set([w,h,0,0],0);uniforms.set([this.camera.x,this.camera.y,this.camera.z,0],4);uniforms.set([this.camera.yaw,this.camera.pitch,0,0],8);uniforms.set([this.t,0,0,spheres[0]?.roughness??.15],12);uniforms[16]=spheres.length;
 const data=new Float32Array(32*4);spheres.forEach((o,i)=>{const [x,y,z]=o.position;data.set([x,y,z,o.size||1],i*8);const c=o.color||[200,210,220];data.set([c[0]/255,c[1]/255,c[2]/255,o.metallic||0],i*8+4);});
 g.device.queue.writeBuffer(g.uniforms,0,uniforms);g.device.queue.writeBuffer(g.sphereBuffer,0,data);
 const encoder=g.device.createCommandEncoder();const pass=encoder.beginRenderPass({colorAttachments:[{view:g.context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:0}}]});pass.setPipeline(g.pipeline);pass.setBindGroup(0,g.bind);pass.draw(3);pass.end();g.device.queue.submit([encoder.finish()]);};

const instances=new Set();const api={version:'11.0-reusable',createRenderer(options){const r=new Renderer(options);instances.add(r);if(!api.defaultRenderer)api.defaultRenderer=r;return r},createNewObjects(type,settings){return api.defaultRenderer?.createNewObjects(type,settings)},updateObject(id,settings){return api.defaultRenderer?.updateObject(id,settings)},removeObject(id){return api.defaultRenderer?.removeObject(id)},initSystems(s){return api.defaultRenderer?.initSystems(s)},setSeason(s){return api.defaultRenderer?.setSeason(s)},setWeather(s){return api.defaultRenderer?.setWeather(s)},setWind(s){return api.defaultRenderer?.setWind(s)},setTime(s){return api.defaultRenderer?.setTime(s)},setSkybox(s){return api.defaultRenderer?.setSkybox(s)},get world(){return api.defaultRenderer?.world},get objects(){return api.defaultRenderer?.objects},enableWindAudio(){return api.defaultRenderer?.enableWindAudio()},setGPUAcceleration(v){return api.defaultRenderer?.setGPUAcceleration(v)}};
global.Sean3D=api;
})(window);
