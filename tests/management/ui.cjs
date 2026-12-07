const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs');
(async()=>{
fs.mkdirSync('docs/management-screenshots',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const session={access_token:'isolated',refresh_token:'isolated',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'00000000-0000-0000-0000-000000000001',role:'authenticated',aud:'authenticated',email:'qa@example.test',app_metadata:{provider:'email'},user_metadata:{}}};
const shop={id:'00000000-0000-0000-0000-000000000010',name:'Estabelecimento QA isolado',owner_user_id:session.user.id,segment:'pet',subscription_status:'active',pet_business_type:'grooming',onboarding_completed:true};
const tutor={id:'00000000-0000-0000-0000-000000000020',shop_id:shop.id,name:'Tutor de demonstração',phone:'11999999999',notes:null,created_at:'2026-09-01T12:00:00Z'};
const pet={id:'00000000-0000-0000-0000-000000000030',shop_id:shop.id,customer_id:tutor.id,name:'Pet de demonstração',species:'cao',size:'medio',breed:'Sem raça definida',photo_url:null,notes:null,special_needs:'Prefere atendimento tranquilo',created_at:'2026-09-01T12:00:00Z'};
const pkg={id:'00000000-0000-0000-0000-000000000070',shop_id:shop.id,customer_id:tutor.id,pet_id:pet.id,total_sessions:4,used_sessions:3,status:'active',expires_at:'2027-01-01',created_at:'2026-11-15T12:00:00Z',service_packages:{name:'Banho quinzenal'},pets:pet};
const booking={id:'00000000-0000-0000-0000-000000000100',customer_id:tutor.id,pet_id:pet.id,pet_ids:[pet.id],pet_names:pet.name,service_name:'Banho e hidratação',service_ids:[],date:'2026-12-10',time:'10:00',status:'scheduled',professional_name:'Profissional QA',quoted_amount:70,amount_due:null,notes:'Observação do atendimento'};
const receipt={id:'00000000-0000-0000-0000-000000000200',shop_id:shop.id,customer_id:tutor.id,customer_package_id:pkg.id,type:'entrada',amount:40,description:'Recebimento de pacote',customer_name:tutor.name,pet_name:pet.name,service_name:'Banho quinzenal',paid_on:'2026-12-02',cash_date:'2026-12-02',created_at:'2026-12-02T14:00:00Z',payment_method:'pix',payment_status:'Pagamento parcial'};
const purchase={id:pkg.id,shop_id:shop.id,customer_id:tutor.id,pet_id:pet.id,kind:'package',origin_date:'2026-11-15',total:120,received:40,balance:80,item:'Banho quinzenal',pet_name:pet.name,customer_name:tutor.name,customer_phone:tutor.phone,status:'active'};
const summary={visits90:12,visitDays:10,lastVisit:'2026-11-15',frequency:7,preferredDay:5,upcoming:2,activePackages:1,canFinance:true,unknownSales:0,finance:{total:720,paid:640,balance:80,ticket90:60}};
const finance={income:1234.56,expenses:234.56,receivable:80,unknownDate:0,sources:[{label:'Serviços avulsos',amount:834.56},{label:'Pacotes',amount:400}],methods:[{label:'pix',amount:1000},{label:'dinheiro',amount:234.56}],series:[{day:'2026-12-01',amount:400},{day:'2026-12-02',amount:200},{day:'2026-12-03',amount:634.56}]};
for(const width of [320,360,375,390,393,414,430,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});let scenario='normal';let financeReads=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));let saved=0;
 await page.addInitScript(s=>localStorage.setItem('sb-stub-auth-token',JSON.stringify(s)),session);
 await page.route('https://stub.supabase.test/**',async route=>{const u=new URL(route.request().url());const table=u.pathname.split('/').pop();let data=[];
 if(table==='shops')data=shop;
 if(['management_receipts','management_purchases','management_finance'].includes(table))financeReads++;
 if(scenario==='error'&&table==='tutor_summary'){await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'isolated test failure'})});return}
if(table==='my_responsible_contact')data={required:false};if(table==='shop_customers')data=route.request().headers().accept?.includes('object')?tutor:[tutor];if(table==='pets')data=[pet];if(table==='customer_packages')data=[pkg];if(table==='management_package_cards')data=[{...pkg,package_name:'Banho quinzenal',pet_name:pet.name,is_active:true,total:scenario==='staff'?null:120,received:scenario==='staff'?null:40,balance:scenario==='staff'?null:80}];if(table==='tutor_summary')data=summary;if(table==='management_bookings')data=[booking];if(table==='management_purchases')data=[purchase];if(table==='management_receipts')data=[receipt];if(table==='management_finance')data=finance;if(table==='receive_package_payment_dated'){const body=route.request().postDataJSON();expect(body.p_package_id).toBe(pkg.id);expect(body.p_total).toBe(120);expect(body.p_amount).toBe(20);expect(body.p_request_id).toBeTruthy();saved++;data=null}if(table==='record_operational_presence')data=null;
 if(scenario==='staff'&&table==='tutor_summary')data={...summary,canFinance:false,finance:null};
 if(scenario==='empty'){if(table==='tutor_summary')data={...summary,visits90:0,visitDays:0,lastVisit:null,frequency:null,preferredDay:null,upcoming:0,activePackages:0,finance:{total:0,paid:0,balance:0,ticket90:null}};if(['pets','customer_packages','management_package_cards','management_bookings','management_purchases','management_receipts'].includes(table))data=[];}

 await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://127.0.0.1:4176/painel/dashboard?aba=customers&tutor='+tutor.id+'&onefind_test=1');
 await expect(page.getByRole('heading',{name:'Resumo inteligente'})).toBeVisible({timeout:20000});
 async function check(name){
 const dateLayout=await page.locator('input[type=date]').evaluateAll(inputs=>inputs.filter(i=>i.getClientRects().length).map(i=>{const r=i.getBoundingClientRect(),p=i.parentElement.getBoundingClientRect();return {inside:r.left>=p.left-1&&r.right<=p.right+1,width:r.width,parent:p.width}}));
 expect(dateLayout.every(x=>x.inside)).toBe(true);
 if(width<640){const overlap=await page.locator('input[type=date]').evaluateAll(inputs=>{const rects=inputs.filter(i=>i.getClientRects().length).map(i=>i.getBoundingClientRect());return rects.some((a,i)=>rects.some((b,j)=>j>i&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))});expect(overlap).toBe(false);}
if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('horizontal overflow '+width+' '+name);if(width===390||width===1440)await page.screenshot({path:`docs/management-screenshots/${name}-${width}.png`,fullPage:true})}
 await check('resumo');
 await page.getByRole('tab',{name:'Histórico',exact:true}).click();await expect(page.getByRole('heading',{name:'Histórico de atendimentos'})).toBeVisible();await check('historico');
 await page.getByRole('tab',{name:'Pagamentos',exact:true}).click();await expect(page.getByRole('heading',{name:'Resumo financeiro'})).toBeVisible();await check('pagamentos');
 await page.locator('section').filter({has:page.getByRole('heading',{name:'Pagamentos em aberto',exact:true})}).getByRole('button',{name:'Registrar pagamento',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByLabel('Valor recebido',{exact:true}).fill('20');await check('recebimento');await page.getByRole('button',{name:'Registrar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);expect(saved).toBe(1);
 await page.getByRole('tab',{name:'Pets',exact:true}).click();await expect(page.getByRole('heading',{name:'Pets deste tutor'})).toBeVisible();await check('pets');
 await page.goto('http://127.0.0.1:4176/painel/dashboard?aba=cashflow&onefind_test=1');await expect(page.getByRole('heading',{name:'Recebimentos ao longo do período'})).toBeVisible();await check('financeiro');
 await page.getByRole('button',{name:'Mês anterior',exact:true}).click();await expect(page.getByRole('heading',{name:'Recebimentos ao longo do período'})).toBeVisible();await page.getByRole('button',{name:'Personalizado',exact:true}).click();await page.getByLabel('De',{exact:true}).fill('2026-11-01');await page.getByLabel('Até',{exact:true}).fill('2026-11-30');await check('periodo');
 if(width===390){
 await page.goto('http://127.0.0.1:4176/painel/dashboard?aba=customers&tutor='+tutor.id+'&onefind_test=1');
 await page.getByRole('button',{name:'Novo agendamento',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Novo agendamento',exact:true})).toBeVisible();
 await expect(page.getByRole('combobox',{name:/^Cliente/})).toHaveValue(tutor.id);
 console.log('PASS existing appointment flow opens with the selected tutor');
 scenario='empty';await page.goto('http://127.0.0.1:4176/painel/dashboard?aba=customers&tutor='+tutor.id+'&onefind_test=1');await expect(page.getByText('Histórico insuficiente',{exact:true})).toBeVisible();await check('vazio');
 scenario='staff';financeReads=0;await page.reload();await page.getByRole('tab',{name:'Pagamentos',exact:true}).click();await expect(page.getByText('O financeiro está disponível somente para o responsável pelo estabelecimento.')).toBeVisible();expect(financeReads).toBe(0);
 scenario='error';await page.reload();await expect(page.getByText('Não foi possível carregar o perfil completo.')).toBeVisible();await expect(page.getByRole('heading',{name:'Resumo inteligente'})).toHaveCount(0);await check('erro');
 console.log('PASS empty state, financial denial without financial requests, load failure without zero totals');
 }
 expect(errors).toEqual([]);console.log('PASS browser profile tabs, partial receipt, date filters and no overflow at '+width);await page.close();
}
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
