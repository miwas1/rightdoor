// Package the Node routes and browser files into one self-contained Worker.
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const source=readFileSync('server.js','utf8')
const assets={}
for(const dir of ['public','kit']){
 for(const file of readdirSync(dir,{recursive:true})){
 if(!/\.(js|mjs|css|json|svg|html|txt)$/.test(file))continue
 const path=dir+'/'+file
 assets[path]=file.endsWith('.bundle.js')?[gzipSync(readFileSync(path)).toString('base64')]:readFileSync(path,'utf8')
 }
}
const model=source.slice(source.indexOf('const peers'),source.indexOf('createServer(async'))
const handler=source.slice(source.indexOf('  const send ='),source.indexOf('}).listen(port'))
.replace('res.writeHead(status, {','const headers={')
.replace('});\n    res.end(typeof body === "object" ? JSON.stringify(body) : body);','}; return new Response(req.method==="HEAD"?null:typeof body==="object"?JSON.stringify(body):body,{headers,status});')
.replace('req.headers.authorization','req.headers.has("authorization")')
.replace('for await (const part of req) {\n        buf += part;', 'for await (const part of req.body.pipeThrough(new TextDecoderStream())) { buf += part;')
.replace('res.writeHead(308, { Location: path + "/" });\n      return res.end();','return Response.redirect(origin+path+"/",308);')
.replace('    send(\n      data,','    return send(\n      data,')
.replace('    send({ error:', '    return send({ error:')
if(/res\.|for await \(const part of req\)/.test(handler))throw Error('Review changed server routes')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/worker.mjs',`
const brands=${JSON.stringify((await import('./public/data.js')).brands)}
const assets=${JSON.stringify(assets)}
async function readFile(path){
 if(!Object.hasOwn(assets,path))throw Error()
 if(Array.isArray(assets[path]))return new Response(new Response(Uint8Array.from(atob(assets[path][0]),c=>c.charCodeAt(0))).body.pipeThrough(new DecompressionStream('gzip'))).text()
 return assets[path]
}
export default {async fetch(req){
const origin=new URL(req.url).origin
${model}
${handler}
}}`)
