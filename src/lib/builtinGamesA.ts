export interface BuiltinGameDef {
  id: string;
  title: string;
  description: string;
  category: 'Action' | 'Arcade' | 'Puzzle' | 'Reflex' | 'Classic' | 'Chill';
  accent: string;
  emoji: string;
  controls: string;
  code: string;
}

const wrap = (title: string, body: string, css: string, js: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;user-select:none;-webkit-user-select:none}
html,body{width:100%;height:100%;overflow:hidden;background:radial-gradient(circle at 20% 10%,#0d2618,#06110b 65%,#0c0a18);color:#eef5ec;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}
.hud{display:flex;align-items:center;justify-content:space-between;gap:14px;width:min(520px,94vw);padding:8px 12px;margin-bottom:8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:12px;font-size:13px;font-weight:700}
.btn{background:#309C48;color:#fff;border:0;border-radius:10px;padding:7px 14px;font-weight:800;font-size:12px;cursor:pointer}
.btn:hover{filter:brightness(1.12)}
.accent{color:#9CFC33}
canvas{border-radius:14px;border:1px solid rgba(156,252,51,.3);background:#040c08;max-width:94vw;max-height:74vh;touch-action:none}
${css}
</style></head><body>${body}<script>${js}</script></body></html>`;

export const BUILTIN_GAMES_A: BuiltinGameDef[] = [
  {
    id: 'builtin-snake',
    title: 'Neon Snake',
    description: 'Eat glowing energy orbs to grow longer and rack up speed.',
    category: 'Classic',
    accent: '#9CFC33',
    emoji: '🐍',
    controls: 'Arrow Keys / WASD',
    code: wrap(
      'Neon Snake',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Best: <b id="bs">0</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="400" height="400"></canvas><div style="margin-top:8px;display:flex;gap:6px"><button class="btn" onclick="setD(0,-1)">↑</button><button class="btn" onclick="setD(-1,0)">←</button><button class="btn" onclick="setD(0,1)">↓</button><button class="btn" onclick="setD(1,0)">→</button></div>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d'),G=20,T=20;let s,d,nd,f,sc,bs=0,over,t;
function init(){s=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];d={x:1,y:0};nd={x:1,y:0};sc=0;over=false;document.getElementById('sc').textContent=0;place();clearInterval(t);t=setInterval(step,105)}
function place(){do{f={x:Math.random()*G|0,y:Math.random()*G|0}}while(s.some(p=>p.x===f.x&&p.y===f.y))}
function setD(dx,dy){if(dx===-d.x&&dy===-d.y)return;nd={x:dx,y:dy}}
window.setD=setD;
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='arrowup'||k==='w')setD(0,-1);if(k==='arrowdown'||k==='s')setD(0,1);if(k==='arrowleft'||k==='a')setD(-1,0);if(k==='arrowright'||k==='d')setD(1,0);if(k===' '&&over)init()});
document.getElementById('rst').onclick=init;
function step(){if(over)return;d=nd;const h={x:s[0].x+d.x,y:s[0].y+d.y};if(h.x<0||h.y<0||h.x>=G||h.y>=G||s.some(p=>p.x===h.x&&p.y===h.y)){over=true;draw();return}s.unshift(h);if(h.x===f.x&&h.y===f.y){sc+=10;if(sc>bs){bs=sc;document.getElementById('bs').textContent=bs}document.getElementById('sc').textContent=sc;place()}else s.pop();draw()}
function draw(){x.fillStyle='#040c08';x.fillRect(0,0,400,400);x.strokeStyle='rgba(255,255,255,.04)';for(let i=0;i<G;i++){x.beginPath();x.moveTo(i*T,0);x.lineTo(i*T,400);x.stroke();x.beginPath();x.moveTo(0,i*T);x.lineTo(400,i*T);x.stroke()}x.fillStyle='#fb7185';x.beginPath();x.arc(f.x*T+10,f.y*T+10,8,0,Math.PI*2);x.fill();s.forEach((p,i)=>{x.fillStyle=i===0?'#9CFC33':'#34d399';x.fillRect(p.x*T+1,p.y*T+1,T-2,T-2)});if(over){x.fillStyle='rgba(0,0,0,.65)';x.fillRect(0,0,400,400);x.fillStyle='#fff';x.font='bold 26px system-ui';x.textAlign='center';x.fillText('GAME OVER',200,190);x.font='14px system-ui';x.fillStyle='#9CFC33';x.fillText('Press Space or Restart',200,220)}}
init();`,
    ),
  },
  {
    id: 'builtin-pong',
    title: 'Doom Pong',
    description: 'Classic arcade rally against a smart AI paddle. First to 7 wins!',
    category: 'Classic',
    accent: '#34d399',
    emoji: '🏓',
    controls: 'Mouse / W & S / Arrows',
    code: wrap(
      'Doom Pong',
      `<div class="hud"><span>You: <b id="p1" class="accent">0</b></span><span id="msg">First to 7</span><span>AI: <b id="p2" style="color:#fb7185">0</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="500" height="320"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let py,ay,bx,by,vx,vy,p1,p2,over;const keys={};
function resetBall(dir=1){bx=250;by=160;vx=4*dir;vy=(Math.random()-.5)*5}
function init(){py=125;ay=125;p1=0;p2=0;over=false;document.getElementById('p1').textContent=0;document.getElementById('p2').textContent=0;document.getElementById('msg').textContent='First to 7';resetBall(Math.random()<.5?1:-1)}
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();py=(e.clientY-r.top)*(320/r.height)-35});
document.getElementById('rst').onclick=init;
function loop(){if(!over){if(keys['w']||keys['arrowup'])py-=5;if(keys['s']||keys['arrowdown'])py+=5;py=Math.max(0,Math.min(250,py));const ac=ay+35;ay+=(by>ac+8?3.6:by<ac-8?-3.6:0);ay=Math.max(0,Math.min(250,ay));bx+=vx;by+=vy;if(by<8||by>312)vy=-vy;if(bx<24&&by>py&&by<py+70){vx=Math.min(8.5,Math.abs(vx)+.35);vy=(by-(py+35))*0.14}if(bx>476&&by>ay&&by<ay+70){vx=-Math.min(8.5,Math.abs(vx)+.35);vy=(by-(ay+35))*0.14}if(bx<0){p2++;document.getElementById('p2').textContent=p2;resetBall(1)}if(bx>500){p1++;document.getElementById('p1').textContent=p1;resetBall(-1)}if(p1>=7||p2>=7){over=true;document.getElementById('msg').textContent=p1>=7?'YOU WIN!':'AI WINS'}}
x.fillStyle='#040c08';x.fillRect(0,0,500,320);x.strokeStyle='rgba(255,255,255,.15)';x.setLineDash([8,8]);x.beginPath();x.moveTo(250,0);x.lineTo(250,320);x.stroke();x.setLineDash([]);x.fillStyle='#9CFC33';x.fillRect(12,py,10,70);x.fillStyle='#fb7185';x.fillRect(478,ay,10,70);x.fillStyle='#fff';x.beginPath();x.arc(bx,by,8,0,Math.PI*2);x.fill();if(over){x.fillStyle='rgba(0,0,0,.6)';x.fillRect(0,0,500,320);x.fillStyle='#fff';x.font='bold 28px system-ui';x.textAlign='center';x.fillText(p1>=7?'YOU WIN!':'AI WINS',250,165)}requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
  {
    id: 'builtin-brick-breaker',
    title: 'Brick Breaker',
    description: 'Smash glowing neon brick walls with paddle spin and 3 lives.',
    category: 'Arcade',
    accent: '#38bdf8',
    emoji: '🧱',
    controls: 'Mouse / Arrow Keys',
    code: wrap(
      'Brick Breaker',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Lives: <b id="lv">3</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="480" height="360"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d'),colors=['#fb7185','#facc15','#38bdf8','#c084fc','#9CFC33'];let px,bx,by,vx,vy,bricks,sc,lv,state;const keys={};
function init(){px=200;bx=240;by=290;vx=3.4;vy=-3.8;sc=0;lv=3;state='play';bricks=[];for(let r=0;r<5;r++)for(let col=0;col<8;col++)bricks.push({x:col*57+14,y:r*24+34,w:52,h:18,c:colors[r],alive:true});upd()}
function upd(){document.getElementById('sc').textContent=sc;document.getElementById('lv').textContent=lv}
c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();px=(e.clientX-r.left)*(480/r.width)-42});
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.getElementById('rst').onclick=init;
function loop(){if(state==='play'){if(keys['arrowleft']||keys['a'])px-=6;if(keys['arrowright']||keys['d'])px+=6;px=Math.max(0,Math.min(396,px));bx+=vx;by+=vy;if(bx<7||bx>473)vx=-vx;if(by<7)vy=-vy;if(by>325&&by<342&&bx>px&&bx<px+84){vy=-Math.abs(vy);vx=(bx-(px+42))*0.12}bricks.forEach(b=>{if(b.alive&&bx>b.x&&bx<b.x+b.w&&by>b.y&&by<b.y+b.h){b.alive=false;vy=-vy;sc+=10;upd()}});if(bricks.every(b=>!b.alive))state='win';if(by>360){lv--;upd();if(lv<=0)state='over';else{bx=240;by=290;vx=3.4;vy=-3.8}}}
x.fillStyle='#040c08';x.fillRect(0,0,480,360);bricks.forEach(b=>{if(b.alive){x.fillStyle=b.c;x.fillRect(b.x,b.y,b.w,b.h)}});x.fillStyle='#9CFC33';x.fillRect(px,332,84,12);x.fillStyle='#fff';x.beginPath();x.arc(bx,by,7,0,Math.PI*2);x.fill();if(state!=='play'){x.fillStyle='rgba(0,0,0,.65)';x.fillRect(0,0,480,360);x.fillStyle='#fff';x.font='bold 26px system-ui';x.textAlign='center';x.fillText(state==='win'?'BOARD CLEARED!':'GAME OVER',240,180)}requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
  {
    id: 'builtin-flappy',
    title: 'Flappy Drone',
    description: 'Boost through laser gates with perfect taps. Don’t clip the beams!',
    category: 'Reflex',
    accent: '#facc15',
    emoji: '🚀',
    controls: 'Space / Click / Tap',
    code: wrap(
      'Flappy Drone',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Best: <b id="bs">0</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="420" height="420"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let y,vy,pipes,sc,bs=0,frame,over,started;
function init(){y=200;vy=0;pipes=[];sc=0;frame=0;over=false;started=false;document.getElementById('sc').textContent=0}
function flap(){if(over){init();return}started=true;vy=-6.2}
c.addEventListener('pointerdown',flap);addEventListener('keydown',e=>{if(e.code==='Space'||e.key==='ArrowUp'){e.preventDefault();flap()}});document.getElementById('rst').onclick=init;
function loop(){x.fillStyle='#040c08';x.fillRect(0,0,420,420);if(started&&!over){frame++;vy+=0.34;y+=vy;if(frame%85===0){const gap=118,top=50+Math.random()*(220-gap);pipes.push({x:420,top,bot:top+gap,passed:false})}pipes.forEach(p=>{p.x-=2.8;if(!p.passed&&p.x+44<90){p.passed=true;sc++;if(sc>bs){bs=sc;document.getElementById('bs').textContent=bs}document.getElementById('sc').textContent=sc}if(104>p.x&&76<p.x+44&&(y-12<p.top||y+12>p.bot))over=true});pipes=pipes.filter(p=>p.x>-60);if(y<12||y>408)over=true}
pipes.forEach(p=>{x.fillStyle='#309C48';x.fillRect(p.x,0,44,p.top);x.fillRect(p.x,p.bot,44,420-p.bot);x.fillStyle='#9CFC33';x.fillRect(p.x-2,p.top-6,48,6);x.fillRect(p.x-2,p.bot,48,6)});
x.fillStyle='#facc15';x.beginPath();x.arc(90,y,13,0,Math.PI*2);x.fill();x.fillStyle='#040c08';x.beginPath();x.arc(95,y-3,3,0,Math.PI*2);x.fill();
if(!started){x.fillStyle='rgba(255,255,255,.9)';x.font='bold 20px system-ui';x.textAlign='center';x.fillText('Tap or Press Space to Fly',210,160)}
if(over){x.fillStyle='rgba(0,0,0,.65)';x.fillRect(0,0,420,420);x.fillStyle='#fff';x.font='bold 26px system-ui';x.textAlign='center';x.fillText('CRASHED! Score: '+sc,210,200);x.fillStyle='#9CFC33';x.font='14px system-ui';x.fillText('Tap or Press Space to Retry',210,232)}
requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
  {
    id: 'builtin-space-blaster',
    title: 'Space Blaster',
    description: 'Blast descending alien drones before they breach your orbit.',
    category: 'Action',
    accent: '#fb7185',
    emoji: '👾',
    controls: 'Move & Auto-Fire / Arrows + Space',
    code: wrap(
      'Space Blaster',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Hull: <b id="hp">3</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="440" height="420"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let px,bullets,foes,sc,hp,frame,over;const keys={};
function init(){px=220;bullets=[];foes=[];sc=0;hp=3;frame=0;over=false;document.getElementById('sc').textContent=0;document.getElementById('hp').textContent=3}
c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();px=(e.clientX-r.left)*(440/r.width)});
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.getElementById('rst').onclick=init;
function loop(){x.fillStyle='#040c08';x.fillRect(0,0,440,420);if(!over){frame++;if(keys['arrowleft']||keys['a'])px-=5;if(keys['arrowright']||keys['d'])px+=5;px=Math.max(18,Math.min(422,px));if(frame%12===0)bullets.push({x:px,y:370});if(frame%Math.max(20,52-Math.floor(sc/30))===0)foes.push({x:24+Math.random()*392,y:-16,s:1.6+Math.min(2.5,sc/180)});
bullets.forEach(b=>b.y-=7);bullets=bullets.filter(b=>b.y>-10);
foes.forEach(f=>{f.y+=f.s;if(f.y>405){f.dead=true;hp--;document.getElementById('hp').textContent=hp;if(hp<=0)over=true}});
bullets.forEach(b=>foes.forEach(f=>{if(!f.dead&&Math.abs(b.x-f.x)<16&&Math.abs(b.y-f.y)<16){f.dead=true;b.y=-99;sc+=10;document.getElementById('sc').textContent=sc}}));foes=foes.filter(f=>!f.dead)}
x.fillStyle='#9CFC33';x.beginPath();x.moveTo(px,368);x.lineTo(px-16,396);x.lineTo(px+16,396);x.closePath();x.fill();
x.fillStyle='#38bdf8';bullets.forEach(b=>x.fillRect(b.x-2,b.y,4,12));
x.fillStyle='#fb7185';foes.forEach(f=>{x.fillRect(f.x-13,f.y-10,26,20);x.fillStyle='#040c08';x.fillRect(f.x-8,f.y-4,5,5);x.fillRect(f.x+3,f.y-4,5,5);x.fillStyle='#fb7185'});
if(over){x.fillStyle='rgba(0,0,0,.68)';x.fillRect(0,0,440,420);x.fillStyle='#fff';x.font='bold 26px system-ui';x.textAlign='center';x.fillText('ORBIT LOST · '+sc,220,210)}requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
  {
    id: 'builtin-asteroid-dodge',
    title: 'Asteroid Dodge',
    description: 'Weave through falling meteor showers and collect glowing shields.',
    category: 'Reflex',
    accent: '#c084fc',
    emoji: '☄️',
    controls: 'Mouse / Arrow Keys',
    code: wrap(
      'Asteroid Dodge',
      `<div class="hud"><span>Time: <b id="sc" class="accent">0s</b></span><span>Best: <b id="bs">0s</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="440" height="400"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let px,py,rocks,start,bs=0,over,frame;const keys={};
function init(){px=220;py=340;rocks=[];start=Date.now();frame=0;over=false}
c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();px=(e.clientX-r.left)*(440/r.width);py=Math.max(60,Math.min(378,(e.clientY-r.top)*(400/r.height)))});
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);document.getElementById('rst').onclick=init;
function loop(){x.fillStyle='#050a14';x.fillRect(0,0,440,400);if(!over){frame++;const sec=Math.floor((Date.now()-start)/1000);document.getElementById('sc').textContent=sec+'s';if(sec>bs){bs=sec;document.getElementById('bs').textContent=bs+'s'}if(keys['arrowleft']||keys['a'])px-=5;if(keys['arrowright']||keys['d'])px+=5;if(keys['arrowup']||keys['w'])py-=4;if(keys['arrowdown']||keys['s'])py+=4;px=Math.max(14,Math.min(426,px));py=Math.max(40,Math.min(384,py));if(frame%Math.max(9,24-Math.floor(sec/4))===0)rocks.push({x:16+Math.random()*408,y:-20,r:10+Math.random()*14,s:2.4+Math.random()*2.5+sec*0.07});rocks.forEach(rk=>{rk.y+=rk.s;if(Math.hypot(rk.x-px,rk.y-py)<rk.r+10)over=true});rocks=rocks.filter(rk=>rk.y<430)}
rocks.forEach(rk=>{x.fillStyle='#a855f7';x.beginPath();x.arc(rk.x,rk.y,rk.r,0,Math.PI*2);x.fill();x.strokeStyle='#e9d5ff';x.lineWidth=1.5;x.stroke()});
x.fillStyle='#9CFC33';x.beginPath();x.arc(px,py,11,0,Math.PI*2);x.fill();
if(over){x.fillStyle='rgba(0,0,0,.68)';x.fillRect(0,0,440,400);x.fillStyle='#fff';x.font='bold 26px system-ui';x.textAlign='center';x.fillText('HIT! '+document.getElementById('sc').textContent,220,200)}requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
  {
    id: 'builtin-2048',
    title: '2048 Neon',
    description: 'Slide and merge matching tiles to reach the legendary 2048 block.',
    category: 'Puzzle',
    accent: '#38bdf8',
    emoji: '🔢',
    controls: 'Arrow Keys / WASD / Buttons',
    code: wrap(
      '2048 Neon',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><button class="btn" id="rst">New Game</button></div><div id="g" class="grid"></div><div style="margin-top:8px;display:flex;gap:6px"><button class="btn" onclick="mv(0)">←</button><button class="btn" onclick="mv(1)">↑</button><button class="btn" onclick="mv(2)">↓</button><button class="btn" onclick="mv(3)">→</button></div>`,
      `.grid{display:grid;grid-template-columns:repeat(4,72px);gap:8px;padding:10px;background:#0a1912;border-radius:16px;border:1px solid rgba(56,189,248,.35)}.cell{width:72px;height:72px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px;background:#11261b;color:#fff}`,
      `let b,sc;const bg={0:'#11261b',2:'#1e3a2f',4:'#1d4ed8',8:'#0284c7',16:'#0891b2',32:'#7c3aed',64:'#a21caf',128:'#be123c',256:'#d97706',512:'#65a30d',1024:'#16a34a',2048:'#9CFC33'};
function add(){const e=[];b.forEach((v,i)=>!v&&e.push(i));if(e.length)b[e[Math.random()*e.length|0]]=Math.random()<.9?2:4}
function init(){b=Array(16).fill(0);sc=0;add();add();draw()}
function slide(row){let a=row.filter(Boolean);for(let i=0;i<a.length-1;i++)if(a[i]===a[i+1]){a[i]*=2;sc+=a[i];a.splice(i+1,1)}while(a.length<4)a.push(0);return a}
function mv(dir){const prev=b.join();for(let i=0;i<4;i++){let line=[0,1,2,3].map(j=>dir===0?b[i*4+j]:dir===3?b[i*4+(3-j)]:dir===1?b[j*4+i]:b[(3-j)*4+i]);line=slide(line);for(let j=0;j<4;j++){const idx=dir===0?i*4+j:dir===3?i*4+(3-j):dir===1?j*4+i:(3-j)*4+i;b[idx]=line[j]}}if(b.join()!==prev){add();draw()}}
window.mv=mv;addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')mv(0);if(k==='arrowup'||k==='w')mv(1);if(k==='arrowdown'||k==='s')mv(2);if(k==='arrowright'||k==='d')mv(3)});document.getElementById('rst').onclick=init;
function draw(){document.getElementById('sc').textContent=sc;const g=document.getElementById('g');g.innerHTML=b.map(v=>'<div class="cell" style="background:'+(bg[v]||'#9CFC33')+';color:'+(v===2048?'#051108':'#fff')+'">'+(v||'')+'</div>').join('')}
init();`,
    ),
  },
  {
    id: 'builtin-memory-match',
    title: 'Memory Match',
    description: 'Flip pairs of cyber icons and clear the board in the fewest moves.',
    category: 'Puzzle',
    accent: '#c084fc',
    emoji: '🧠',
    controls: 'Click / Tap Cards',
    code: wrap(
      'Memory Match',
      `<div class="hud"><span>Moves: <b id="mv" class="accent">0</b></span><span>Pairs: <b id="pr">0/8</b></span><button class="btn" id="rst">Restart</button></div><div id="g" class="grid"></div>`,
      `.grid{display:grid;grid-template-columns:repeat(4,72px);gap:10px}.card{width:72px;height:72px;border-radius:12px;border:1px solid rgba(192,132,252,.4);background:#171229;color:#fff;font-size:30px;cursor:pointer;display:flex;align-items:center;justify-content:center}.card.open{background:#2d2252}.card.done{background:#123822;border-color:#9CFC33}`,
      `const icons=['🚀','⚡','🎮','🌟','🔥','💎','🪐','👾'];let cards,open,done,moves,lock;
function init(){const arr=[...icons,...icons].sort(()=>Math.random()-.5);cards=arr;open=[];done=new Set();moves=0;lock=false;draw()}
function flip(i){if(lock||open.includes(i)||done.has(i))return;open.push(i);draw();if(open.length===2){moves++;lock=true;const[a,b]=open;if(cards[a]===cards[b]){done.add(a);done.add(b);open=[];lock=false;draw()}else setTimeout(()=>{open=[];lock=false;draw()},650)}}
document.getElementById('rst').onclick=init;
function draw(){document.getElementById('mv').textContent=moves;document.getElementById('pr').textContent=(done.size/2)+'/8';const g=document.getElementById('g');g.innerHTML='';cards.forEach((ic,i)=>{const d=document.createElement('button');const show=open.includes(i)||done.has(i);d.className='card'+(done.has(i)?' done':show?' open':'');d.textContent=show?ic:'?';d.onclick=()=>flip(i);g.appendChild(d)})}
init();`,
    ),
  },
  {
    id: 'builtin-tictactoe',
    title: 'Tic-Tac-Toe AI',
    description: 'Challenge an unbeatable Minimax AI or toggle 2-player local mode.',
    category: 'Classic',
    accent: '#9CFC33',
    emoji: '❌',
    controls: 'Click / Tap Squares',
    code: wrap(
      'Tic-Tac-Toe AI',
      `<div class="hud"><span id="st" class="accent">Your Turn (X)</span><button class="btn" id="md">Mode: vs AI</button><button class="btn" id="rst">Reset</button></div><div id="g" class="grid"></div>`,
      `.grid{display:grid;grid-template-columns:repeat(3,94px);gap:10px}.sq{width:94px;height:94px;border-radius:14px;border:1px solid rgba(156,252,51,.35);background:#0c2015;font-size:44px;font-weight:900;color:#fff;cursor:pointer}`,
      `const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];let b,turn,vsAi=true,over;
function init(){b=Array(9).fill('');turn='X';over=false;draw()}
function check(bd){for(const[a,c,d]of wins)if(bd[a]&&bd[a]===bd[c]&&bd[a]===bd[d])return bd[a];return bd.every(Boolean)?'T':null}
function mm(bd,p){const w=check(bd);if(w==='O')return 10;if(w==='X')return-10;if(w==='T')return 0;let best=p==='O'?-99:99;for(let i=0;i<9;i++)if(!bd[i]){bd[i]=p;const s=mm(bd,p==='O'?'X':'O');bd[i]='';best=p==='O'?Math.max(best,s):Math.min(best,s)}return best}
function aiMove(){let best=-99,idx=-1;for(let i=0;i<9;i++)if(!b[i]){b[i]='O';const s=mm(b,'X');b[i]='';if(s>best){best=s;idx=i}}if(idx>=0){b[idx]='O';turn='X';draw()}}
function play(i){if(over||b[i])return;b[i]=turn;const w=check(b);if(w){over=true;draw();return}turn=turn==='X'?'O':'X';draw();if(vsAi&&turn==='O')setTimeout(()=>{aiMove();const w2=check(b);if(w2)over=true;draw()},180)}
document.getElementById('rst').onclick=init;document.getElementById('md').onclick=()=>{vsAi=!vsAi;document.getElementById('md').textContent=vsAi?'Mode: vs AI':'Mode: 2P';init()};
function draw(){const w=check(b);document.getElementById('st').textContent=w==='T'?'Draw!':w?w+' Wins!':(turn==='X'?'Your Turn (X)':(vsAi?'AI Thinking...':'Player O'));const g=document.getElementById('g');g.innerHTML='';b.forEach((v,i)=>{const s=document.createElement('button');s.className='sq';s.textContent=v;s.style.color=v==='X'?'#9CFC33':'#fb7185';s.onclick=()=>play(i);g.appendChild(s)})}
init();`,
    ),
  },
  {
    id: 'builtin-minesweeper',
    title: 'Minesweeper',
    description: 'Clear the 8×8 grid and dodge 10 hidden mines. Right-click to flag!',
    category: 'Puzzle',
    accent: '#34d399',
    emoji: '💣',
    controls: 'Click Reveal / Right-Click Flag',
    code: wrap(
      'Minesweeper',
      `<div class="hud"><span>Mines: <b id="mn">10</b></span><span id="st" class="accent">Active</span><button class="btn" id="rst">Restart</button></div><div id="g" class="grid"></div>`,
      `.grid{display:grid;grid-template-columns:repeat(8,38px);gap:4px}.cell{width:38px;height:38px;border-radius:7px;border:1px solid rgba(52,211,153,.3);background:#12291c;color:#eef5ec;font-weight:900;font-size:15px;cursor:pointer}.cell.rev{background:#07130d;border-color:rgba(255,255,255,.08)}.cell.mine{background:#7f1d1d}`,
      `const N=8,M=10;let mines,rev,flag,over;
function init(){mines=new Set();rev=new Set();flag=new Set();over=false;while(mines.size<M)mines.add(Math.random()*64|0);document.getElementById('st').textContent='Active';draw()}
function adj(i){const r=i/N|0,c=i%N,o=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const nr=r+dr,nc=c+dc;if(nr>=0&&nr<N&&nc>=0&&nc<N)o.push(nr*N+nc)}return o}
function cnt(i){return adj(i).filter(j=>mines.has(j)).length}
function reveal(i){if(over||rev.has(i)||flag.has(i))return;if(mines.has(i)){over=true;document.getElementById('st').textContent='BOOM!';draw();return}const q=[i];while(q.length){const u=q.pop();if(rev.has(u))continue;rev.add(u);if(cnt(u)===0)adj(u).forEach(v=>!rev.has(v)&&!mines.has(v)&&q.push(v))}if(rev.size===64-M){over=true;document.getElementById('st').textContent='YOU WIN!'}draw()}
document.getElementById('rst').onclick=init;
function draw(){document.getElementById('mn').textContent=M-flag.size;const g=document.getElementById('g');g.innerHTML='';for(let i=0;i<64;i++){const b=document.createElement('button');const isR=rev.has(i),isM=over&&mines.has(i);b.className='cell'+(isR?' rev':'')+(isM?' mine':'');if(isM)b.textContent='💣';else if(isR){const n=cnt(i);b.textContent=n||'';b.style.color=['','#38bdf8','#9CFC33','#fb7185','#c084fc','#facc15'][n]||'#fff'}else if(flag.has(i))b.textContent='🚩';b.onclick=()=>reveal(i);b.oncontextmenu=e=>{e.preventDefault();if(over||rev.has(i))return;flag.has(i)?flag.delete(i):flag.add(i);draw()};g.appendChild(b)}}
init();`,
    ),
  },
];
