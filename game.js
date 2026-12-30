(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const ui = {deliveries:$('deliveries'),progress:$('progress'),timer:$('timer'),score:$('score'),combo:$('combo'),hill:$('hillName'),bell:$('bellRing'),bellStatus:$('bellStatus'),bellCharge:$('bellCharge'),speed:$('speed'),speedGauge:$('speedGauge'),overlay:$('overlay'),endOverlay:$('endOverlay'),toast:$('toast'),pause:$('pauseBadge')};
  const W=1900,H=1450,ROAD=154;
  const route=[{x:260,y:990},{x:420,y:790},{x:620,y:680},{x:830,y:720},{x:1000,y:575},{x:1190,y:530},{x:1390,y:630},{x:1590,y:560},{x:1680,y:760},{x:1530,y:920},{x:1360,y:1060},{x:1160,y:1010},{x:1010,y:1160},{x:790,y:1170},{x:670,y:1010},{x:480,y:1080}];
  const hills=['GRAÇA','ALFAMA','CASTELO','MOURARIA','BAIXA'];
  const deliveries=[{x:530,y:711,name:'MIRADOURO DA GRAÇA'},{x:913,y:688,name:'RUA DOS REMÉDIOS'},{x:1307,y:599,name:'CASTELO GATE'},{x:1496,y:962,name:'ALFAMA STEPS'},{x:782,y:1120,name:'PRAÇA DO COMÉRCIO'}];
  const keys=new Set();let dpr=1,cw=0,ch=0,last=0,raf=0,toastTimer=0;
  const player={x:route[0].x,y:route[0].y,angle:-.88,speed:0,drift:false};
  const game={state:'ready',time:90,score:0,delivered:0,bell:0,bellActive:0,combo:0,clean:0,shake:0,flash:0,traffic:[],particles:[],seed:235,started:false};
  function rnd(){game.seed=(game.seed*1664525+1013904223)>>>0;return game.seed/4294967296}
  function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);cw=r.width;ch=r.height;canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  window.addEventListener('resize',resize);resize();
  function distSeg(px,py,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((px-a.x)*dx+(py-a.y)*dy)/(dx*dx+dy*dy)));return Math.hypot(px-(a.x+t*dx),py-(a.y+t*dy))}
  function roadDistance(x,y){let d=1e9;for(let i=0;i<route.length;i++)d=Math.min(d,distSeg(x,y,route[i],route[(i+1)%route.length]));return d}
  function pathLine(){ctx.beginPath();ctx.moveTo(route[0].x,route[0].y);for(let i=0;i<route.length;i++){const a=route[i],b=route[(i+1)%route.length];ctx.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2)}ctx.closePath()}
  function initTraffic(){game.traffic=[];for(let i=0;i<9;i++){const idx=(i*2+2)%route.length;const a=route[idx],b=route[(idx+1)%route.length];const t=.25+(i%3)*.22;game.traffic.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,angle:Math.atan2(b.y-a.y,b.x-a.x),speed:1.05+(i%4)*.17,color:['#e7a14f','#477b79','#bf6450','#eee0bb','#6e6c93'][i%5],wait:0,phase:i*3})}}
  initTraffic();
  function drawGround(){const savedSeed=game.seed;game.seed=235;ctx.fillStyle='#c8b07a';ctx.fillRect(0,0,W,H);
    // sun-washed blocks
    for(let y=0;y<H;y+=160)for(let x=0;x<W;x+=160){ctx.fillStyle=((x+y)/160)%2?'#cbb783':'#c6af78';ctx.fillRect(x+4,y+4,152,152);ctx.fillStyle='#c2ab75';for(let k=0;k<8;k++){ctx.fillRect(x+15+k*19,y+18,2,2)}}
    // park gardens
    const parks=[[1050,250,290,185],[250,270,240,190],[1550,240,180,210],[1120,1260,410,130]];
    parks.forEach(([x,y,w,h],j)=>{ctx.fillStyle='#89966a';ctx.beginPath();ctx.roundRect(x,y,w,h,18);ctx.fill();ctx.fillStyle='#98a274';ctx.beginPath();ctx.roundRect(x+12,y+12,w-24,h-24,12);ctx.fill();ctx.strokeStyle='#d5c28d';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x+25,y+h*.56);ctx.lineTo(x+w*.48,y+h*.42);ctx.lineTo(x+w-30,y+h*.63);ctx.stroke();for(let n=0;n<12;n++){const tx=x+24+rnd()*(w-48),ty=y+24+rnd()*(h-48);ctx.fillStyle=n%2?'#566c50':'#61764f';ctx.beginPath();ctx.arc(tx,ty,5+rnd()*5,0,Math.PI*2);ctx.fill()}});
    // river glimpse along lower edge
    const rg=ctx.createLinearGradient(0,1220,0,H);rg.addColorStop(0,'#729696');rg.addColorStop(1,'#668b8b');ctx.fillStyle=rg;ctx.beginPath();ctx.moveTo(0,1302);ctx.quadraticCurveTo(470,1255,830,1320);ctx.quadraticCurveTo(1300,1390,1900,1285);ctx.lineTo(1900,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();ctx.strokeStyle='#d5c58d';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(0,1302);ctx.quadraticCurveTo(470,1255,830,1320);ctx.quadraticCurveTo(1300,1390,1900,1285);ctx.stroke();
    // city blocks/buildings, kept off the road
    const colors=['#d7c6a1','#bd8068','#e1d3b3','#c78f6c','#b9aa89','#e3c88a','#aa9b81'];
    for(let y=70;y<H-110;y+=112)for(let x=60;x<W-70;x+=112){const xx=x+(Math.floor(y/112)%2)*28, yy=y+(rnd()-.5)*18;if(roadDistance(xx,yy)<150||yy>1270)continue;const bw=51+rnd()*34,bh=46+rnd()*38;ctx.save();ctx.translate(xx,yy);ctx.rotate((rnd()-.5)*.09);ctx.fillStyle='#7d7159';ctx.fillRect(-bw/2+7,-bh/2+9,bw,bh);ctx.fillStyle=colors[Math.floor(rnd()*colors.length)];ctx.fillRect(-bw/2,-bh/2,bw,bh);ctx.fillStyle='#ede0c1';ctx.fillRect(-bw/2,-bh/2,bw,5);ctx.fillStyle='#726958';for(let wx=-bw/2+9;wx<bw/2-5;wx+=14){ctx.fillRect(wx,-bh/2+12,5,7);ctx.fillRect(wx,3,5,7)}ctx.fillStyle='#a76f54';ctx.fillRect(-5,bh/2-13,10,13);ctx.restore()}
    // scattered trees
    for(let i=0;i<75;i++){const x=rnd()*W,y=rnd()*H;if(roadDistance(x,y)<120||y>1285)continue;tree(x,y,7+rnd()*8)}game.seed=savedSeed;
  }
  function tree(x,y,r){ctx.fillStyle='#405d49';ctx.beginPath();ctx.ellipse(x+3,y+5,r*1.1,r*.7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=['#687d55','#75855b','#587451'][Math.floor(rnd()*3)];ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a1a06f';ctx.beginPath();ctx.arc(x-r*.25,y-r*.25,r*.35,0,Math.PI*2);ctx.fill()}
  function drawRoad(){ctx.save();pathLine();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#ab9871';ctx.lineWidth=ROAD+19;ctx.stroke();ctx.strokeStyle='#66645a';ctx.lineWidth=ROAD;ctx.stroke();ctx.strokeStyle='#716e62';ctx.lineWidth=ROAD-12;ctx.stroke();
    // cobble flecks
    for(let i=0;i<175;i++){let p=route[i%route.length],q=route[(i+1)%route.length],t=rnd(),x=p.x+(q.x-p.x)*t+(rnd()-.5)*76,y=p.y+(q.y-p.y)*t+(rnd()-.5)*76;if(roadDistance(x,y)<68){ctx.fillStyle=i%2?'#807d6d':'#777569';ctx.fillRect(x,y,3,2)}}
    // lane dashes
    ctx.setLineDash([12,18]);ctx.strokeStyle='#d1bf91';ctx.lineWidth=2;pathLine();ctx.stroke();ctx.setLineDash([]);
    // tram track section, around upper district
    ctx.strokeStyle='#4b514c';ctx.lineWidth=24;ctx.beginPath();ctx.moveTo(610,680);ctx.quadraticCurveTo(815,730,1000,575);ctx.lineTo(1190,530);ctx.stroke();ctx.strokeStyle='#b2a987';ctx.lineWidth=2;[-6,6].forEach(off=>{ctx.beginPath();ctx.moveTo(610,680+off);ctx.quadraticCurveTo(815,730+off,1000,575+off);ctx.lineTo(1190,530+off);ctx.stroke()});
    // small painted crosswalks at junctions
    [[1000,575],[1530,920],[670,1010]].forEach(([x,y])=>{ctx.fillStyle='#ddd0ac';for(let i=-4;i<=4;i++)ctx.fillRect(x-25+i*7,y-42,4,22)});
    ctx.restore()}
  function drawLandmarks(){// tiled roofs and hill-side stair lanes
    ctx.save();
    // viewpoint terrace
    ctx.fillStyle='#b7a785';ctx.fillRect(475,590,115,42);ctx.fillStyle='#eee1c4';ctx.fillRect(480,584,105,6);ctx.fillStyle='#8c765e';ctx.fillRect(487,574,91,9);ctx.fillStyle='#62734e';ctx.beginPath();ctx.arc(513,581,8,Math.PI,0);ctx.fill();ctx.beginPath();ctx.arc(553,581,8,Math.PI,0);ctx.fill();
    // castle silhouette
    ctx.fillStyle='#b6986d';ctx.fillRect(1360,365,136,68);ctx.fillStyle='#997e5e';ctx.fillRect(1370,344,22,25);ctx.fillRect(1421,337,25,32);ctx.fillRect(1474,348,17,21);ctx.fillStyle='#d7bd8c';for(let x=1378;x<1485;x+=21)ctx.fillRect(x,386,7,12);
    // church facade
    ctx.fillStyle='#e2d3b3';ctx.fillRect(765,850,73,54);ctx.fillStyle='#bc8b6e';ctx.fillRect(788,823,28,30);ctx.fillStyle='#e2d3b3';ctx.beginPath();ctx.moveTo(788,824);ctx.lineTo(802,801);ctx.lineTo(816,824);ctx.fill();ctx.fillStyle='#706b5e';ctx.beginPath();ctx.arc(801,878,10,Math.PI,0);ctx.fill();
    // hillside stair lines
    ctx.strokeStyle='#d7c69f';ctx.lineWidth=5;for(let i=0;i<8;i++){ctx.beginPath();ctx.moveTo(270+i*9,858+i*7);ctx.lineTo(330+i*9,858+i*7);ctx.stroke()}
    ctx.restore()}
  function drawDestinations(){deliveries.forEach((d,i)=>{if(i<game.delivered)return;const active=i===game.delivered;const pulse=active?(1+Math.sin(performance.now()/180))*.5:0;ctx.save();ctx.translate(d.x,d.y);ctx.globalAlpha=active?1:.45;ctx.fillStyle=active?'#f0814d':'#fff0c8';ctx.beginPath();ctx.ellipse(0,0,25+pulse*5,12+pulse*3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#213a30';ctx.beginPath();ctx.arc(0,-29-pulse*2,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f8eed5';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('＋',0,-25-pulse*2);ctx.restore()})}
  function drawTraffic(dt){game.traffic.forEach(t=>{if(t.wait>0)t.wait-=dt;else{let closest=0,near=1e9;for(let i=0;i<route.length;i++){let q=distSeg(t.x,t.y,route[i],route[(i+1)%route.length]);if(q<near){near=q;closest=i}}const a=route[closest],b=route[(closest+1)%route.length];t.angle=Math.atan2(b.y-a.y,b.x-a.x);t.x+=Math.cos(t.angle)*t.speed*dt*60;t.y+=Math.sin(t.angle)*t.speed*dt*60;if(distSeg(t.x,t.y,a,b)>Math.hypot(b.x-a.x,b.y-a.y)*.9){t.x=b.x;t.y=b.y}}
      ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.angle);ctx.fillStyle='#312e29';ctx.fillRect(-14,-9,29,18);ctx.fillStyle=t.color;ctx.fillRect(-12,-8,24,16);ctx.fillStyle='#d8d0b4';ctx.fillRect(1,-6,8,12);ctx.fillStyle='#e9cf87';ctx.fillRect(10,-6,3,4);ctx.fillStyle='#262923';ctx.fillRect(-8,-10,6,2);ctx.fillRect(7,-10,6,2);ctx.restore()})}
  function drawPlayer(){ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);if(game.shake>0){ctx.translate((rnd()-.5)*game.shake,(rnd()-.5)*game.shake)}ctx.fillStyle='#353027';ctx.fillRect(-17,-11,35,22);ctx.fillStyle='#ed754b';ctx.fillRect(-15,-9,30,18);ctx.fillStyle='#f1d4a0';ctx.fillRect(1,-7,10,14);ctx.fillStyle='#b84e39';ctx.fillRect(-13,-7,6,14);ctx.fillStyle='#f9df97';ctx.fillRect(13,-6,3,4);ctx.fillStyle='#d64e3e';ctx.fillRect(13,3,3,4);ctx.fillStyle='#2c322c';ctx.fillRect(-10,-12,7,2);ctx.fillRect(5,-12,7,2);ctx.fillRect(-10,10,7,2);ctx.fillRect(5,10,7,2);ctx.restore()}
  function drawParticles(dt){game.particles=game.particles.filter(p=>p.life>0);game.particles.forEach(p=>{p.life-=dt;p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)});ctx.globalAlpha=1}
  function particleBurst(x,y,color,n=12){for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,s=1+rnd()*3;game.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.45+rnd()*.6,max:.9,size:2+rnd()*3,color})}}
  function hillAt(){const i=Math.min(4,Math.floor(((player.x+player.y*.3)/800)%5));ui.hill.textContent=hills[i]}
  function centerCanvas(){const scale=Math.min(cw/780,ch/460,1.15);return scale}
  function render(dt){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);const z=centerCanvas(),camX=Math.max(cw/2/z,Math.min(W-cw/2/z,player.x)),camY=Math.max(ch/2/z,Math.min(H-ch/2/z,player.y));ctx.save();ctx.translate(cw/2, ch/2);ctx.scale(z,z);ctx.translate(-camX,-camY);drawGround();drawRoad();drawLandmarks();drawDestinations();drawTraffic(dt);drawPlayer();drawParticles(dt);ctx.restore();
    ui.speed.textContent=Math.round(Math.abs(player.speed)*22);ui.speedGauge.style.width=Math.min(100,Math.abs(player.speed)/5.7*100)+'%';ui.deliveries.textContent=game.delivered;ui.progress.style.width=(game.delivered/5*100)+'%';ui.score.textContent=String(game.score).padStart(5,'0');ui.timer.textContent=`${String(Math.floor(game.time/60)).padStart(2,'0')}:${String(Math.max(0,Math.ceil(game.time%60))).padStart(2,'0')}`;ui.bellCharge.style.width=(Math.max(0,1-game.bell/5)*100)+'%';ui.bellStatus.textContent=game.bell>0?`${Math.ceil(game.bell)}s · RECHARGING`:'E · READY';ui.bell.classList.toggle('active',game.bellActive>0);hillAt()}
  function toast(msg){ui.toast.textContent=msg;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),1900)}
  function finish(win){game.state='over';$('endEyebrow').textContent=win?'THE PASTELARIA IS STILL OPEN':'THE SUN SET ON THE ROUTE';$('endTitle').textContent=win?'DELIVERY LEGEND.':'SO CLOSE.';$('endCopy').textContent=win?'Five warm boxes, one very happy Alfama. You made the golden hour.':`${game.delivered} of 5 boxes made it across town. The pastelaria will save you one for tomorrow.`;$('finalScore').textContent=String(game.score).padStart(5,'0');ui.endOverlay.classList.remove('hidden')}
  function start(){player.x=route[0].x;player.y=route[0].y;player.angle=-.88;player.speed=0;game.time=90;game.score=0;game.delivered=0;game.bell=0;game.bellActive=0;game.combo=0;game.state='play';game.particles=[];game.shake=0;initTraffic();ui.overlay.classList.add('hidden');ui.endOverlay.classList.add('hidden');ui.pause.classList.remove('show');toast('FIRST DROP: MIRADOURO DA GRAÇA')}
  function togglePause(){if(game.state==='play'){game.state='paused';ui.pause.classList.add('show')}else if(game.state==='paused'){game.state='play';ui.pause.classList.remove('show')}}
  function useBell(){if(game.state!=='play'||game.bell>0)return;game.bell=5;game.bellActive=2.2;game.score+=50;let caught=0;game.traffic.forEach(t=>{if(Math.hypot(t.x-player.x,t.y-player.y)<270){t.wait=2.4;caught++}});if(caught){player.speed=Math.min(6.8,player.speed+1.9);game.score+=caught*75;toast(`TRAM BELL! DRAFT BOOST +${50+caught*75}`)}else toast('TRAM BELL! THE STREET CLEARS');particleBurst(player.x,player.y,'#f1bd76',20)}
  function update(dt){if(game.state!=='play')return;dt=Math.min(dt,.035);game.time-=dt;if(game.time<=0){game.time=0;finish(false);return}if(game.bell>0)game.bell=Math.max(0,game.bell-dt);if(game.bellActive>0)game.bellActive-=dt;
    const up=keys.has('w')||keys.has('arrowup'),down=keys.has('s')||keys.has('arrowdown'),left=keys.has('a')||keys.has('arrowleft'),right=keys.has('d')||keys.has('arrowright'),drift=keys.has(' ');player.drift=drift;
    if(up)player.speed+=.075*(drift?.8:1);if(down)player.speed-=.085;player.speed*=Math.pow((up||down)?0.992:0.974,dt*60);player.speed=Math.max(-2.2,Math.min(drift?6.6:5.7,player.speed));
    const steer=(right?1:0)-(left?1:0);if(steer)player.angle+=steer*(.026+Math.min(Math.abs(player.speed),5)*.007)*(player.speed<0?-1:1)*(drift?1.32:1)*dt*60;
    const oldx=player.x,oldy=player.y;player.x+=Math.cos(player.angle)*player.speed*dt*60;player.y+=Math.sin(player.angle)*player.speed*dt*60;player.x=Math.max(45,Math.min(W-45,player.x));player.y=Math.max(45,Math.min(H-45,player.y));
    const off=roadDistance(player.x,player.y);if(off>ROAD*.55){player.speed*=Math.pow(.94,dt*60);if(off>ROAD*.92){player.speed*=Math.pow(.91,dt*60);if(Math.abs(player.speed)>2.7){game.shake=2;game.score=Math.max(0,game.score-1)}}}else{if(game.shake>0)game.shake-=dt*18}
    if(drift&&Math.abs(player.speed)>2.2&&off<ROAD*.55&&Math.random()<dt*11){particleBurst(player.x-Math.cos(player.angle)*12,player.y-Math.sin(player.angle)*12,'#e7c77d',1);game.score+=1}
    // delivery zone
    const target=deliveries[game.delivered];if(target&&Math.hypot(player.x-target.x,player.y-target.y)<51&&Math.abs(player.speed)<4.4){game.delivered++;game.combo++;const bonus=300+Math.round(game.time*2)+game.combo*80;game.score+=bonus;game.clean++;particleBurst(target.x,target.y,'#f4cc7c',24);if(game.delivered>=5){finish(true);return}toast(`${target.name}  ·  +${bonus} PTS`)}
    // traffic bump
    game.traffic.forEach(t=>{const d=Math.hypot(player.x-t.x,player.y-t.y);if(d<28&&Math.abs(player.speed)>1){player.speed*=-.42;game.score=Math.max(0,game.score-160);game.shake=8;t.wait=1.1;particleBurst(player.x,player.y,'#e99059',8);toast('OOPS! WATCH THE TRAM LANE');game.combo=0}});
  }
  function loop(now){const dt=(now-last)/1000||0;last=now;if(game.state==='play')update(dt);render(dt);raf=requestAnimationFrame(loop)}
  $('startButton').addEventListener('click',start);$('restartButton').addEventListener('click',start);$('resumeButton').addEventListener('click',togglePause);$('touchBell').addEventListener('pointerdown',e=>{e.preventDefault();useBell()});$('soundButton').addEventListener('click',e=>{e.currentTarget.innerHTML=e.currentTarget.dataset.off==='1'?'♫ <span>SOUND</span>':'♫ <span>MUTED</span>';e.currentTarget.dataset.off=e.currentTarget.dataset.off==='1'?'0':'1'});
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys.add(k);if(k==='e')useBell();if(k==='escape')togglePause()});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
  // touch steering: left/right halves steer, upper/lower zones accelerate/brake; touch controls always available on small devices
  let touchKey=null;canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||game.state!=='play')return;canvas.setPointerCapture(e.pointerId);const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;touchKey=x<.5?'a':'d';keys.add(touchKey);keys.add(y<.75?'w':' ')});canvas.addEventListener('pointerup',()=>{if(touchKey)keys.delete(touchKey);keys.delete('w');keys.delete(' ');touchKey=null});canvas.addEventListener('pointercancel',()=>{keys.clear();touchKey=null});
  // initial painted scene
  last=performance.now();raf=requestAnimationFrame(loop);
})();
