(function(window,document){
 "use strict";
 try{
  var active=null;
  var labels={fa:["تأیید","انصراف"],en:["OK","Cancel"],fr:["OK","Annuler"],ar:["موافق","إلغاء"],es:["Aceptar","Cancelar"],tr:["Tamam","İptal"],de:["OK","Abbrechen"],ckb:["باشە","هەڵوەشاندنەوە"]};
  function fallback(message,resolve){try{resolve(!!window.confirm(message))}catch(error){resolve(false)}}
  function close(value){try{if(!active)return;var current=active;active=null;document.removeEventListener("keydown",current.keydown,true);window.removeEventListener("popstate",current.popstate);if(current.backPushed){try{history.back()}catch(error){}}if(current.node&&current.node.parentNode)current.node.parentNode.removeChild(current.node);if(current.hadOverflow)document.body.style.overflow=current.bodyOverflow;else document.body.style.removeProperty("overflow");current.resolve(!!value)}catch(error){try{if(active){var r=active.resolve;active=null;r(false)}}catch(ignore){}}}
  function show(message,options,isAlert){
   return new Promise(function(resolve){
    try{
     if(active)close(false);
     var lang=String(document.documentElement.lang||"fa").toLowerCase().split("-")[0],defaults=labels[lang]||labels.en,ok=String(options.okLabel||defaults[0]),cancel=String(options.cancelLabel||defaults[1]);
     if(!document.getElementById("homa-confirm-style")){
      var style=document.createElement("style");style.id="homa-confirm-style";style.textContent=".homa-confirm-backdrop{position:fixed!important;inset:0!important;z-index:2147483647!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:20px!important;background:rgba(0,0,0,.45)!important;box-sizing:border-box!important}.homa-confirm-card{width:calc(100% - 40px)!important;max-width:340px!important;padding:20px!important;border-radius:20px!important;background:#fff!important;color:#18352a!important;box-sizing:border-box!important;box-shadow:0 18px 60px rgba(0,0,0,.22)!important;font-family:inherit!important}.homa-confirm-title{margin:0 0 10px!important;font-size:17px!important;font-weight:800!important;color:#173d2e!important}.homa-confirm-message{font-size:15px!important;line-height:1.6!important;text-align:start!important;direction:inherit!important;white-space:pre-wrap!important;overflow-wrap:anywhere!important;color:#263b32!important}.homa-confirm-actions{display:flex!important;gap:10px!important;margin-top:20px!important}.homa-confirm-actions button{flex:1!important;height:48px!important;border:0!important;border-radius:14px!important;font-family:inherit!important;font-size:14px!important;font-weight:700!important;cursor:pointer!important}.homa-confirm-ok{background:linear-gradient(135deg,#146B4B,#1A7F59)!important;color:#fff!important}.homa-confirm-cancel{background:#EEF3F0!important;color:#146B4B!important}";document.head.appendChild(style)
     }
     var backdrop=document.createElement("div");backdrop.className="homa-confirm-backdrop";backdrop.setAttribute("role","presentation");
     var card=document.createElement("section");card.className="homa-confirm-card";card.setAttribute("role","alertdialog");card.setAttribute("aria-modal","true");card.setAttribute("dir",document.documentElement.dir||"ltr");
     if(options.title){var title=document.createElement("h2");title.className="homa-confirm-title";title.textContent=String(options.title);card.appendChild(title)}
     var text=document.createElement("div");text.className="homa-confirm-message";text.textContent=String(message==null?"":message);card.appendChild(text);
     var actions=document.createElement("div");actions.className="homa-confirm-actions";
     var okButton=document.createElement("button");okButton.type="button";okButton.className="homa-confirm-ok";okButton.textContent=ok;actions.appendChild(okButton);
     var cancelButton=null;if(!isAlert){cancelButton=document.createElement("button");cancelButton.type="button";cancelButton.className="homa-confirm-cancel";cancelButton.textContent=cancel;actions.appendChild(cancelButton)}
     card.appendChild(actions);backdrop.appendChild(card);
     var hadOverflow=document.body.style.getPropertyValue("overflow")!=="";var bodyOverflow=document.body.style.overflow;
     var entry={node:backdrop,resolve:resolve,hadOverflow:hadOverflow,bodyOverflow:bodyOverflow,keydown:null,popstate:null,backPushed:false};active=entry;
     entry.keydown=function(event){if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close(false)}};entry.popstate=function(){entry.backPushed=false;close(false)};
     document.addEventListener("keydown",entry.keydown,true);window.addEventListener("popstate",entry.popstate);
     document.body.style.overflow="hidden";document.body.appendChild(backdrop);
     backdrop.addEventListener("click",function(event){if(event.target===backdrop)close(false)});
     okButton.addEventListener("click",function(){close(true)});if(cancelButton)cancelButton.addEventListener("click",function(){close(false)});
     try{history.pushState({homaConfirm:true},"","#homa-confirm");entry.backPushed=true}catch(error){}
     (cancelButton||okButton).focus();
    }catch(error){fallback(message,resolve)}
   })
  }
  window.homaConfirm=function(message,options){try{return show(message,options||{},false)}catch(error){return Promise.resolve().then(function(){return !!window.confirm(message)})}};
  window.homaAlert=function(message){try{if(typeof window.HomaToast==="function")window.HomaToast(String(message==null?"":message))}catch(error){}return Promise.resolve()};
 }catch(error){
  try{window.homaConfirm=function(message){return Promise.resolve().then(function(){return !!window.confirm(message)})};window.homaAlert=function(message){try{if(typeof window.HomaToast==="function")window.HomaToast(String(message==null?"":message))}catch(error){}return Promise.resolve()}}catch(ignore){}
 }
})(window,document);
