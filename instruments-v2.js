/* Distinct additive voices; no external audio dependencies. */
const voiceProfiles={
 piano:{partials:[1,.32,.14,.07],attack:.008,decay:3,release:.25},
 'electric-piano':{partials:[1,.1,.3,.04],attack:.006,decay:4,release:.3},
 flute:{partials:[1,.13,.04,.015],attack:.07,decay:16,release:.18,vibrato:4},
 clarinet:{partials:[1,.02,.48,.01,.22,.01,.08],attack:.045,decay:14,release:.12,vibrato:2},
 organ:{partials:[1,.65,.3,.22,.08,.1],attack:.018,decay:30,release:.15},
 accordion:{partials:[1,.45,.22,.12,.08],attack:.04,decay:18,release:.13,detune:5},
 harp:{partials:[1,.27,.1,.04],attack:.004,decay:2.7,release:.55},
 marimba:{partials:[1,.25,.07],ratios:[1,4,10],attack:.003,decay:1.15,release:.22},
 'music-box':{partials:[1,.2,.07],ratios:[1,2.76,5.4],attack:.002,decay:2,release:.5},
 'strings-ensemble':{partials:[1,.38,.2,.12,.07],attack:.22,decay:18,release:.6,detune:7,vibrato:3},
 'soft-bass':{partials:[1,.3,.08],attack:.012,decay:1.8,release:.1,octave:.25}
};
for(const [id,name] of [['clarinet','Кларнет'],['marimba','Маримба'],['accordion','Аккордеон']]){const i={id,name,type:'keys',tone:'#748e97',description:'Выразительный тембр для мелодии и аккомпанемента.',notes:[...builtins.find(i=>i.id==='organ').notes]};builtins.push(i);catalog.push(i)}
const legacySynth=synth;let room=null;
function roomBus(){const c=audio();if(room)return room;room=c.createGain();room.gain.value=.16;const delay=c.createDelay(1),feedback=c.createGain(),filter=c.createBiquadFilter();delay.delayTime.value=.19;feedback.gain.value=.23;filter.type='lowpass';filter.frequency.value=2400;room.connect(delay);delay.connect(filter);filter.connect(feedback);feedback.connect(delay);filter.connect(master);return room}
synth=function(inst,index,velocity=1,when=null,duration=null){const p=voiceProfiles[inst.id];if(!p)return legacySynth(inst,index);const c=audio(),at=Math.max(c.currentTime,when??c.currentTime),f=frequency(inst.notes[index])*(p.octave||1),gain=c.createGain(),pan=c.createStereoPanner(),nodes=[];pan.pan.value=inst.id==='harp'?-.22:inst.id==='strings-ensemble'?.22:0;gain.connect(pan);pan.connect(master);if(inst.id!=='soft-bass')pan.connect(roomBus());const level=.105*Math.max(.05,Math.min(1,velocity));gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+p.attack);gain.gain.exponentialRampToValueAtTime(.0001,at+p.decay);
p.partials.forEach((amp,j)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*(p.ratios?.[j]||j+1);o.detune.value=p.detune?(j%2?1:-1)*p.detune:0;g.gain.value=amp/p.partials.reduce((a,b)=>a+b,0);o.connect(g).connect(gain);o.start(at);o.stop(at+Math.max(p.decay,20)+2);nodes.push(o);if(p.vibrato){const l=c.createOscillator(),v=c.createGain();l.frequency.value=5.2;v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(p.vibrato,at+.4);l.connect(v).connect(o.detune);l.start(at);l.stop(at+22);nodes.push(l)}});
let ended=false;const release=(time)=>{if(ended)return;ended=true;const t=Math.max(c.currentTime,time);gain.gain.cancelAndHoldAtTime(t);gain.gain.setTargetAtTime(.0001,t,p.release/3);nodes.forEach(o=>{try{o.stop(t+p.release+.1)}catch{}});setTimeout(()=>{gain.disconnect();pan.disconnect()},Math.max(0,t-c.currentTime+p.release+.2)*1000)};if(duration!==null){const end=at+duration;gain.gain.cancelAndHoldAtTime(end);gain.gain.setTargetAtTime(.0001,end,p.release/3);nodes.forEach(o=>{try{o.stop(end+p.release+.1)}catch{}})}return ()=>release(c.currentTime)};
const originalInstrument=renderInstrument;
renderInstrument=function(inst){originalInstrument(inst);if(inst.type!=='keys')return;const kb=view.querySelector('.keyboard');kb.classList.add('real-keyboard');let white=0;kb.querySelectorAll('[data-note]').forEach(b=>{const n=inst.notes[+b.dataset.note],name=typeof n==='string'?n:n.label,black=name.includes('#');b.classList.add(black?'black-key':'white-key');b.style.left=`${(black?white-.32:white)*48}px`;b.style.width=black?'30px':'48px';if(!black)white++;b.innerHTML=`<span>${esc(name)}</span>`});kb.style.width=`${white*48}px`;const scroll=document.createElement('div');scroll.className='keyboard-scroll';kb.before(scroll);scroll.append(kb);const caption=document.createElement('p');caption.className='keyboard-caption';caption.textContent=inst.id==='organ'?'ОРГАН • 3 ОКТАВЫ • прокручивай клавиатуру в сторону':'Прокручивай клавиатуру в сторону • удерживай клавиши';scroll.before(caption)};
for(const id of ['organ','flute','harp','strings-ensemble','music-box','soft-bass','clarinet','marimba','accordion']){const item=builtins.find(i=>i.id===id);item.image=`images/${id}-v2.png`}

Object.assign(voiceProfiles,{
 'midi-square':{partials:[1,0,.33,0,.2,0,.14],attack:.008,decay:8,release:.1},
 'midi-sine':{partials:[1],attack:.008,decay:6,release:.1},
 'midi-sitar':{partials:[1,.5,.25,.15,.1],attack:.002,decay:1.1,release:.2},
 'midi-steel':{partials:[1,.48,.18,.08],ratios:[1,2,3,4.2],attack:.002,decay:1.5,release:.25}
});
