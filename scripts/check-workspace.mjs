import {readFileSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read = file => readFileSync(file,'utf8')
const run = (...args) => execFileSync(process.execPath,args,{stdio:'inherit'})
const {build} = JSON.parse(read('build.json'))
assert(Number.isSafeInteger(build))
for (const name of ['app-style.css','v2-app.js','supabase.js']){
  assert(read('index.html').includes(name+'?v='+build+'"'),name+' version mismatch')
}
assert(read('v2-app.js').includes('介面版本：Build '+build+'</p>'),'Settings build mismatch')
run('--check','v2-app.js')
run('--check','supabase.js')
run('scripts/build.mjs','--check')
run('--test',...readdirSync('tests').filter(n=>n.endsWith('.test.mjs')).sort().map(n=>'tests/'+n))
console.log('AT Case Library Build '+build+' verified')
