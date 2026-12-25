import express from 'express'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID as id} from 'node:crypto'
import {MongoClient} from 'mongodb'
import {Queue,Worker} from 'bullmq'

let put,all,get,queue
if(process.env.MONGO_URL){
 const db=(await new MongoClient(process.env.MONGO_URL).connect()).db('relay')
 put=(t,v)=>db.collection(t).replaceOne({_id:v.id},{...v,_id:v.id},{upsert:true})
 get=(t,k)=>db.collection(t).findOne({_id:k})
 all=t=>db.collection(t).find().sort({at:-1}).limit(200).toArray()
}else{
 const db=new DatabaseSync(process.env.DB_FILE||'relay.db')
 db.exec('CREATE TABLE IF NOT EXISTS items(t TEXT,k TEXT,v TEXT, PRIMARY KEY(t,k))')
 put=(t,v)=>db.prepare('INSERT OR REPLACE INTO items VALUES(?,?,?)').run(t,v.id,JSON.stringify(v))
 get=(t,k)=>JSON.parse(db.prepare('SELECT v FROM items WHERE t=? AND k=?').get(t,k)?.v||'null')
 all=t=>db.prepare("SELECT v FROM items WHERE t=? ORDER BY json_extract(v,'$.at') DESC LIMIT 200").all(t).map(x=>JSON.parse(x.v))
}
const flows=()=>all('flows')
if(!(await flows()).length)await put('flows',{id:id(),at:Date.now(),name:'Lead onboarding',active:true,trigger:'Form submission',minutes:60,retries:2,steps:[
 {type:'Filter',value:'email'},
 {type:'Save record',value:'Sales leads'},
 {type:'Send notification',value:'New lead: {{name}} · {{email}}'}
]})
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function execute(key){
 const r=await get('runs',key)
 if(!r||['Completed','Failed','Filtered'].includes(r.status))return
 const save=()=>put('runs',r)
 for(;r.index<r.flow.steps.length;r.index++){
  const step=r.flow.steps[r.index]
  const value=step.value.replace(/{{(\w+)}}/g,(_,k)=>Object.hasOwn(r.input,k)?String(r.input[k]):'')
  for(let attempt=0;;attempt++){
   try{
    if(step.type==='Filter'&&!String(r.input[step.value]??'').trim()){
     r.status='Filtered';r.log.push('Missing '+step.value);return save()
    }
    if(step.type==='Send notification'&&r.simulate&&attempt===0)throw Error('Simulated delivery failure')
    if(step.type!=='Filter'){
     const records=step.type==='Generate report'?(await all('outputs')).filter(x=>x.type==='Save record'&&x.flowId===r.flow.id):[]
     await put('outputs',{id:key+'-'+r.index,flowId:r.flow.id,at:Date.now(),type:step.type,value,data:step.type==='Generate report'?records.map(x=>x.data):r.input})
    }
    r.log.push(step.type+' succeeded');break
   }catch(e){
    r.log.push(step.type+' attempt '+(attempt+1)+' failed: '+e.message)
    if(attempt>=r.flow.retries){r.status='Failed';return save()}
    r.status='Retrying';await save();await sleep(1000*2**attempt)
   }
  }
  r.status='Running';await save()
 }
 r.status='Completed';await save()
}
if(process.env.REDIS_HOST){
 const connection={host:process.env.REDIS_HOST,port:6379}
 queue=new Queue('relay',{connection})
 new Worker('relay',job=>execute(job.data.key),{connection,concurrency:5}).on('error',console.error)
}
async function dispatch(key){
 if(queue)await queue.add('run',{key},{jobId:key,removeOnComplete:true,attempts:3,backoff:2000})
 else execute(key).catch(console.error)
}
for(const r of await all('runs'))if(['Queued','Running','Retrying'].includes(r.status))await dispatch(r.id)
async function start(flow,input,source,simulate=false){
 const r={id:id(),at:Date.now(),status:'Queued',flow,input,source,simulate,index:0,log:[]}
 await put('runs',r);await dispatch(r.id);return r.id
}
let ticking=false
setInterval(async()=>{
 if(ticking)return
 ticking=true
 try{
 for(const f of await flows())if(f.active&&f.trigger==='Schedule'&&Date.now()>=f.next){
  await start(f,{},'Schedule')
  await put('flows',{...f,next:Date.now()+60000*f.minutes})
 }
 }catch(e){console.error(e)}finally{ticking=false}
},2000)
const app=express()
app.use(express.json({limit:'32kb'}),express.static('dist'))
app.get('/api',async(req,res)=>res.json({flows:await flows(),runs:await all('runs'),outputs:await all('outputs')}))
app.post('/api/flows',async({body:f},res)=>{
 if(!f?.name?.trim()||!['Form submission','Webhook','Schedule'].includes(f.trigger)||!Number.isInteger(f.minutes)||f.minutes<1||!Number.isInteger(f.retries)||f.retries<0||f.retries>4||!Array.isArray(f.steps)||f.steps.length>30||!f.steps.every(s=>['Filter','Save record','Send notification','Generate report'].includes(s.type)&&typeof s.value==='string'&&s.value.trim()))return res.status(400).send('Check the workflow name and step settings.')
 const old=f.id&&await get('flows',f.id)
 const flow={id:old?.id||id(),at:old?.at||Date.now(),name:f.name,active:!!f.active,trigger:f.trigger,minutes:f.minutes,retries:f.retries,steps:f.steps,next:old?.active&&old.minutes===f.minutes&&old.trigger===f.trigger?old.next:Date.now()+60000*f.minutes}
 await put('flows',flow);res.json(flow)
})
app.post('/api/:mode/:key',async({params:{mode,key},body},res)=>{
 const f=await get('flows',key)
 if(!f||!f.steps.length||!(mode==='test'||(f.active&&({hooks:'Webhook',form:'Form submission'})[mode]===f.trigger)))return res.status(409).send('Add an action or check the active trigger.')
 if(!body||Array.isArray(body))return res.status(400).send('Expected a JSON object')
 res.status(202).json({id:await start(f,body,mode,mode==='test'&&body.simulate===true)})
})
app.listen(process.env.PORT||3000,process.env.HOST_BIND||'127.0.0.1',()=>console.log('Relay ready'))
