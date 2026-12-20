import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const file=path=>readFileSync(new URL('../'+path,import.meta.url))
const html=file('index.html').toString('utf8')
const meta=Object.fromEntries([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)">/g)].map(([,key,value])=>[key,value]))
function pngSize(bytes){
 assert.deepEqual(bytes.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]))
 assert.equal(bytes.toString('ascii',12,16),'IHDR')
 return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
}

test('HTML advertises the 1200×630 game artwork for OGP and large social cards',()=>{
 const title=html.match(/<title>([^<]+)<\/title>/)[1]
 const canonical=html.match(/<link rel="canonical" href="([^"]+)">/)[1]
 const imageUrl=new URL('ogp.png',canonical).href
 assert.equal(title,'スベってコロんで')
 assert.equal(new URL(canonical).protocol,'https:')
 assert.equal(meta['og:url'],canonical)
 assert.equal(meta['og:title'],title)
 assert.equal(meta['twitter:title'],title)
 assert.equal(meta['og:locale'],'ja_JP')
 assert.equal(meta['og:type'],'website')
 assert.equal(meta['og:image'],imageUrl)
 assert.equal(meta['twitter:image'],imageUrl)
 assert.equal(meta['twitter:card'],'summary_large_image')
 assert.match(meta['og:image:alt'],/マフラー.*コーン/)
 assert.equal(meta['twitter:image:alt'],meta['og:image:alt'])
 assert.equal(meta['og:image:type'],'image/png')
 assert.deepEqual(pngSize(file('public/ogp.png')),[1200,630])
 assert.deepEqual([+meta['og:image:width'],+meta['og:image:height']],[1200,630])
})

test('relative site icons include every declared size and the iOS home screen size',()=>{
 assert.match(html,/<link rel="icon" href="\.\/favicon\.ico" type="image\/x-icon" sizes="16x16 32x32 48x48 64x64">/)
 assert.match(html,/<link rel="icon" href="\.\/favicon\.svg" type="image\/svg\+xml">/)
 assert.match(file('public/favicon.svg').toString('utf8'),/^<svg [^>]*viewBox="0 0 128 128"/)
 assert.match(html,/<link rel="apple-touch-icon" href="\.\/favicon\.png" sizes="180x180">/)
 assert.deepEqual(pngSize(file('public/favicon.png')),[180,180])
 const ico=file('public/favicon.ico')
 assert.equal(ico.readUInt32LE(0),0x00010000)
 assert.equal(ico.readUInt16LE(4),4)
 for(const [i,size] of [16,32,48,64].entries()){
  const entry=6+i*16
  assert.deepEqual([ico[entry],ico[entry+1]],[size,size])
  const offset=ico.readUInt32LE(entry+12),length=ico.readUInt32LE(entry+8)
  assert.ok(offset>=6+16*4&&offset+length<=ico.length)
  assert.deepEqual(pngSize(ico.subarray(offset,offset+length)),[size,size])
 }
})
