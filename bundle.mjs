import './build-worker.js'
import {build} from 'esbuild'
await build({entryPoints:['workers/edge.js'],bundle:true,format:'esm',outfile:'dist/edge.js',minify:true})
