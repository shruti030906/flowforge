import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
const api=async(path='',body)=>fetch('http://127.0.0.1:3098/api'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}).then(r=>r.ok?r.json():r.status)
test('Relay integration',{timeout:15000},async t=>{
 const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'3098',DB_FILE:':memory:',MONGO_URL:'',REDIS_HOST:'',HOST_BIND:'127.0.0.1'}})
 t.after(()=>server.kill())
 await once(server.stdout,'data')
 const [f]=(await api()).flows
 await t.test('filter stops incomplete form',async()=>{
 await api('/form/'+f.id,{})
 assert.equal((await api()).runs[0].status,'Filtered')
 })
 await t.test('notification retries without duplicate record',async()=>{
 await api('/test/'+f.id,{name:'Dev',email:'a@example.com',simulate:true})
 await wait(1300)
 const d=await api()
 assert.equal(d.runs[0].status,'Completed')
 assert.equal(d.outputs.length,2)
 assert.match(d.outputs[0].value,/Dev/)
 assert.match(d.runs[0].log.join(),/failed/)
 })
 await t.test('webhook and report',async()=>{
 assert.equal(await api('/hooks/'+f.id,{}),409)
 await api('/flows',{...f,trigger:'Webhook',steps:[{type:'Generate report',value:'Report'}]})
 await api('/hooks/'+f.id,{})
 assert.equal((await api()).outputs[0].data.length,1)
 })
 await t.test('paused workflows reject submissions',async()=>{
 await api('/flows',{...f,active:false})
 assert.equal(await api('/form/'+f.id,{}),409)
 })
})
