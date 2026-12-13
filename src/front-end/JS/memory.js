(() => {
"use strict";
const countries = [
  { name: { lt: 'Lietuva', en: 'Lithuania' }, flag: 'linear-gradient(#fdb913 33.33%, #006a44 33.33% 66.67%, #c1272d 66.67%)' },
  { name: { lt: 'Latvija', en: 'Latvia' }, flag: 'linear-gradient(#9e3039 40%, white 40% 60%, #9e3039 60%)' },
  { name: { lt: 'Estija', en: 'Estonia' }, flag: 'linear-gradient(#0072ce 33.33%, black 33.33% 66.67%, white 66.67%)' },
  { name: { lt: 'Vokietija', en: 'Germany' }, flag: 'linear-gradient(black 33.33%, #dd0000 33.33% 66.67%, #ffce00 66.67%)' },
  { name: { lt: 'Prancūzija', en: 'France' }, flag: 'linear-gradient(90deg, #002654 33.33%, white 33.33% 66.67%, #ed2939 66.67%)' },
  { name: { lt: 'Italija', en: 'Italy' }, flag: 'linear-gradient(90deg, #009246 33.33%, white 33.33% 66.67%, #ce2b37 66.67%)' },
  { name: { lt: 'Ukraina', en: 'Ukraine' }, flag: 'linear-gradient(#0057b7 50%, #ffd700 50%)' },
  { name: { lt: 'Lenkija', en: 'Poland' }, flag: 'linear-gradient(white 50%, #dc143c 50%)' },
];


const panel=document.querySelector('#game-memory'), board=panel.querySelector('#memory-board');
const message=panel.querySelector('#memory-message');
let size=2, cards=[], open=[], attempts=0, matches=0, timer=null, save=null, completed=false;
function counters(){panel.querySelector('#memory-matches').textContent=matches+' / '+countries.length;panel.querySelector('#memory-attempts').textContent=attempts;}
function render(card){
 card.button.toggleAttribute('data-open',card.open);card.button.toggleAttribute('data-matched',card.matched);
 card.button.setAttribute('aria-disabled',String(card.open));card.button.setAttribute('aria-label',card.open?card.country.name.en:'Face-down card '+(card.index+1));
 card.button.replaceChildren();
 if(card.open){const flag=document.createElement('span');flag.className='memory-flag';flag.style.background=card.country.flag;flag.setAttribute('aria-hidden','true');const label=document.createElement('small');label.textContent=card.country.name.en;card.button.append(flag,label);}
 else{const logo=document.createElement('img');logo.src='../games/memory/midi-logo.png';logo.alt='';card.button.append(logo);}
}
function flip(card){
 if(timer!==null||card.open||completed)return;
 card.open=true;render(card);open.push(card);
 if(open.length<size)return;
 attempts++;const turn=open;open=[];
 if(turn.every(item=>item.country===turn[0].country)){
  matches++;turn.forEach(item=>{item.matched=true;render(item)});message.textContent='Match found!';
  if(matches===countries.length){completed=true;message.textContent='All matched! Finished in '+attempts+' attempts. Play again with New game.';save?.(attempts,size===3?'triples':'pairs');}
 }else{message.textContent='Try again.';timer=setTimeout(()=>{turn.forEach(item=>{item.open=false;render(item)});timer=null;},650);}
 counters();
}
function start(){
 clearTimeout(timer);timer=null;open=[];attempts=0;matches=0;completed=false;save=window.MidiResults.begin('memory');
 const deck=countries.flatMap(country=>Array(size).fill(country));
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
 cards=deck.map((country,index)=>{const button=document.createElement('button');button.type='button';button.className='memory-card';const card={country,index,button,open:false,matched:false};button.addEventListener('click',()=>flip(card));render(card);return card;});
 board.replaceChildren(...cards.map(card=>card.button));board.toggleAttribute('data-triple',size===3);
 message.textContent='Find matching '+(size===3?'triples':'pairs')+'. Fewer attempts means a better result.';counters();
}
for(const [id,value]of [['memory-pairs',2],['memory-triples',3]])panel.querySelector('#'+id).addEventListener('click',()=>{size=value;panel.querySelector('#memory-pairs').setAttribute('aria-pressed',String(size===2));panel.querySelector('#memory-triples').setAttribute('aria-pressed',String(size===3));start();});
panel.querySelector('#memory-restart').addEventListener('click',start);
panel.addEventListener('beforetoggle',event=>{if(event.newState==='open')start();else{clearTimeout(timer);timer=null;}});
})();
