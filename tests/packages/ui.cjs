// Excluir pacote lançado por engano, com Supabase simulado (nenhum dado real).
const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs');
const out=process.env.SCREENSHOTS||require('node:os').tmpdir()+'/packages-screenshots';
(async()=>{
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const owner=id(1);
const shop={id:id(10),name:'Estabelecimento QA isolado',owner_user_id:owner,segment:'pet',subscription_status:'active',pet_business_type:'grooming',onboarding_completed:true};
const tpl={id:id(40),shop_id:shop.id,name:'Banho quinzenal',sessions:2,price:150,is_active:true};
const customer={id:id(20),shop_id:shop.id,name:'Tutor de demonstração',phone:'11999999999'};
const pet={id:id(30),shop_id:shop.id,customer_id:customer.id,name:'Pet de demonstração',size:'medio',photo_url:null};
const base={shop_id:shop.id,package_id:tpl.id,customer_id:customer.id,pet_id:pet.id,total_sessions:2,status:'active',expires_at:null,service_packages:tpl,pets:pet,shop_customers:customer};
const session={access_token:'isolated',refresh_token:'isolated',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:owner,role:'authenticated',aud:'authenticated',email:'qa@example.test',app_metadata:{provider:'email'},user_metadata:{}}};
const errors=[];
for(const [width,label] of [[390,'celular'],[1280,'computador']]){
 let packages=[{...base,id:id(70),used_sessions:1,created_at:'2026-12-19T12:47:00Z'},{...base,id:id(71),used_sessions:0,created_at:'2026-12-19T15:38:00Z'}];
 const rpc=[];
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:2});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(s=>localStorage.setItem('sb-stub-auth-token',JSON.stringify(s)),session);
 await page.route('https://stub.supabase.test/**',async route=>{const req=route.request();const u=new URL(req.url());const name=u.pathname.split('/').pop();const single=req.headers().accept?.includes('vnd.pgrst.object');let data=[];
  if(name==='shops')data=[shop];
  if(name==='my_responsible_contact')data={required:false};
  if(name==='service_packages')data=[tpl];
  if(name==='customer_packages')data=packages;
  if(name==='shop_customers')data=[customer];
  if(name==='pets')data=[pet];
  if(name==='package_balances')data=packages.map(p=>({package_id:p.id,total:150,received:p.id===id(71)?150:0,balance:p.id===id(71)?0:150}));
  if(name==='delete_mistaken_package'){const body=req.postDataJSON();rpc.push(body);const gone=packages.find(p=>p.id===body.p_package_id);packages=packages.filter(p=>p!==gone).map(p=>p.id===body.p_move_to?{...p,used_sessions:p.used_sessions+gone.used_sessions}:p);data=null}
  if(single&&Array.isArray(data))data=data[0]??null;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://127.0.0.1:4180/painel/dashboard?aba=packages&onefind_test=1');
 const buttons=page.getByTestId('delete-package');
 await expect(buttons).toHaveCount(1,{timeout:20000}); // só o pacote sem pagamento
 await buttons.first().scrollIntoViewIfNeeded();
 await page.screenshot({path:`${out}/1-botao-excluir-${label}.png`});
 await buttons.first().click();
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await expect(dialog.getByRole('combobox')).toHaveValue(id(71)); // o pacote pago já vem escolhido
 await page.screenshot({path:`${out}/2-confirmar-${label}.png`});
 await dialog.getByRole('button',{name:'Excluir pacote'}).click();
 await expect(dialog).toHaveCount(0);
 expect(rpc).toEqual([{p_package_id:id(70),p_move_to:id(71)}]);
 await expect(page.getByText('Pacote excluído. Os banhos foram para o outro pacote.')).toBeVisible();
 await expect(page.getByTestId('delete-package')).toHaveCount(0);
 await page.screenshot({path:`${out}/3-depois-${label}.png`});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('horizontal overflow '+width);
 console.log('PASS excluir pacote sem pagamento passando o banho para o pacote pago, '+width+'px');
 await page.close();
}
expect(errors).toEqual([]);
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
