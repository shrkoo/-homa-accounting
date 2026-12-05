const $=s=>document.querySelector(s);let pendingEmail='',googleReady=false,registration={};
const dict={fa:{},en:{},ku:{},ar:{},tr:{}};
function lang(l){document.documentElement.lang=l;document.documentElement.dir=['fa','ar','ku'].includes(l)?'rtl':'ltr'}
$('#uiLang').onchange=e=>lang(e.target.value);
function showView(id){document.querySelectorAll('.view').forEach(x=>x.classList.add('hidden'));$('#'+id).classList.remove('hidden');$('#notice').textContent='';clearErrors()}
function msg(s){$('#notice').textContent=s||''}
function clearErrors(){document.querySelectorAll('.field-error').forEach(x=>x.textContent='');document.querySelectorAll('.field').forEach(x=>x.classList.remove('invalid'))}
function fieldError(id,s){const el=document.querySelector('[data-error-for="'+id+'"]');if(el){el.textContent=s;el.closest('.field')?.classList.add('invalid')}}
function showWelcome(u){$('#auth').classList.add('hidden');$('#welcome').classList.remove('hidden');$('#profile').textContent=[u.name,u.email,u.country,u.currency].filter(Boolean).join(' · ')}
async function api(path,data={}){const r=await fetch('/api/auth/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),credentials:'include'});const j=await r.json().catch(()=>({error:'خطای سرور'}));if(!r.ok)throw Error(j.error||'درخواست انجام نشد');return j}
const countries=[['IR','🇮🇷 ایران'],['US','🇺🇸 ایالات متحده'],['DE','🇩🇪 آلمان'],['GB','🇬🇧 بریتانیا'],['FR','🇫🇷 فرانسه'],['CA','🇨🇦 کانادا'],['AU','🇦🇺 استرالیا'],['AE','🇦🇪 امارات'],['TR','🇹🇷 ترکیه'],['IQ','🇮🇶 عراق'],['SA','🇸🇦 عربستان'],['PK','🇵🇰 پاکستان'],['NL','🇳🇱 هلند'],['SE','🇸🇪 سوئد'],['NO','🇳🇴 نروژ'],['CH','🇨🇭 سوئیس'],['IT','🇮🇹 ایتالیا'],['ES','🇪🇸 اسپانیا'],['JP','🇯🇵 ژاپن'],['IN','🇮🇳 هند'],['BR','🇧🇷 برزیل'],['MX','🇲🇽 مکزیک'],['NZ','🇳🇿 نیوزیلند']];
const countryInput=$('#country-search'),countryCode=$('#country');
$('#country-list').innerHTML=countries.map(c=>'<option value="'+c[1]+'"></option>').join('');
const defaults={IR:['fa','IRT','persian'],US:['en','USD','gregory'],AE:['ar','AED','gregory'],DE:['en','EUR','gregory'],TR:['tr','TRY','gregory'],IQ:['ar','IQD','gregory'],GB:['en','GBP','gregory'],FR:['en','EUR','gregory'],CA:['en','CAD','gregory'],AU:['en','AUD','gregory'],PK:['en','PKR','gregory'],SA:['ar','SAR','islamic'],NO:['en','EUR','gregory'],SE:['en','EUR','gregory'],CH:['en','EUR','gregory'],JP:['en','USD','gregory'],IN:['en','USD','gregory'],BR:['en','USD','gregory'],MX:['en','USD','gregory'],NZ:['en','USD','gregory'],NL:['en','EUR','gregory'],IT:['en','EUR','gregory'],ES:['en','EUR','gregory']};
function applyCountry(code){countryCode.value=code;const d=defaults[code]||['en','USD','gregory'];$('#language').value=d[0];$('#currency').value=d[1];$('#calendar').value=d[2]}
countryInput.addEventListener('change',()=>{const c=countries.find(x=>x[1]===countryInput.value);if(c)applyCountry(c[0]);else{countryCode.value='';fieldError('country-search','لطفاً یک کشور از فهرست انتخاب کنید.')}});
countryInput.addEventListener('input',()=>{const c=countries.find(x=>x[1]===countryInput.value);if(c){applyCountry(c[0]);const e=document.querySelector('[data-error-for="country-search"]');if(e)e.textContent=''}});
$('#go-forgot').onclick=()=>{$('#forgot-email').value=$('#login-email').value;showView('forgot')};
$('#forgot-back').onclick=()=>showView('login');
$('#go-register').onclick=()=>{registration={};showView('register-step1')};
$('#register-login-link').onclick=()=>showView('login');
$('#register-back-login').onclick=()=>showView('login');
$('#register-back-step1').onclick=()=>showView('register-step1');
$('#reset-back').onclick=()=>showView('forgot');
$('#register-step1').onsubmit=e=>{e.preventDefault();clearErrors();const f=Object.fromEntries(new FormData(e.target));let ok=true;if(!f.name.trim()){fieldError('reg-name','نام را وارد کنید.');ok=false}if(!/^\S+@\S+\.\S+$/.test(f.email)){fieldError('reg-email','ایمیل معتبر وارد کنید.');ok=false}if(!/^(?=.*[A-Za-z])(?=.*\d).{10,}$/.test(f.password)){fieldError('regpass','رمز باید حداقل ۱۰ نویسه و شامل حرف و عدد باشد.');ok=false}if(f.password!==f.confirm){fieldError('regconfirm','تکرار رمز با رمز عبور یکسان نیست.');ok=false}if(!ok)return;registration={...registration,...f};showView('register-step2')};
$('#register-step2').onsubmit=async e=>{e.preventDefault();clearErrors();if(!countryCode.value){fieldError('country-search','کشور را از فهرست انتخاب کنید.');return}const f={...registration,...Object.fromEntries(new FormData(e.target)),country:countryCode.value};try{await api('register',f);pendingEmail=f.email;showView('verify');msg('کد تأیید به ایمیل شما ارسال شد.')}catch(x){msg(x.message)}};
$('#verify').onsubmit=async e=>{e.preventDefault();try{const r=await api('verify',{email:pendingEmail,code:new FormData(e.target).get('code')});showWelcome(r.user)}catch(x){msg(x.message)}};
$('#resend').onclick=async()=>{try{await api('resend',{email:pendingEmail});msg('کد جدید ارسال شد.')}catch(x){msg(x.message)}};
$('#login').onsubmit=async e=>{e.preventDefault();clearErrors();const f=Object.fromEntries(new FormData(e.target));try{const r=await api('login',f);showWelcome(r.user)}catch(x){msg(x.message)}};
$('#forgot').onsubmit=async e=>{e.preventDefault();pendingEmail=new FormData(e.target).get('email');try{await api('forgot',{email:pendingEmail});showView('reset');msg('اگر حساب تأییدشده‌ای وجود داشته باشد، کد بازیابی ارسال می‌شود.')}catch(x){msg(x.message)}};
$('#reset').onsubmit=async e=>{e.preventDefault();try{await api('reset',{email:pendingEmail,...Object.fromEntries(new FormData(e.target))});showView('login');msg('رمز عبور تغییر کرد. اکنون وارد شوید.')}catch(x){msg(x.message)}};
$('#logout').onclick=async()=>{try{await fetch('/api/auth/logout',{method:'POST',credentials:'include'});$('#welcome').classList.add('hidden');$('#auth').classList.remove('hidden');showView('login')}catch{msg('خروج انجام نشد')}};
function googleCallback(response){api('google',{credential:response.credential,country:'IR',language:'fa',currency:'IRT',calendar:'persian',remember:true}).then(r=>showWelcome(r.user)).catch(e=>msg(e.message))}
window.onGoogleLibraryLoad=()=>{if(!window.google?.accounts?.id)return;window.google.accounts.id.initialize({client_id:window.HOMA_GOOGLE_CLIENT_ID,callback:googleCallback,auto_select:false});googleReady=true};
window.addEventListener('load',()=>window.onGoogleLibraryLoad?.());
$('#google').onclick=()=>{if(!googleReady){msg('سرویس ورود گوگل هنوز بارگذاری نشده است.');return}google.accounts.id.prompt()};
document.addEventListener('click',e=>{const b=e.target.closest('.toggle-pass');if(!b)return;const i=document.getElementById(b.dataset.target);i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'نمایش':'پنهان'});
(async()=>{try{const r=await fetch('/api/auth/me',{credentials:'include'});if(r.ok){const j=await r.json();showWelcome(j.user)}}catch{}})();
lang('fa');showView('login');