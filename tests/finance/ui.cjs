// Pendências do Financeiro com Supabase simulado (nenhum dado real).
const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs');
const out=process.env.SCREENSHOTS||require('node:os').tmpdir()+'/finance-screenshots';
(async()=>{
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const sp=new Date(Date.now()-3*36e5).toISOString().slice(0,10);
const thisMonth=sp.slice(0,7),first=thisMonth+'-01';
const prev=new Date(Date.parse(first+'T12:00:00Z')-864e5).toISOString().slice(0,10).slice(0,7);
const owner=id(1),staffUser=id(2);
const shop={id:id(10),name:'Estabelecimento QA isolado',owner_user_id:owner,segment:'pet',subscription_status:'active',pet_business_type:'grooming',onboarding_completed:true};
const row=(n,kind,date,total,received,item,pet,customer)=>({id:id(n),shop_id:shop.id,customer_id:id(20+n),pet_id:id(30+n),kind,origin_date:date,total,received,balance:Math.max(total-received,0),status:kind==='booking'?'completed':'active',item,pet_name:pet,customer_name:customer,customer_phone:'11999999999'});
let rows,income,paid;
const reset=()=>{rows=[row(100,'booking',first,70,0,'Banho','Pet A','Tutor A'),row(101,'package',first,200,80,'Banho mensal','Pet B','Tutor B'),row(102,'booking',prev+'-15',45,0,'Tosa','Pet C','Tutor C')];income=500;paid=[]};
const session=u=>({access_token:'isolated',refresh_token:'isolated',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:u,role:'authenticated',aud:'authenticated',email:'qa@example.test',app_metadata:{provider:'email'},user_metadata:{}}});
const errors=[];
async function open(width,user=owner){
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:2});page.on('pageerror',e=>errors.push(e.message));
 const finance=[];
 await page.addInitScript(s=>localStorage.setItem('sb-stub-auth-token',JSON.stringify(s)),session(user));
 await page.route('https://stub.supabase.test/**',async route=>{const req=route.request();const u=new URL(req.url());const name=u.pathname.split('/').pop();const single=req.headers().accept?.includes('vnd.pgrst.object');let data=[];
  if(name==='shops')data=user===owner?[shop]:[];
  if(name==='barbers'&&user!==owner)data=[{id:id(40),shop_id:shop.id,name:'Funcionária QA',user_id:staffUser,can_manage_operations:false,shops:shop}];
  if(name==='my_responsible_contact')data={required:false};
  if(['management_finance','management_purchases','management_receipts'].includes(name))finance.push(name);
  if(name==='management_finance')data={income,expenses:0,unknownDate:0,receivable:rows.reduce((s,r)=>s+r.balance,0),sources:[{label:'Pacotes',amount:300},{label:'Serviços avulsos',amount:income-300}],methods:[{label:'pix',amount:income}],series:[]};
  if(name==='management_purchases'){const g=u.searchParams.get('origin_date');const all=u.searchParams.getAll('origin_date');const gte=(all.find(x=>x.startsWith('gte.'))||'gte.0000').slice(4),lte=(all.find(x=>x.startsWith('lte.'))||'lte.9999').slice(4);data=rows.filter(r=>r.balance>0&&(!all.length||(r.origin_date>=gte&&r.origin_date<=lte)));void g}
  if(name==='receive_booking_payment_dated'||name==='receive_package_payment_dated'){const body=req.postDataJSON();paid.push(body);const target=rows.find(r=>r.id===(body.p_booking_id||body.p_package_id));target.received+=body.p_amount;target.balance=Math.max(target.total-target.received,0);income+=body.p_amount;data=null}
  if(single&&Array.isArray(data))data=data[0]??null;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://127.0.0.1:4179/painel/dashboard?aba=cashflow&onefind_test=1');
 return {page,finance};
}
for(const [width,label] of [[390,'celular'],[1280,'computador']]){
 reset();
 const {page}=await open(width);
 const section=page.locator('section').filter({has:page.getByRole('heading',{name:'Pendências do período'})});
 await expect(section).toBeVisible({timeout:20000});
 // Mês atual com pendências: cada uma separada, total do período e aviso dos outros meses.
 const list=section.getByTestId('pending-list');
 await expect(list.locator('li')).toHaveCount(2);
 await expect(list.locator('li').first()).toContainText('Tutor A');
 await expect(list.locator('li').first()).toContainText('Pet A · Banho');
 await expect(list.locator('li').first()).toContainText('R$ 70,00');
 await expect(list.locator('li').nth(1)).toContainText('Pacote Banho mensal');
 await expect(list.locator('li').nth(1)).toContainText('pago R$ 80,00 de R$ 200,00');
 await expect(section.getByRole('heading',{name:'Pendências do período'}).locator('..')).toContainText('R$ 190,00');
 await expect(page.getByText('A receber').locator('..')).toContainText('R$ 190,00');
 await expect(page.getByText('Recebido',{exact:true}).locator('..')).toContainText('R$ 500,00');
 await expect(section).toContainText('Outros períodos: R$ 45,00 em aberto');
 // Divisão por origem e forma de pagamento continua.
 await expect(page.getByText('Serviços avulsos').first()).toBeVisible();
 await section.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/1-mes-com-pendencias-${label}.png`});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('horizontal overflow '+width);
 // Pendência que vira paga: sai da lista e entra no recebido.
 await list.locator('li').first().getByRole('button',{name:'Registrar pagamento'}).click();
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:/^Registrar/}).last().click();
 await expect(dialog).toHaveCount(0);
 expect(paid).toHaveLength(1);expect(paid[0].p_amount).toBe(70);
 await expect(list.locator('li')).toHaveCount(1);
 await expect(list).not.toContainText('Tutor A');
 await expect(page.getByText('A receber').locator('..')).toContainText('R$ 120,00');
 await expect(page.getByText('Recebido',{exact:true}).locator('..')).toContainText('R$ 570,00');
 await page.screenshot({path:`${out}/2-depois-do-pagamento-${label}.png`});
 // Mês anterior: só a pendência daquele mês.
 await page.getByRole('button',{name:'Mês anterior',exact:true}).click();
 await expect(list.locator('li')).toHaveCount(1);
 await expect(list).toContainText('Tutor C');
 await expect(list).toContainText('Pet C · Tosa');
 await expect(page.getByText('A receber').locator('..')).toContainText('R$ 45,00');
 await section.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/3-mes-anterior-${label}.png`});
 // Mês sem pendências.
 await page.getByRole('button',{name:'Personalizado',exact:true}).click();
 await page.getByLabel('De',{exact:true}).fill('2025-01-01');await page.getByLabel('Até',{exact:true}).fill('2025-01-31');
 await expect(section).toContainText('Nenhuma pendência neste período.');
 await expect(page.getByText('A receber').locator('..')).toContainText('R$ 0,00');
 await section.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/4-mes-sem-pendencias-${label}.png`});
 console.log('PASS pendências do mês, pagamento sai da lista e entra no recebido, mês anterior, mês sem pendências, '+width+'px');
 await page.close();
}
// Funcionário sem acesso ao financeiro: nem a tela nem as consultas do financeiro.
reset();
const {page:staff,finance}=await open(390,staffUser);
await staff.goto('http://127.0.0.1:4179/painel/dashboard?aba=cashflow&onefind_test=1');
await expect(staff.locator('h1',{hasText:'Funcionária QA'})).toHaveCount(1,{timeout:20000});
await staff.screenshot({path:`${out}/5-funcionario.png`});
await expect(staff.getByRole('heading',{name:'Pendências do período'})).toHaveCount(0);
await expect(staff.getByRole('heading',{name:'Financeiro'})).toHaveCount(0);
expect(finance).toEqual([]);
console.log('PASS funcionário sem financeiro não vê pendências nem consulta o financeiro');
await staff.close();
expect(errors).toEqual([]);
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
