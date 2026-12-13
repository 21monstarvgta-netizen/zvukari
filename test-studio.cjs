const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const data={window:{}};vm.runInNewContext(fs.readFileSync('midi-examples.js','utf8'),data);
for(const project of data.window.midiExamples){
 let now=0,id=0;const jobs=new Map(),played=[];
 const els=new Map();const el=selector=>{if(!els.has(selector))els.set(selector,{checked:false,value:'4',textContent:'',replaceChildren(){},classList:{remove(){},add(){}}});return els.get(selector)};
 const view={innerHTML:'',querySelector:el,querySelectorAll:()=>[]};
 const catalog=project.tracks.map(t=>({id:t.instrument,notes:t.noteNames||Array(8).fill('C4')}));
 const context={window:{},location:{hash:'#/studio'},localStorage:{getItem:()=>JSON.stringify(project),setItem(){}},catalog,hiddenBuiltins:new Set(),voiceProfiles:Object.fromEntries(catalog.map(i=>[i.id,{}])),view,esc:String,document:{head:{append(){}},createElement:()=>({}),querySelector:el,querySelectorAll:()=>[],createTextNode:x=>x,addEventListener(){}},audio:()=>({currentTime:now}),synth:(inst,pitch,velocity,at,length)=>{played.push({inst:inst.id,pitch,at,length});return()=>{}},setTimeout:(fn,ms)=>{jobs.set(++id,{fn,at:now+Math.max(0,ms)/1000});return id},clearTimeout:id=>jobs.delete(id)};
 context.window.addEventListener=()=>{};vm.runInNewContext(fs.readFileSync('studio.js','utf8'),context);context.window.renderStudio();el('#transport').onclick();let iterations=0;
 while(jobs.size){assert(++iterations<100000);const [key,job]=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];jobs.delete(key);now=job.at;job.fn();}
 const expected=project.tracks.flatMap(t=>t.notes.map(n=>({inst:t.instrument,pitch:n.pitch,time:n.step*15/project.bpm,length:n.length*15/project.bpm}))).sort((a,b)=>a.time-b.time);
 played.sort((a,b)=>a.at-b.at);assert.equal(played.length,expected.length);const offset=played[0].at-expected[0].time;
 expected.forEach((n,i)=>{assert.equal(played[i].inst,n.inst);assert.equal(played[i].pitch,n.pitch);assert(Math.abs(played[i].at-offset-n.time)<1e-6);assert(Math.abs(played[i].length-n.length)<1e-6)});
 assert(expected.every(n=>n.time+n.length<=project.steps*15/project.bpm));
 console.log(project.title+': PASS, '+played.length+' notes, full timeline '+(project.steps*15/project.bpm).toFixed(2)+'s');
}
