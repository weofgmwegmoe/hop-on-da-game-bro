import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {pack} from '../public/tag-db.js'
const [, ,source,out]=process.argv
if(!source||!out?.endsWith('.gz'))throw Error('Use node tools/pack-tags.mjs input.json output.gz')
const packed=pack(JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,'')))
const raw=Buffer.from(JSON.stringify(packed))
if(raw.length>32*1024*1024)throw Error('Split or reduce the dataset to 32 MiB')
writeFileSync(out,gzipSync(raw),{flag:'wx'})
console.log(packed[4].length+' terms, '+packed[5].length+' rows. Load through Genres.')
