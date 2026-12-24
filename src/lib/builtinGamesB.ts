import type { BuiltinGameDef } from './builtinGamesA';

const wrap = (title: string, body: string, css: string, js: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;user-select:none;-webkit-user-select:none}
html,body{width:100%;height:100%;overflow:hidden;background:radial-gradient(circle at 20% 10%,#0d2618,#06110b 65%,#0c0a18);color:#eef5ec;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}
.hud{display:flex;align-items:center;justify-content:space-between;gap:12px;width:min(520px,94vw);padding:8px 12px;margin-bottom:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:12px;font-size:13px;font-weight:700}
.btn{background:#309C48;color:#fff;border:0;border-radius:10px;padding:8px 14px;font-weight:800;font-size:12px;cursor:pointer}
.btn:hover{filter:brightness(1.12)}
.accent{color:#9CFC33}
canvas{border-radius:14px;border:1px solid rgba(156,252,51,.3);background:#040c08;max-width:94vw;max-height:74vh;touch-action:none}
${css}
</style></head><body>${body}<script>${js}</script></body></html>`;

export const BUILTIN_GAMES_B: BuiltinGameDef[] = [
  {
    id: 'builtin-reaction',
    title: 'Reaction Timer',
    description: 'Wait for the panel to flash neon green and click as fast as possible!',
    category: 'Reflex',
    accent: '#9CFC33',
    emoji: '⚡',
    controls: 'Click / Tap / Space',
    code: wrap(
      'Reaction Timer',
      `<div class="hud"><span>Last: <b id="ls" class="accent">--</b></span><span>Best: <b id="bs">--</b></span><button class="btn" id="rst">Reset</button></div><button id="pad" class="pad">Tap to Start</button>`,
      `.pad{width:min(400px,90vw);height:240px;border-radius:20px;border:2px solid rgba(255,255,255,.2);background:#1b2838;color:#fff;font-size:26px;font-weight:900;cursor:pointer}`,
      `const p=document.getElementById('pad');let st='idle',t0=0,to=null,bs=Infinity;
function go(){if(st==='idle'||st==='done'){st='wait';p.style.background='#991b1b';p.textContent='Wait for green...';to=setTimeout(()=>{st='go';t0=performance.now();p.style.background='#22c55e';p.style.color='#041108';p.textContent='CLICK NOW!'},1200+Math.random()*2800)}else if(st==='wait'){clearTimeout(to);st='done';p.style.background='#334155';p.style.color='#fff';p.textContent='Too soon! Tap to retry'}else if(st==='go'){const ms=Math.round(performance.now()-t0);st='done';document.getElementById('ls').textContent=ms+'ms';if(ms<bs){bs=ms;document.getElementById('bs').textContent=ms+'ms'}p.style.background='#1b2838';p.style.color='#fff';p.textContent=ms+' ms! Tap to go again'}}
p.onclick=go;addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();go()}});document.getElementById('rst').onclick=()=>{clearTimeout(to);bs=Infinity;st='idle';document.getElementById('ls').textContent='--';document.getElementById('bs').textContent='--';p.style.background='#1b2838';p.style.color='#fff';p.textContent='Tap to Start'};`,
    ),
  },
  {
    id: 'builtin-whack-a-bot',
    title: 'Whack-a-Bot',
    description: 'Bonk rogue bots popping up across the 3×3 grid before 30s ends!',
    category: 'Arcade',
    accent: '#facc15',
    emoji: '🤖',
    controls: 'Click / Tap Bots',
    code: wrap(
      'Whack-a-Bot',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Time: <b id="tm">30s</b></span><button class="btn" id="rst">Start</button></div><div id="g" class="grid"></div>`,
      `.grid{display:grid;grid-template-columns:repeat(3,96px);gap:12px}.hole{width:96px;height:96px;border-radius:16px;border:1px solid rgba(250,204,21,.3);background:#101c15;font-size:40px;cursor:pointer}.hole.up{background:#292524;border-color:#9CFC33}`,
      `let sc=0,tm=30,active=-1,iv1,iv2;
function draw(){const g=document.getElementById('g');g.innerHTML='';for(let i=0;i<9;i++){const b=document.createElement('button');b.className='hole'+(i===active?' up':'');b.textContent=i===active?'🤖':'';b.onclick=()=>{if(i===active&&tm>0){sc+=10;active=-1;document.getElementById('sc').textContent=sc;draw()}};g.appendChild(b)}}
function start(){clearInterval(iv1);clearInterval(iv2);sc=0;tm=30;active=-1;document.getElementById('sc').textContent=0;document.getElementById('tm').textContent='30s';iv1=setInterval(()=>{active=Math.random()*9|0;draw()},680);iv2=setInterval(()=>{tm--;document.getElementById('tm').textContent=tm+'s';if(tm<=0){clearInterval(iv1);clearInterval(iv2);active=-1;draw()}},1000);draw()}
document.getElementById('rst').onclick=start;draw();`,
    ),
  },
  {
    id: 'builtin-simon',
    title: 'Simon Sequence',
    description: 'Watch and repeat the glowing light pattern as it grows each round.',
    category: 'Puzzle',
    accent: '#c084fc',
    emoji: '🎵',
    controls: 'Click / Tap Pads',
    code: wrap(
      'Simon Sequence',
      `<div class="hud"><span>Level: <b id="lv" class="accent">0</b></span><span id="st">Press Start</span><button class="btn" id="rst">Start</button></div><div class="grid"><button class="pad" id="p0" style="background:#16a34a"></button><button class="pad" id="p1" style="background:#dc2626"></button><button class="pad" id="p2" style="background:#ca8a04"></button><button class="pad" id="p3" style="background:#2563eb"></button></div>`,
      `.grid{display:grid;grid-template-columns:repeat(2,126px);gap:12px}.pad{width:126px;height:126px;border-radius:20px;border:2px solid rgba(255,255,255,.2);opacity:.65;cursor:pointer;transition:.12s}.pad.lit{opacity:1;transform:scale(1.05);box-shadow:0 0 28px #fff}`,
      `const freqs=[261,329,392,523];let seq=[],idx=0,busy=false,ac;
function beep(i){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=freqs[i];o.connect(g);g.connect(ac.destination);g.gain.setValueAtTime(.12,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.26);o.start();o.stop(ac.currentTime+.28)}catch{}}
function flash(i){const el=document.getElementById('p'+i);el.classList.add('lit');beep(i);setTimeout(()=>el.classList.remove('lit'),320)}
function nextRound(){seq.push(Math.random()*4|0);idx=0;busy=true;document.getElementById('lv').textContent=seq.length;document.getElementById('st').textContent='Watch...';seq.forEach((p,k)=>setTimeout(()=>flash(p),420*(k+1)));setTimeout(()=>{busy=false;document.getElementById('st').textContent='Your turn!'},420*(seq.length+1))}
for(let i=0;i<4;i++)document.getElementById('p'+i).onclick=()=>{if(busy||!seq.length)return;flash(i);if(seq[idx]===i){idx++;if(idx===seq.length)setTimeout(nextRound,450)}else{document.getElementById('st').textContent='Oops! Level '+seq.length;seq=[]}};
document.getElementById('rst').onclick=()=>{seq=[];nextRound()};`,
    ),
  },
  {
    id: 'builtin-connect4',
    title: 'Connect 4',
    description: 'Line up four neon discs vertically, horizontally, or diagonally vs AI.',
    category: 'Classic',
    accent: '#38bdf8',
    emoji: '🔴',
    controls: 'Click Any Column',
    code: wrap(
      'Connect 4',
      `<div class="hud"><span id="st" class="accent">Your Turn (Green)</span><button class="btn" id="rst">Restart</button></div><div id="g" class="board"></div>`,
      `.board{display:grid;grid-template-columns:repeat(7,46px);gap:6px;padding:10px;border-radius:16px;background:#0f172a;border:1px solid rgba(56,189,248,.4)}.slot{width:46px;height:46px;border-radius:50%;border:0;background:#020617;cursor:pointer}.p1{background:#9CFC33;box-shadow:0 0 10px #9CFC33}.p2{background:#fb7185;box-shadow:0 0 10px #fb7185}`,
      `const R=6,C=7;let b,over;
function init(){b=Array.from({length:R},()=>Array(C).fill(0));over=false;document.getElementById('st').textContent='Your Turn (Green)';draw()}
function drop(col,p){for(let r=R-1;r>=0;r--)if(!b[r][col]){b[r][col]=p;return r}return-1}
function win(p){for(let r=0;r<R;r++)for(let c=0;c<C;c++)for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){let ok=true;for(let k=0;k<4;k++){const nr=r+dr*k,nc=c+dc*k;if(nr<0||nr>=R||nc<0||nc>=C||b[nr][nc]!==p)ok=false}if(ok)return true}return false}
function ai(){const valid=[];for(let c=0;c<C;c++)if(!b[0][c])valid.push(c);for(const p of[2,1])for(const c of valid){const r=drop(c,p);const w=win(p);b[r][c]=0;if(w)return c}return valid.includes(3)&&Math.random()<.5?3:valid[Math.random()*valid.length|0]}
function play(col){if(over)return;if(drop(col,1)<0)return;if(win(1)){over=true;document.getElementById('st').textContent='You Win!';draw();return}const ac=ai();if(ac!==undefined)drop(ac,2);if(win(2)){over=true;document.getElementById('st').textContent='AI Wins!'}draw()}
document.getElementById('rst').onclick=init;
function draw(){const g=document.getElementById('g');g.innerHTML='';for(let r=0;r<R;r++)for(let c=0;c<C;c++){const s=document.createElement('button');s.className='slot'+(b[r][c]===1?' p1':b[r][c]===2?' p2':'');s.onclick=()=>play(c);g.appendChild(s)}}
init();`,
    ),
  },
  {
    id: 'builtin-color-rush',
    title: 'Color Match Rush',
    description: 'Fast Stroop reflex quiz! Does the word match its displayed ink color?',
    category: 'Reflex',
    accent: '#fb7185',
    emoji: '🎨',
    controls: 'Match / Mismatch Buttons',
    code: wrap(
      'Color Match Rush',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Time: <b id="tm">25s</b></span><button class="btn" id="rst">Start</button></div><div id="w" style="font-size:48px;font-weight:900;margin:28px 0">READY?</div><div style="display:flex;gap:12px"><button class="btn" style="background:#22c55e;padding:12px 24px;font-size:15px" id="yes">MATCH</button><button class="btn" style="background:#ef4444;padding:12px 24px;font-size:15px" id="no">NOPE</button></div>`,
      '',
      `const cols=[['RED','#ef4444'],['BLUE','#38bdf8'],['GREEN','#22c55e'],['YELLOW','#facc15'],['PURPLE','#c084fc']];let sc=0,tm=0,curMatch=false,iv;
function next(){const a=cols[Math.random()*5|0];curMatch=Math.random()<.5;const b=curMatch?a:cols.filter(x=>x!==a)[Math.random()*4|0];const w=document.getElementById('w');w.textContent=a[0];w.style.color=b[1]}
function ans(v){if(tm<=0)return;sc=v===curMatch?sc+10:Math.max(0,sc-5);document.getElementById('sc').textContent=sc;next()}
document.getElementById('yes').onclick=()=>ans(true);document.getElementById('no').onclick=()=>ans(false);
document.getElementById('rst').onclick=()=>{clearInterval(iv);sc=0;tm=25;document.getElementById('sc').textContent=0;document.getElementById('tm').textContent='25s';next();iv=setInterval(()=>{tm--;document.getElementById('tm').textContent=tm+'s';if(tm<=0){clearInterval(iv);document.getElementById('w').textContent='Score: '+sc;document.getElementById('w').style.color='#9CFC33'}},1000)};`,
    ),
  },
  {
    id: 'builtin-type-racer',
    title: 'Type Racer',
    description: 'Type glowing arcade words accurately before the 30-second clock hits zero.',
    category: 'Action',
    accent: '#9CFC33',
    emoji: '⌨️',
    controls: 'Keyboard Typing',
    code: wrap(
      'Type Racer',
      `<div class="hud"><span>Words: <b id="sc" class="accent">0</b></span><span>Time: <b id="tm">30s</b></span><button class="btn" id="rst">Start</button></div><div id="wd" style="font-size:38px;font-weight:900;letter-spacing:2px;margin:20px 0;color:#9CFC33">PRESS START</div><input id="in" autocomplete="off" placeholder="Type word here..." style="width:min(320px,86vw);padding:12px 16px;border-radius:12px;border:1px solid #9CFC33;background:#040c08;color:#fff;font-size:18px;text-align:center;outline:none">`,
      '',
      `const words=['rocket','galaxy','shield','portal','matrix','nebula','thunder','cyber','plasma','sprint','arcade','fusion','comet','pixel','quantum','laser','spark','turbo','vector','nova'];let sc=0,tm=0,cur='',iv;const inp=document.getElementById('in');
function next(){cur=words[Math.random()*words.length|0];document.getElementById('wd').textContent=cur.toUpperCase()}
inp.oninput=()=>{if(tm<=0)return;if(inp.value.trim().toLowerCase()===cur){sc++;document.getElementById('sc').textContent=sc;inp.value='';next()}};
document.getElementById('rst').onclick=()=>{clearInterval(iv);sc=0;tm=30;document.getElementById('sc').textContent=0;document.getElementById('tm').textContent='30s';inp.value='';inp.focus();next();iv=setInterval(()=>{tm--;document.getElementById('tm').textContent=tm+'s';if(tm<=0){clearInterval(iv);document.getElementById('wd').textContent=sc*2+' WPM!'}},1000)};`,
    ),
  },
  {
    id: 'builtin-dino-jump',
    title: 'Dino Jump',
    description: 'Leap over neon spikes in an endless high-speed side-scrolling runner!',
    category: 'Arcade',
    accent: '#34d399',
    emoji: '🦖',
    controls: 'Space / Up / Tap',
    code: wrap(
      'Dino Jump',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Best: <b id="bs">0</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="500" height="240"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let y,vy,obs,sc,bs=0,frame,over,sp;
function init(){y=176;vy=0;obs=[];sc=0;frame=0;over=false;sp=5.2}
function jump(){if(over){init();return}if(y>=175)vy=-11.6}
c.addEventListener('pointerdown',jump);addEventListener('keydown',e=>{if(e.code==='Space'||e.key==='ArrowUp'){e.preventDefault();jump()}});document.getElementById('rst').onclick=init;
function loop(){x.fillStyle='#040c08';x.fillRect(0,0,500,240);x.fillStyle='#1f4a30';x.fillRect(0,204,500,36);if(!over){frame++;vy+=0.62;y+=vy;if(y>176){y=176;vy=0}if(frame%Math.max(48,88-Math.floor(sc/25))===0)obs.push({x:510,w:18+Math.random()*14,h:28+Math.random()*18});sp=5.2+Math.min(4.5,sc/80);obs.forEach(o=>{o.x-=sp;if(64+24>o.x&&64<o.x+o.w&&y+28>204-o.h)over=true});obs=obs.filter(o=>o.x>-40);if(frame%6===0){sc++;if(sc>bs){bs=sc;document.getElementById('bs').textContent=bs}document.getElementById('sc').textContent=sc}}
x.fillStyle='#9CFC33';x.fillRect(64,y,26,28);x.fillStyle='#040c08';x.fillRect(82,y+6,4,4);
x.fillStyle='#fb7185';obs.forEach(o=>x.fillRect(o.x,204-o.h,o.w,o.h));
if(over){x.fillStyle='rgba(0,0,0,.65)';x.fillRect(0,0,500,240);x.fillStyle='#fff';x.font='bold 24px system-ui';x.textAlign='center';x.fillText('BONK! Score: '+sc+' (Space to retry)',250,120)}requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
  {
    id: 'builtin-aim-trainer',
    title: 'Aim Trainer',
    description: 'Click glowing shrinking targets as accurately as possible in 30 seconds.',
    category: 'Reflex',
    accent: '#fb7185',
    emoji: '🎯',
    controls: 'Mouse / Tap Targets',
    code: wrap(
      'Aim Trainer',
      `<div class="hud"><span>Hits: <b id="sc" class="accent">0</b></span><span>Acc: <b id="ac">100%</b></span><span>Time: <b id="tm">30s</b></span><button class="btn" id="rst">Start</button></div><canvas id="c" width="480" height="340"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let tx=240,ty=170,tr=26,hits=0,shots=0,tm=0,iv;
function spawn(){tr=18+Math.random()*14;tx=tr+Math.random()*(480-tr*2);ty=tr+Math.random()*(340-tr*2)}
function draw(){x.fillStyle='#040c08';x.fillRect(0,0,480,340);if(tm>0){x.fillStyle='#fb7185';x.beginPath();x.arc(tx,ty,tr,0,Math.PI*2);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(tx,ty,tr*.55,0,Math.PI*2);x.fill();x.fillStyle='#fb7185';x.beginPath();x.arc(tx,ty,tr*.25,0,Math.PI*2);x.fill()}else{x.fillStyle='#9CFC33';x.font='bold 22px system-ui';x.textAlign='center';x.fillText(hits?'Final Hits: '+hits:'Click Start to Begin',240,175)}}
c.addEventListener('pointerdown',e=>{if(tm<=0)return;shots++;const r=c.getBoundingClientRect(),mx=(e.clientX-r.left)*(480/r.width),my=(e.clientY-r.top)*(340/r.height);if(Math.hypot(mx-tx,my-ty)<=tr){hits++;spawn()}document.getElementById('sc').textContent=hits;document.getElementById('ac').textContent=Math.round(hits/shots*100)+'%';draw()});
document.getElementById('rst').onclick=()=>{clearInterval(iv);hits=0;shots=0;tm=30;document.getElementById('sc').textContent=0;document.getElementById('ac').textContent='100%';document.getElementById('tm').textContent='30s';spawn();draw();iv=setInterval(()=>{tm--;document.getElementById('tm').textContent=tm+'s';if(tm<=0){clearInterval(iv);draw()}},1000)};draw();`,
    ),
  },
  {
    id: 'builtin-word-scramble',
    title: 'Word Scramble',
    description: 'Unscramble cosmic & gaming words to build the longest winning streak!',
    category: 'Puzzle',
    accent: '#c084fc',
    emoji: '🔤',
    controls: 'Keyboard / Enter',
    code: wrap(
      'Word Scramble',
      `<div class="hud"><span>Streak: <b id="sc" class="accent">0</b></span><button class="btn" id="hnt">Hint</button><button class="btn" id="skp">Skip</button></div><div id="scr" style="font-size:36px;font-weight:900;letter-spacing:5px;color:#c084fc;margin:20px 0"></div><div id="msg" style="font-size:12px;color:#9cb8a2;margin-bottom:10px;height:16px"></div><input id="in" autocomplete="off" placeholder="Unscramble..." style="width:min(300px,84vw);padding:11px 14px;border-radius:12px;border:1px solid #c084fc;background:#040c08;color:#fff;font-size:17px;text-align:center;outline:none">`,
      '',
      `const list=['planet','galaxy','dragon','shield','portal','wizard','comet','rocket','knight','puzzle','shadow','arcade','energy','beacon'];let cur='',sc=0;const inp=document.getElementById('in');
function shuf(w){let s=w;while(s===w)s=w.split('').sort(()=>Math.random()-.5).join('');return s}
function next(){cur=list[Math.random()*list.length|0];document.getElementById('scr').textContent=shuf(cur).toUpperCase();document.getElementById('msg').textContent='';inp.value=''}
inp.onkeydown=e=>{if(e.key==='Enter'){if(inp.value.trim().toLowerCase()===cur){sc++;document.getElementById('sc').textContent=sc;next()}else document.getElementById('msg').textContent='Not quite — try again!'}};
document.getElementById('hnt').onclick=()=>document.getElementById('msg').textContent='Starts with "'+cur[0].toUpperCase()+'" and ends with "'+cur[cur.length-1].toUpperCase()+'"';
document.getElementById('skp').onclick=()=>{sc=0;document.getElementById('sc').textContent=0;next()};next();`,
    ),
  },
  {
    id: 'builtin-star-catcher',
    title: 'Star Catcher',
    description: 'Catch falling gold stars and dodge red bombs in this chill arcade loop.',
    category: 'Chill',
    accent: '#c084fc',
    emoji: '🌟',
    controls: 'Mouse / Arrow Keys',
    code: wrap(
      'Star Catcher',
      `<div class="hud"><span>Score: <b id="sc" class="accent">0</b></span><span>Lives: <b id="lv">3</b></span><button class="btn" id="rst">Restart</button></div><canvas id="c" width="440" height="380"></canvas>`,
      '',
      `const c=document.getElementById('c'),x=c.getContext('2d');let px,items,sc,lv,frame,over;const keys={};
function init(){px=220;items=[];sc=0;lv=3;frame=0;over=false;document.getElementById('sc').textContent=0;document.getElementById('lv').textContent=3}
c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();px=(e.clientX-r.left)*(440/r.width)});
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);document.getElementById('rst').onclick=init;
function loop(){x.fillStyle='#080614';x.fillRect(0,0,440,380);if(!over){frame++;if(keys['arrowleft']||keys['a'])px-=6;if(keys['arrowright']||keys['d'])px+=6;px=Math.max(32,Math.min(408,px));if(frame%34===0)items.push({x:20+Math.random()*400,y:-16,bad:Math.random()<.24,s:2.2+Math.random()*2});items.forEach(it=>{it.y+=it.s;if(it.y>328&&it.y<360&&Math.abs(it.x-px)<38){it.dead=true;if(it.bad){lv--;document.getElementById('lv').textContent=lv;if(lv<=0)over=true}else{sc+=10;document.getElementById('sc').textContent=sc}}});items=items.filter(it=>!it.dead&&it.y<400)}
x.fillStyle='#38bdf8';x.fillRect(px-34,340,68,14);
x.font='24px system-ui';x.textAlign='center';items.forEach(it=>x.fillText(it.bad?'💣':'⭐',it.x,it.y));
if(over){x.fillStyle='rgba(0,0,0,.65)';x.fillRect(0,0,440,380);x.fillStyle='#fff';x.font='bold 26px system-ui';x.fillText('Score: '+sc,220,190)}requestAnimationFrame(loop)}
init();loop();`,
    ),
  },
];
