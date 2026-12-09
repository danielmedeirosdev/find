// Remarcar na agenda do dia, com o Supabase simulado (nenhum dado real).
const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs');
const out=process.env.SCREENSHOTS||require('node:os').tmpdir()+'/reschedule-screenshots';
(async()=>{
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const ymd=d=>new Date(d.getTime()-3*36e5).toISOString().slice(0,10);
const today=ymd(new Date()),tomorrow=ymd(new Date(Date.now()+864e5)),closed=ymd(new Date(Date.now()+2*864e5));
const session={access_token:'isolated',refresh_token:'isolated',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:id(1),role:'authenticated',aud:'authenticated',email:'qa@example.test',app_metadata:{provider:'email'},user_metadata:{}}};
const shop={id:id(10),name:'Estabelecimento QA isolado',owner_user_id:id(1),segment:'pet',subscription_status:'active',pet_business_type:'grooming',onboarding_completed:true};
const ana={id:id(40),name:'Profissional QA'};
const service={id:id(50),shop_id:shop.id,name:'Banho (teste)',price:70,duration_minutes:60,is_active:true};
const pet={id:id(30),name:'Pet de demonstração',size:'medio',photo_url:null,breed:null};
const booking={id:id(100),shop_id:shop.id,barber_id:ana.id,date:today,time:'15:00:00',status:'confirmed',duration_minutes:60,notes:'Observação do atendimento',services_amount:70,quoted_amount:70,customer_package_id:id(70),client_name:'Tutor de demonstração',client_phone:'11999999999',shop_customer_id:id(20),pet_id:pet.id,barbers:{name:ana.name},shop_customers:{name:'Tutor de demonstração',phone:'11999999999'},pets:pet,booking_pets:[{pet_id:pet.id,pets:pet}],booking_services:[{service_id:service.id,services:{name:service.name,price:70,duration_minutes:60}}],archived_at:null,historical_entry:false,discount_amount:0,extras_amount:0,pet_transport_fee:0};
const schedule=[0,1,2,3,4,5,6].map(d=>({id:id(200+d),barber_id:ana.id,day_of_week:d,start_time:'09:00:00',end_time:'18:00:00',is_active:true}));
const errors=[];let rpc=[];let failRpc=null;
for(const [width,label] of [[390,'celular'],[1280,'computador']]){
 booking.date=today;booking.time='15:00:00';
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:2});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(s=>localStorage.setItem('sb-stub-auth-token',JSON.stringify(s)),session);
 await page.route('https://stub.supabase.test/**',async route=>{const req=route.request();const u=new URL(req.url());const name=u.pathname.split('/').pop();const single=req.headers().accept?.includes('vnd.pgrst.object');let data=[];
  if(name==='shops')data=single?shop:[shop];
  if(name==='current_booking_time')data=new Date().toISOString();
  if(name==='bookings')data=u.searchParams.get('date')==='eq.'+booking.date?[booking]:[];
  if(name==='services')data=[service];
  if(name==='barbers')data=[ana];
  if(name==='barber_schedule')data=schedule;
  if(name==='public_booking_slots')data=[{shop_id:shop.id,barber_id:ana.id,date:tomorrow,time:'10:00:00',duration_minutes:60}];
  if(name==='shop_closures')data=[{id:id(300),shop_id:shop.id,starts_on:closed,ends_on:closed,label:'Feriado'}];
  if(name==='my_responsible_contact')data={required:false};
  if(name==='edit_booking_reservation'){const body=req.postDataJSON();rpc.push(body);if(failRpc){await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:failRpc,code:'P0001'})});return}booking.date=body.p_date;booking.time=body.p_time+':00';data=null}
  if(single&&Array.isArray(data))data=data[0]??null;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://127.0.0.1:4178/painel/dashboard?aba=agenda&onefind_test=1');
 const card=page.getByTestId('reschedule-button');
 await expect(card).toBeVisible({timeout:20000});
 // Linha "‹ data ›" numa linha só e card alinhado à esquerda.
 const nav=await page.locator('.agenda-day-navigation > *').evaluateAll(k=>k.map(e=>Math.round(e.getBoundingClientRect().bottom)));
 expect(new Set(nav).size).toBe(1);
 expect(await page.locator('article').first().evaluate(a=>[...a.querySelectorAll('p')].every(p=>getComputedStyle(p).textAlign!=='right'))).toBe(true);
 await page.screenshot({path:`${out}/0-topo-${label}.png`});
 await card.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/1-agenda-${label}.png`});
 await card.click();
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await expect(dialog.getByText('Horário atual')).toBeVisible();
 // Amanhã: 10:00 está ocupado por outro cliente e não aparece; 09:00 está livre.
 await dialog.getByRole('button',{name:/amanhã/i}).click();
 await expect(dialog.getByRole('button',{name:'10:00',exact:true})).toHaveCount(0);
 await dialog.getByRole('button',{name:'09:00',exact:true}).click();
 await page.screenshot({path:`${out}/2-escolher-${label}.png`});
 // Dia fechado nem aparece como opção; só datas com horário livre, e dá para ver mais.
 await expect(dialog.locator(`[data-date="${closed}"]`)).toHaveCount(0);
 await expect(dialog.locator(`[data-date="${tomorrow}"]`)).toHaveCount(1);
 await expect(dialog.getByTestId('other-date')).toHaveCount(0);
 const before=await dialog.locator('[data-date]').count();
 await dialog.getByRole('button',{name:'Ver mais datas'}).click();
 expect(await dialog.locator('[data-date]').count()).toBeGreaterThan(before);
 await expect(dialog.locator(`[data-date="${closed}"]`)).toHaveCount(0);
 // Se outra pessoa ocupar o horário no meio tempo, o servidor recusa e nada muda.
 await dialog.getByRole('button',{name:/amanhã/i}).click();
 await dialog.getByRole('button',{name:'09:00',exact:true}).click();
 failRpc='Horário conflita com outro agendamento deste profissional.';
 await dialog.getByRole('button',{name:'Confirmar remarcação'}).click();
 await expect(dialog.getByText(/conflita/)).toBeVisible();
 await expect(dialog).toBeVisible();
 failRpc=null;rpc=[];
 await dialog.getByRole('button',{name:'Confirmar remarcação'}).click();
 const notice=page.getByRole('status').filter({hasText:'remarcado'});
 await expect(notice).toBeVisible();
 // Sumiu de hoje (sem falta) e aparece no novo dia.
 await expect(page.getByTestId('reschedule-button')).toHaveCount(0);
 await expect(dialog).toHaveCount(0);
 expect(rpc).toEqual([{p_booking_id:booking.id,p_service_ids:[service.id],p_date:tomorrow,p_time:'09:00',p_notes:booking.notes,p_barber_id:ana.id,p_reserved_minutes:60}]);
 await notice.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/4-remarcado-${label}.png`});
 await page.getByRole('button',{name:'Dia seguinte'}).click();
 await expect(page.getByTestId('reschedule-button')).toBeVisible();
 await expect(page.getByText('09:00').first()).toBeVisible();
 await page.getByTestId('reschedule-button').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/5-novo-dia-${label}.png`});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('horizontal overflow '+width);
 console.log('PASS remarcar hoje→amanhã, horário ocupado oculto, dia fechado nem aparece, conflito do servidor exibido, '+width+'px');
 await page.close();
}
expect(errors).toEqual([]);
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
