// Letras do "Em breve" entram uma a uma e depois brilham
const ag=document.querySelector('.aguarde');
[...'Em\u00a0breve'].forEach((c,i)=>{const s=document.createElement('span');s.textContent=c;s.setAttribute('aria-hidden','true');s.style.animationDelay=(1.4+i*.05)+'s,'+(2.1+i*.12)+'s';ag.appendChild(s)});
const pb=document.createElement('b');pb.setAttribute('aria-hidden','true');ag.appendChild(pb);
for(let k=0;k<3;k++){const p=document.createElement('i');p.textContent='.';pb.appendChild(p)}

// Frase que troca: o serviço
{const tr=document.getElementById('troca'),ems=[...tr.querySelectorAll('em')];let k=0;
 const ics=[...document.querySelectorAll('#icone svg')];
 const larg=()=>{tr.style.width=Math.ceil(ems[k].getBoundingClientRect().width)+1+'px'};larg();addEventListener('resize',larg);document.fonts&&document.fonts.ready.then(larg);
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)setTimeout(()=>setInterval(()=>{
  const a=ems[k];k=(k+1)%ems.length;const b=ems[k];
  a.classList.remove('on');a.classList.add('fora');ics[(k+ems.length-1)%ems.length].classList.remove('on');ics[k].classList.add('on');larg();b.classList.remove('fora');b.classList.add('on');
  setTimeout(()=>a.classList.remove('fora'),500)},1800),2300);}

// Fundo: luz que segue o ponteiro e anéis no clique (só CSS na GPU)
// Limites: um efeito a cada 100 ms, no máximo 20 anéis vivos, e nada disso com movimento reduzido.
{const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const luz=document.getElementById('luz');let x=innerWidth/2,y=innerHeight*.45,tx=x,ty=y,anda=false;
 const INTERVALO=100,MAX_ANEIS=20,VIDA=1600;let ultimo=0,vivos=0;
 function passo(){x+=(tx-x)*.12;y+=(ty-y)*.12;luz.style.transform=`translate(${x}px,${y}px)`;
  if(Math.abs(tx-x)+Math.abs(ty-y)>.5)requestAnimationFrame(passo);else anda=false}
 function segue(e){tx=e.clientX;ty=e.clientY;if(!anda){anda=true;requestAnimationFrame(passo)}}
 function anel(cx,cy,classe){if(vivos>=MAX_ANEIS)return;vivos++;
  const a=document.createElement('div');a.className='anel '+classe;a.style.setProperty('--p',`translate(${cx}px,${cy}px)`);
  let fora=false;const tira=()=>{if(fora)return;fora=true;vivos--;a.remove()};
  a.addEventListener('animationend',tira);setTimeout(tira,VIDA);document.body.appendChild(a)}
 if(!calmo){
  addEventListener('pointermove',segue,{passive:true});
  addEventListener('pointerdown',e=>{segue(e);const agora=performance.now();if(agora-ultimo<INTERVALO)return;ultimo=agora;
   anel(e.clientX,e.clientY,'');anel(e.clientX,e.clientY,'b')});}}
