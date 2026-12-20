// 公開用ファイルを dist/subette-koronde/ に生成する。dist/ は毎回空にするので直接編集しない。
// 公開URL https://game.chozo.net/subette-koronde/ が dist/subette-koronde/index.html に対応する。
import {cpSync,mkdirSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const root=new URL('../',import.meta.url),at=p=>fileURLToPath(new URL(p,root))
const out='dist/subette-koronde/',filter=src=>!src.endsWith('.DS_Store')
rmSync(at('dist'),{recursive:true,force:true})
mkdirSync(at(out),{recursive:true})
cpSync(at('index.html'),at(out+'index.html'))
cpSync(at('src'),at(out+'src'),{recursive:true,filter})
// favicon と OGP画像は public/ が原本。公開フォルダの直下に置く。
cpSync(at('public'),at(out),{recursive:true,filter})
console.log(out+' を作りました')
