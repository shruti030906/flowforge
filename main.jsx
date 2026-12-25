import React,{useState as state,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Workflow,History,Inbox,Plus,Minus,Play,ChevronRight,ChevronDown,FileText,Webhook,Clock,Database, Bell,ListFilter,ChartColumn,Check,ArrowUp,ArrowDown,Trash2,X,Layers,Settings2,GripVertical,Maximize,CloudCheck,Zap} from 'lucide-react'
import './style.css'
import {Sun,Moon} from 'lucide-react'

function ThemeSwitch(){
 const [dark,setDark]=state(()=>document.documentElement.classList.contains('dark'))
 const label=dark?'Switch to light mode':'Switch to dark mode'
 function toggle(){
  document.documentElement.classList.toggle('dark',!dark)
  setDark(!dark)
  try {localStorage.setItem('relay-theme',dark?'light':'dark')} catch {}
 }
 return <button className="theme" title={label} aria-label={label} onClick={toggle}>
  {dark?<Sun/>:<Moon/>}
 </button>
}
const types={
 'Form submission':[FileText,'#7248ed','When a form is submitted'],
 Webhook:[Webhook,'#7248ed','When a POST request arrives'],
 Schedule:[Clock,'#7248ed','Run on a timer'],
 Filter:[ListFilter,'#d88412','email'],
 'Save record':[Database,'#2378df','Sales leads'],
 'Send notification':[Bell,'#099775','New submission from {{name}}'],
 'Generate report':[ChartColumn,'#dd5888','Submission summary']
}
const keys=Object.keys(types)
function Icon({type}){const [Shape,color]=types[type];return <span className="icon" style={{color,background:color+'16'}}><Shape size={23}/></span>}
async function api(path='',body){
 const res=await fetch('/api'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!res.ok)throw Error(await res.text())
 return res.json()
}
function App(){
 const [data,D]=state({flows:[],runs:[],outputs:[]}),[f,F]=state(),[sel,S]=state(0),[modal,M]=state(''),[zoom,Z]=state(100),[dirty,B]=state(false),[pos,P]=state(0),[error,E]=state(''),[drag,G]=state(null)
 function load(x){F(x);S(0);M('');B(false)}
 async function refresh(){try{let d=await api();D(d);F(prev=>prev||d.flows[0])}catch(e){E(e.message)}}
 useEffect(()=>{refresh();let t=setInterval(refresh,2000);return()=>clearInterval(t)},[])
 if(!f)return error||'Loading Relay…'
 const step=f.steps[sel-1],type=step?.type||f.trigger
 function edit(p){F({...f,...p});B(true)}
 function change(p){edit({steps:f.steps.map((x,i)=>i===sel-1?{...x,...p}:x)})}
 async function save(){
 const x=await api('/flows',f);F(x);B(false);await refresh();return x
 }
 function safe(fn){return async e=>{e?.preventDefault();E('');try{await fn(e)}catch(err){E(err.message)}}}
 function move(from,to){
 let a=[...f.steps],s=a.splice(from-1,1)[0];a.splice(to-1,0,s);edit({steps:a});S(to)
 }
 function switchFlow(x){if(!dirty||confirm('Discard unsaved changes?'))load(x)}
 const endpoint=location.origin+'/api/'+(f.trigger==='Webhook'?'hooks':'form')+'/'+f.id
 const records=modal==='Run history'?data.runs:data.outputs
 return <>
 <nav><div className="logo"><Layers size={26}/></div>
 {[[Workflow,'Workflows'],[History,'Run history'],[Inbox,'Inbox & records']].map(([I,t])=><button key={t} title={t} className={modal===t||!modal&&t==='Workflows'?'on':''} onClick={()=>M(t)}><I size={21}/></button>)}
 <ThemeSwitch/><div className="avatar">S</div></nav>
 <header><strong>Relay</strong><button onClick={()=>M('Workflows')}>Workflows</button><ChevronRight/><input aria-label="Workflow name" value={f.name} onChange={e=>edit({name:e.target.value})}/>
 <div className="space"/>{dirty?<button className="border" onClick={safe(save)}>Save</button>:<small><CloudCheck/> Saved</small>}
 <button className="border" onClick={safe(async()=>{if(dirty)await save();M('Test run')})}><Play/>Test run</button>
 <button className="primary" onClick={()=>M('Workflows')}><Plus/>New workflow</button></header>
 <main>
 <section>
 <div className="bar"><b><Workflow/> Editor</b><button onClick={()=>M('Run history')}><History/> Runs</button><div className="space"/><button onClick={()=>edit({active:!f.active})}>{f.active?'Active':'Paused'}<i className={f.active?'enabled':''}/></button></div>
 <div className="scroll"><div className="flow" style={{zoom:zoom/100}}>
 {[{type:f.trigger},...f.steps].map(({type:t,value},i)=><React.Fragment key={i}>
 {i===0&&<small className="start"><Zap/> TRIGGER</small>}
 <button draggable={!!i} onDragStart={()=>G(i)} onDragOver={e=>e.preventDefault()} onDrop={()=>{if(i&&drag)move(drag,i);G(null)}} onClick={()=>S(i)} className={'card '+(sel===i?'selected':'')}>
 <Icon type={t}/><div><b>{t}</b><small>{!i?(t==='Schedule'?'Every '+f.minutes+' min':types[t][2]):t==='Filter'?value+' is present':value}</small></div>
 <div className="space"/>{i>0&&<GripVertical/>}<Check className="check"/></button>
 <div className="link"><button title="Insert step" onClick={()=>{P(i);M('Add a step')}}><Plus/></button></div>
 </React.Fragment>)}
 <button className="add" onClick={()=>{P(f.steps.length);M('Add a step')}}>Add step</button>
 </div></div>
 <footer><button title="Zoom out" onClick={()=>Z(Math.max(50,zoom-10))}><Minus/></button>{zoom}%<button title="Zoom in" onClick={()=>Z(Math.min(150,zoom+10))}><Plus/></button><button title="Reset zoom" onClick={()=>Z(100)}><Maximize/></button></footer>
 </section>
 <aside><h3><Settings2/> Step settings</h3>
 <article><div className="row"><Icon type={type}/><div><small>{sel?'STEP '+sel:'TRIGGER'}</small><h2>{type}</h2></div></div>
 {!step?<><label>Trigger type</label><select value={type} onChange={e=>edit({trigger:e.target.value})}>{keys.slice(0,3).map(k=><option key={k}>{k}</option>)}</select>
 {type==='Schedule'?<><label>Interval in minutes</label><input type="number" min="1" value={f.minutes} onChange={e=>edit({minutes:+e.target.value})}/></>:<>
 {type==='Form submission'&&<><label>Form fields</label><div className="fields">{['Name','Email','Company'].map(x=><div key={x}>{x}<small>{x==='Email'?'Email':'Text'}</small></div>)}</div></>}
 <button className="wide" onClick={safe(async()=>{if(dirty)await save();M(type==='Webhook'?'Webhook URL':'Submit form')})}>{type==='Webhook'?'Show URL':'Open form'}<ChevronRight/></button></>}
 </>:<>
 <label>Step type</label><select value={type} onChange={e=>change({type:e.target.value,value:types[e.target.value][2]})}>{keys.slice(3).map(k=><option key={k}>{k}</option>)}</select>
 <label>{{Filter:'Required field','Send notification':'Inbox message','Save record':'Collection name','Generate report':'Report title'}[type]}</label>
 <input value={step.value} onChange={e=>change({value:e.target.value})}/>
 <p>{{Filter:'Stop if the input field is empty.','Send notification':'Use {{name}}, {{email}} or any input key.','Generate report':'Includes saved records from this workflow among the latest 200 outputs.','Save record':'Stores the submission in Inbox & records.'}[type]}</p>
 <div className="row"><button disabled={sel===1} onClick={()=>move(sel,sel-1)}><ArrowUp/></button><button disabled={sel===f.steps.length} onClick={()=>move(sel,sel+1)}><ArrowDown/></button><button onClick={()=>{edit({steps:f.steps.filter((_,i)=>i!==sel-1)});S(0)}}><Trash2/>Remove</button></div>
 </>}
 <hr/><h4>Retry policy</h4><label>Retries per action</label><select value={f.retries} onChange={e=>edit({retries:+e.target.value})}>{[0,1,2,3,4].map(x=><option key={x} value={x}>{x} retries</option>)}</select>
 <p>Wait 1 second before retrying, then double the delay after each failure.</p>
 </article></aside></main>
 {modal&&<div className="shade" onMouseDown={e=>{if(e.target===e.currentTarget)M('')}}><dialog open><h3>{modal}<div className="space"/><button onClick={()=>M('')}><X/></button></h3>
 {modal==='Workflows'?<><button className="primary" onClick={()=>switchFlow({...f,id:undefined,name:'Untitled workflow',active:false,trigger:'Form submission',steps:[]})}><Plus/>Create workflow</button>{data.flows.map(x=><button className="item" key={x.id} onClick={()=>switchFlow(x)}><Icon type={x.trigger}/>{x.name}<small>{x.active?'Active':'Paused'}</small></button>)}</>:
 modal==='Add a step'?keys.slice(3).map(t=><button className="item" key={t} onClick={()=>{let a=[...f.steps];a.splice(pos,0,{type:t,value:types[t][2]});edit({steps:a});S(pos+1);M('')}}><Icon type={t}/>{t}</button>):
 modal==='Webhook URL'?<><p>POST a JSON object to this address while active.</p><code>{endpoint}</code></>:
 ['Test run','Submit form'].includes(modal)?<form onSubmit={safe(async e=>{
 let body=Object.fromEntries(new FormData(e.currentTarget))
 if(modal==='Test run')body={...JSON.parse(body.payload),simulate:!!body.simulate}
 await api('/'+(modal==='Test run'?'test':'form')+'/'+f.id,body);await refresh();M('Run history')
 })}>{modal==='Test run'?<><label>Sample input (JSON)</label><textarea name="payload" defaultValue={JSON.stringify({name:'Maya Chen',email:'maya@example.com',company:'Studio'},null,2)}/><p><input type="checkbox" name="simulate"/> Fail first notification attempt</p></>:['Name','Email','Company'].map(x=><label key={x}>{x}<input name={x.toLowerCase()} type={x==='Email'?'email':'text'}/></label>)}<button className="primary">Submit</button></form>:
 records.length?records.map(r=><details key={r.id}><summary>{r.flow?r.flow.name+' · '+r.status:r.type+' · '+r.value}<small>{new Date(r.at).toLocaleString()}</small></summary><pre>{r.log?.join('\n')} {JSON.stringify(r.input||r.data,null,2)}</pre>{r.type==='Generate report'&&<a download="report.json" href={'data:application/json,'+encodeURIComponent(JSON.stringify(r.data))}>Download JSON</a>}</details>):<p>No activity yet. Submit a form or start a test run.</p>}
 </dialog></div>}
 {error&&<button className="error" onClick={()=>E('')}>{error}<X/></button>}
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
