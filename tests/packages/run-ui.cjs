const {spawn}=require('node:child_process');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4180'],{env:{...process.env,VITE_SUPABASE_URL:'https://stub.supabase.test',VITE_SUPABASE_ANON_KEY:'stub'},stdio:['ignore','pipe','inherit']});
let started=false;server.stdout.on('data',d=>{if(!started&&d.toString().includes('Local:')){started=true;const test=spawn(process.execPath,['tests/packages/ui.cjs'],{stdio:'inherit'});test.on('exit',code=>{server.kill();process.exitCode=code})}});server.on('exit',code=>{if(!started)process.exitCode=code||1});
