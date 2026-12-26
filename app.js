const T={
email:['Email','电邮','E-mel'],pass:['Password','密码','Kata laluan'],login:['Log in','登录','Log masuk'],signup:['Sign up','注册','Daftar'],forgot:['Forgot password','忘记密码','Lupa kata laluan'],
month:['Month','月份','Bulan'],left:['Real balance','真正剩余','Baki sebenar'],daily:['Daily','每日记录','Harian'],report:['Report','月结','Laporan'],costs:['Fixed costs','固定开销','Kos tetap'],
date:['Date','日期','Tarikh'],income:['Income (RM)','收入 (RM)','Pendapatan (RM)'],fuel:['Fuel (RM)','汽油 (RM)','Minyak (RM)'],other:['Other (RM)','其他 (RM)','Lain (RM)'],note:['Note','备注','Nota'],save:['Save','保存','Simpan'],
loan:['Car loan','汽车贷款','Pinjaman kereta'],home:['Home','家里开销','Belanja rumah'],personal:['Personal','个人开销','Peribadi'],reserve:['Reserve (%)','储备金 (%)','Simpanan (%)'],
hint:['Applies from the selected month onward, until you save a later month.','从所选月份起生效，直到你保存更后的月份。','Berkuat kuasa mulai bulan dipilih hingga anda simpan bulan yang lebih lewat.'],
days:['Days worked','工作天数','Hari bekerja'],avg:['Average per day','每日平均','Purata sehari'],
csv:['Export CSV','导出 CSV','Eksport CSV'],backup:['Back up','备份','Sandaran'],restore:['Restore','恢复备份','Pulihkan'],sync:['Sync now','立即同步','Segerak'],logout:['Log out','退出','Log keluar'],
empty:['No entries yet. Add your first day above.','还没有记录，请在上面新增。','Belum ada rekod. Tambah di atas.'],edit:['Edit','编辑','Sunting'],del:['Delete','删除','Padam'],
sure:['Are you sure?','确定吗？','Anda pasti?'],ok:['Synced','已同步','Disegerak'],wait:['Saved on this phone, waiting to sync','已存本机，等待同步','Disimpan di telefon, menunggu segerak'],
sent:['Check your email','请查看电邮','Semak e-mel anda'],newpass:['New password (min 6)','新密码（至少6位）','Kata laluan baharu (min 6)'],bad:['Invalid backup file','备份文件无效','Fail sandaran tidak sah']};
const $=i=>document.getElementById(i),get=k=>localStorage.getItem(k),put=(k,v)=>localStorage.setItem(k,v);
let L=+get('lang')||0,uid=null,S,busy=false,again=false;
const t=k=>T[k][L],F=['income','fuel','other'],C=['epf','loan','home','personal','reserve'];
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const blank=()=>({days:{},costs:{},dirty:{days:{},costs:{}}});
const keep=()=>put('dl_'+uid,JSON.stringify(S));
const num=v=>Math.max(0,+v||0),rm=n=>'RM '+n.toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const now=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);

function open(id){
  if(id&&id!==uid){uid=id;put('dl_uid',id);try{S=JSON.parse(get('dl_'+id))||blank()}catch(e){S=blank()}render();fillCosts();sync()}
  if(!id)uid=null;
  $('app').hidden=!uid;$('gate').hidden=!!uid;
}
const costsFor=m=>{const k=Object.keys(S.costs).filter(x=>x<=m).sort().pop();return S.costs[k]||{epf:0,loan:0,home:0,personal:0,reserve:10}};
const rows=m=>Object.values(S.days).filter(r=>!r.deleted&&r.day.startsWith(m)).sort((a,b)=>b.day.localeCompare(a.day));

function render(){
  if(!uid)return;
  const m=$('month').value,r=rows(m),c=costsFor(m),sum=k=>r.reduce((s,x)=>s+ +x[k],0);
  const g=sum('income'),n=r.filter(x=>+x.income>0).length,res=g*c.reserve/100;
  const net=g-sum('fuel')-sum('other')-c.epf-c.loan-c.home-c.personal-res;
  $('net').textContent=rm(net);$('meter').classList.toggle('neg',net<0);
  $('list').innerHTML=r.map(x=>`<div class="row"><div>${x.day}<small>${rm(+x.income)} − ${rm(+x.fuel+ +x.other)}</small><small>${esc(x.note)}</small></div><div><button data-e="${x.day}">${t('edit')}</button> <button class="del" data-d="${x.day}">${t('del')}</button></div></div>`).join('')||`<p>${t('empty')}</p>`;
  $('summary').innerHTML=[[t('income'),rm(g)],[t('days'),n],[t('avg'),rm(n?g/n:0)],[t('fuel'),rm(sum('fuel'))],[t('other'),rm(sum('other'))],['EPF',rm(+c.epf)],[t('loan'),rm(+c.loan)],[t('home'),rm(+c.home)],[t('personal'),rm(+c.personal)],[t('reserve'),rm(res)],[t('left'),rm(net)]].map(a=>`<div class="row"><span>${a[0]}</span><b>${a[1]}</b></div>`).join('');
  const d=S.dirty;$('status').textContent=Object.keys(d.days).length+Object.keys(d.costs).length?t('wait'):t('ok');
}
function fillCosts(){const c=costsFor($('month').value);C.forEach(k=>$(k).value=c[k])}
function set(kind,key,row){S[kind][key]=row;S.dirty[kind][key]=1;keep();render();sync()}

async function sync(){
  if(!uid)return;
  if(busy){again=true;return}
  busy=true;const id=uid,data=S;
  try{
    for(const [kind,table,col] of [['days','days','day'],['costs','monthly_costs','month']]){
      for(const key of Object.keys(data.dirty[kind])){
        const row=data[kind][key];
        const {error}=await sb.from(table).upsert({...row,user_id:id},{onConflict:'user_id,'+col});
        if(error)throw error;
        if(data[kind][key]===row)delete data.dirty[kind][key];
      }
      const all=[];
      for(let i=0;;i+=1000){
        const {data:page,error}=await sb.from(table).select('*').order(col).range(i,i+999);
        if(error)throw error;
        all.push(...page);if(page.length<1000)break;
      }
      for(const {user_id,...row} of all)if(user_id===id&&!data.dirty[kind][row[col]])data[kind][row[col]]=row;
    }
    if(uid===id){keep();render();if(!$('costs').contains(document.activeElement))fillCosts()}
  }catch(e){console.error(e);if(uid===id){keep();render();$('status').textContent=t('wait')+' ('+e.message+')'}}
  busy=false;if(again){again=false;sync()}
}

async function auth(fn){
  const {data,error}=await sb.auth[fn]({email:$('email').value.trim(),password:$('pass').value,options:{emailRedirectTo:location.origin+location.pathname}});
  if(error)return alert(error.message);
  if(!data.session)return alert(t('sent'));
  $('pass').value='';open(data.session.user.id);
}
$('login').onclick=()=>auth('signInWithPassword');
$('signup').onclick=()=>auth('signUp');
$('forgot').onclick=async()=>{const {error}=await sb.auth.resetPasswordForEmail($('email').value.trim(),{redirectTo:location.origin+location.pathname});alert(error?error.message:t('sent'))};
sb.auth.onAuthStateChange((ev,s)=>setTimeout(async()=>{
  if(ev==='PASSWORD_RECOVERY'){const p=prompt(t('newpass'));if(p){const {error}=await sb.auth.updateUser({password:p});if(error)alert(error.message)}}
  if(s)open(s.user.id);
  else open(!navigator.onLine?get('dl_uid'):null);
}));
$('logout').onclick=async()=>{
  if(!confirm(t('sure')+(Object.keys(S.dirty.days).length+Object.keys(S.dirty.costs).length?'\n'+t('wait'):'')))return;
  localStorage.removeItem('dl_'+uid);localStorage.removeItem('dl_uid');await sb.auth.signOut({scope:'local'});open(null);
};

$('save').onclick=()=>{
  const day=$('date').value;if(!day)return;
  if(![...F,'note'].some(k=>$(k).value!==''))return;
  set('days',day,{day,income:num($('income').value),fuel:num($('fuel').value),other:num($('other').value),note:$('note').value.trim(),deleted:false});
  $('month').value=day.slice(0,7);[...F,'note'].forEach(k=>$(k).value='');render();fillCosts();
};
$('list').onclick=e=>{
  const {e:ed,d}=e.target.dataset;
  if(ed){const r=S.days[ed];$('date').value=ed;[...F,'note'].forEach(k=>$(k).value=r[k]);scrollTo(0,0)}
  if(d&&confirm(t('sure')+' '+d))set('days',d,{...S.days[d],deleted:true});
};
$('saveCosts').onclick=()=>{const month=$('month').value,row={month};C.forEach(k=>row[k]=num($(k).value));row.reserve=Math.min(100,row.reserve);set('costs',month,row)};

function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
$('csv').onclick=()=>download('driveledger.csv','\ufeff'+[['date','income','fuel','other','note'],...Object.values(S.days).filter(r=>!r.deleted).map(r=>[r.day,r.income,r.fuel,r.other,r.note])].map(a=>a.map(v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n'));
$('backup').onclick=()=>download('driveledger-backup.json',JSON.stringify({days:S.days,costs:S.costs}));
$('restore').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  try{
    const b=JSON.parse(await e.target.files[0].text());
    const old=b.records; // backup from the previous app
    if(!old&&!b.days)throw 0;
    if(!confirm(t('sure')))return;
    const days=old?Object.entries(old).map(([day,r])=>({...r,day})):Object.values(b.days);
    for(const r of days)if(/^\d{4}-\d\d-\d\d$/.test(r.day))set('days',r.day,{day:r.day,income:num(r.income),fuel:num(r.fuel),other:num(r.other),note:String(r.note||''),deleted:!!r.deleted});
    let costs=Object.values(b.costs||{});
    if(old&&b.settings){const first=days.map(r=>r.day).sort()[0]||now;costs=[{...b.settings,reserve:b.settings.reserveRate,month:first.slice(0,7)}]}
    for(const c of costs){const row={month:c.month};C.forEach(k=>row[k]=num(c[k]));set('costs',c.month,row)}
    fillCosts();
  }catch(x){alert(t('bad'))}
  e.target.value='';
};

document.querySelector('nav').onclick=e=>{const id=e.target.dataset.tab;if(!id)return;['daily','report','costs'].forEach(x=>$(x).hidden=x!==id);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b===e.target))};
function words(){document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));document.documentElement.lang=['en','zh-CN','ms'][L];render()}
$('lang').value=L;$('lang').onchange=e=>{L=+e.target.value;put('lang',L);words()};
$('month').value=now.slice(0,7);$('date').value=now;$('month').onchange=()=>{render();fillCosts()};
$('sync').onclick=sync;addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
words();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
