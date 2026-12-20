// 公開用ファイル（dist/）を、公開時と同じ /subette-koronde/ のパスで配信し、Chrome で通しプレイを確認する。
// 環境変数 E2E_URL を指定すると、公開済みの URL に対して同じ確認をする。
// スクリーンショットは引数のフォルダに保存する（省略時は保存しない）。
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdirSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {extname,join} from 'node:path'
import {chromium} from 'playwright-core'

const base='/subette-koronde/',dist=new URL('../dist/',import.meta.url),shots=process.argv[2]
if(shots)mkdirSync(shots,{recursive:true})
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'}
const server=createServer(async(req,res)=>{
 try{
  let {pathname}=new URL(req.url,'http://localhost')
  if(!/^\/[\w./-]*$/.test(pathname))throw new Error('bad path')
  if(pathname===base)pathname+='index.html'
  const body=await readFile(new URL(pathname.slice(1),dist))
  res.writeHead(200,{'content-type':types[extname(pathname)]||'application/octet-stream'});res.end(body)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url=process.env.E2E_URL||`http://127.0.0.1:${server.address().port}${base}`
const sizes=[['phone',390,844],['small',360,640],['pc',1280,800],['landscape',844,390]]

async function check(browser,[name,width,height]){
 const page=await browser.newPage({viewport:{width,height}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 const shot=label=>shots&&page.screenshot({path:join(shots,`${name}-${label}.png`)})
 const fits=async(...ids)=>{for(const id of ids){
  const b=await page.locator('#'+id).boundingBox()
  assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,`${name}: #${id} が画面外 ${JSON.stringify(b)}`)
 }}
 const result=()=>page.locator('#result').waitFor({state:'visible',timeout:90000})
 const text=id=>page.locator('#'+id).textContent()

 await page.goto(url)
 await fits('start','guide');await shot('title')
 await page.click('#guide');await fits('back');await page.click('#back')

 // 無操作: 最初の交差点の横断車で終了する。
 await page.click('#start')
 await page.locator('#controls').waitFor({state:'visible',timeout:30000})
 await fits('left','right','spin','pause','score')
 await page.click('#sound');assert.equal(await text('sound'),'音 ON')
 await page.click('#pause')
 const held=await text('distance');await page.waitForTimeout(300)
 assert.equal(await text('distance'),held,'一時停止中に進んだ')
 await page.click('#back');await shot('play')
 await result();await fits('retry','home');await shot('result')
 assert.equal(await text('reason'),'横切る車に衝突！');assert.equal(await text('rDist'),'75 m')
 const score=await text('rScore');assert.equal(score,'1,490')

 // 再挑戦: 左を押し続けると路肩の駐車車両に当たる（操作が効いている確認）。
 await page.click('#retry')
 await page.locator('#controls').waitFor({state:'visible',timeout:30000})
 assert.equal(await text('power'),'0 / 8')
 await page.locator('#left').hover();await page.mouse.down()
 await result();await page.mouse.up()
 assert.ok(parseInt(await text('rDist'))<60,'左操作が効いていない: '+await text('rDist'))

 await page.click('#home');await fits('start')
 await page.reload();assert.match(await text('titleBest'),new RegExp(score),'自己ベストが保存されていない')
 for(const file of ['favicon.svg','favicon.ico','favicon.png','ogp.png'])assert.equal((await page.request.get(url+file)).status(),200,file)
 assert.deepEqual(errors,[],name)
 await page.close();console.log(`OK ${name} ${width}x${height}`)
}

const browser=await chromium.launch({channel:'chrome'})
try{
 for(const size of sizes)await check(browser,size)
}finally{await browser.close();server.close()}
