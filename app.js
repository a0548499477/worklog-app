/* יומן עבודה – C.T Projects · מסך כניסה, התקנה כאפליקציה, וניהול קישורים אישיים (חנוך). בלי נתונים ובלי סודות בקובץ הזה. */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  var isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  var standalone=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
  var deferred=null;
  window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();deferred=e;document.querySelectorAll("[data-wl-install]").forEach(function(b){b.hidden=false})});
  window.addEventListener("appinstalled",function(){deferred=null;document.querySelectorAll("[data-wl-install]").forEach(function(b){b.hidden=true});toast("האפליקציה הותקנה — אפשר לפתוח אותה מהסמל")});
  function install(){if(!deferred)return;deferred.prompt();deferred.userChoice.finally(function(){deferred=null})}
  function toast(m){var t=$("#toast");if(!t){alert(m);return}t.textContent=m;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(function(){t.hidden=true},3500)}
  function installHelp(){
    if(standalone)return "";
    if(isIOS)return '<div class="wl-help"><b>התקנה באייפון:</b><ol><li>פתחו את הקישור האישי ב-Safari.</li><li>לחצו «שיתוף» <span aria-hidden="true">⬆︎</span> ← «הוספה למסך הבית».</li><li>פתחו את האפליקציה מהסמל. בפעם הראשונה היא תבקש את הקישור — הדביקו אותו פעם אחת.</li></ol></div>';
    return '<div class="wl-help"><b>התקנה כאפליקציה:</b><ol><li>בטלפון (Chrome): תפריט ⋮ ← «התקנת אפליקציה» / «הוספה למסך הבית».</li><li>במחשב (Chrome / Edge): סמל ההתקנה בשורת הכתובת.</li></ol></div>';
  }
  window.wlShowLogin=function(msg){
    var el=$("#wl-login");if(!el){el=document.createElement("div");el.id="wl-login";document.body.appendChild(el)}
    document.body.classList.add("wl-locked");
    el.innerHTML='<div class="wl-card" role="main">'+
      '<img class="wl-logo" src="logo.png" alt="C.T Projects – בניה מקצועית למוסדות ופרטיים" width="280" height="108">'+
      '<h1>יומן עבודה</h1>'+
      (msg?'<p class="wl-err">'+esc(msg)+'</p>':'')+
      '<p class="wl-sub">הכניסה היא בקישור אישי שמקבלים מחנוך. פותחים אותו פעם אחת — ומאז האפליקציה זוכרת אתכם במכשיר הזה.</p>'+
      '<form id="wl-paste" autocomplete="off"><label for="wl-paste-in">יש לך קישור? הדבק אותו כאן</label>'+
      '<input id="wl-paste-in" dir="ltr" inputmode="url" placeholder="https://…#t=…" autocomplete="off" spellcheck="false">'+
      '<button class="wl-btn pri" type="submit">כניסה</button></form>'+
      '<button class="wl-btn" type="button" data-wl-install hidden>התקן כאפליקציה</button>'+
      installHelp()+
      '<p class="wl-foot">C.T Projects · בניה מקצועית למוסדות ופרטיים</p></div>';
    var f=$("#wl-paste");f.addEventListener("submit",function(e){e.preventDefault();if(!window.wlLoginWith($("#wl-paste-in").value))alert("זה לא נראה כמו קישור אישי. העתיקו את כל הקישור שקיבלתם מחנוך.")});
    var b=el.querySelector("[data-wl-install]");b.hidden=!deferred;b.addEventListener("click",install);
  };
  /* באנר חד-פעמי באייפון (Safari, לא מותקן): להעתיק את הקישור לפני ההוספה למסך הבית */
  function iosBanner(){
    if(!isIOS||standalone)return;
    try{if(localStorage.getItem("wl-ios-tip"))return}catch(e){}
    var d=document.createElement("div");d.className="wl-banner";
    d.innerHTML='<div><b>להתקנה באייפון:</b> קודם «העתק קישור כניסה», ואז שיתוף ⬆︎ ← «הוספה למסך הבית». באפליקציה שנפתחת — הדביקו את הקישור פעם אחת.</div><div class="wl-row"><button class="wl-btn pri" type="button" data-copy>העתק קישור כניסה</button><button class="wl-btn" type="button" data-close>סגור</button></div>';
    document.body.appendChild(d);
    d.querySelector("[data-copy]").onclick=function(){copy(window.wlPersonalLink(),"הקישור הועתק. עכשיו: שיתוף ← הוספה למסך הבית")};
    d.querySelector("[data-close]").onclick=function(){try{localStorage.setItem("wl-ios-tip","1")}catch(e){}d.remove()};
  }
  function copy(text,okMsg){
    var done=function(){toast(okMsg||"הועתק")};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,function(){prompt("העתיקו:",text)});else prompt("העתיקו:",text);
  }
  /* ===== קישורים אישיים (חנוך) ===== */
  var ROLE_ORDER={admin:0,controller:1,client:2,worker:3};
  function linkOf(t){return location.origin+location.pathname+"#t="+t}
  function panel(html){
    var o=$("#wl-panel");if(!o){o=document.createElement("div");o.id="wl-panel";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");document.body.appendChild(o)}
    o.innerHTML='<div class="wl-sheet"><div class="wl-head"><h2>קישורים אישיים</h2><button class="wl-x" type="button" data-wl-close aria-label="סגור">✕</button></div>'+html+'</div>';
    o.hidden=false;o.querySelector("[data-wl-close]").onclick=function(){o.hidden=true};
    o.onclick=function(e){if(e.target===o)o.hidden=true};
    return o;
  }
  function loadLinks(){
    panel('<div class="load"><div><div class="spin"></div>טוען משתמשים…</div></div>');
    window.wlCall("apiLinksList",[]).then(function(r){
      var users=(r.users||[]).slice().sort(function(a,b){return (ROLE_ORDER[a.role]||9)-(ROLE_ORDER[b.role]||9)||String(a.name).localeCompare(String(b.name),"he")});
      var rows=users.map(function(u){
        var has=u.links&&u.links.length;
        return '<div class="wl-u"><div class="wl-u-main"><b>'+esc(u.name||u.email)+'</b> <span class="wl-tag">'+esc(u.roleLabel)+'</span>'+
          (u.sites&&u.sites.length?' <span class="wl-tag">'+esc(u.sites.join(", "))+'</span>':'')+
          '<div class="wl-mut" dir="ltr">'+esc(u.email)+'</div>'+
          '<div class="wl-mut">'+(has?'יש קישור פעיל · '+esc(u.links[0].issued):'אין קישור')+'</div></div>'+
          '<div class="wl-row"><button class="wl-btn pri sm" type="button" data-issue="'+esc(u.email)+'">'+(has?'קישור חדש':'צור קישור')+'</button>'+
          (has?'<button class="wl-btn sm" type="button" data-revoke="'+esc(u.email)+'">בטל</button>':'')+'</div></div>';
      }).join("")||'<p class="wl-mut">אין משתמשים פעילים בלשונית «משתמשים».</p>';
      var o=panel('<p class="wl-mut">לכל משתמש בלשונית «משתמשים» — קישור אישי משלו. ההרשאות (תפקיד ואתרים) הן אלה שבמסך «משתמשים». «קישור חדש» מבטל את הקודם. הקישור מוצג פעם אחת בלבד — העתיקו ושלחו אותו בעצמכם.</p>'+rows);
      o.querySelectorAll("[data-issue]").forEach(function(b){b.onclick=function(){issue(b.getAttribute("data-issue"),b)}});
      o.querySelectorAll("[data-revoke]").forEach(function(b){b.onclick=function(){var em=b.getAttribute("data-revoke");if(!confirm("לבטל את הקישור של "+em+"? הוא ינותק מיד מכל המכשירים."))return;b.disabled=true;window.wlCall("apiLinkRevoke",[em]).then(function(){toast("בוטל");loadLinks()},function(e){b.disabled=false;alert(e.message)})}});
    },function(e){panel('<p class="wl-err">'+esc(e.message)+'</p>')});
  }
  function issue(email,btn){
    if(!confirm("ליצור קישור חדש ל-"+email+"? אם היה לו קישור — הוא יבוטל."))return;
    btn.disabled=true;btn.textContent="יוצר…";
    window.wlCall("apiLinkIssue",[email]).then(function(r){
      var l=linkOf(r.token);
      var o=panel('<p>הקישור של <b>'+esc(r.name||r.email)+'</b> (מוצג פעם אחת בלבד):</p><textarea class="wl-link" dir="ltr" readonly rows="3">'+esc(l)+'</textarea>'+
        '<div class="wl-row"><button class="wl-btn pri" type="button" data-c>העתק</button>'+(navigator.share?'<button class="wl-btn" type="button" data-s>שתף…</button>':'')+'<button class="wl-btn" type="button" data-b>חזרה לרשימה</button></div>'+
        '<p class="wl-mut">מי שמחזיק בקישור נכנס בשם '+esc(r.name||r.email)+'. אם הוא דלף — «קישור חדש» או «בטל».</p>');
      o.querySelector("[data-c]").onclick=function(){copy(l,"הקישור הועתק")};
      var s=o.querySelector("[data-s]");if(s)s.onclick=function(){navigator.share({title:"יומן עבודה – C.T Projects",text:"הקישור האישי שלך ליומן העבודה:",url:l}).catch(function(){})};
      o.querySelector("[data-b]").onclick=loadLinks;
    },function(e){btn.disabled=false;btn.textContent="צור קישור";alert(e.message)});
  }
  function addHeaderButtons(me){
    var meta=document.querySelector(".meta");if(!meta||$("#wl-out"))return;
    if(me&&me.role==="admin"&&!me.client){var k=document.createElement("button");k.className="btn sm";k.type="button";k.id="wl-links";k.textContent="🔗 קישורים";k.title="קישורים אישיים למשתמשים";k.onclick=loadLinks;meta.appendChild(k)}
    var i=document.createElement("button");i.className="btn sm";i.type="button";i.setAttribute("data-wl-install","");i.hidden=!deferred;i.textContent="התקן";i.onclick=install;meta.appendChild(i);
    var o=document.createElement("button");o.className="btn sm";o.type="button";o.id="wl-out";o.textContent="יציאה";o.title="יציאה מהמכשיר הזה";o.onclick=window.wlLogout;meta.appendChild(o);
  }
  /* v3.32.0: צ'אט עם הבוט — חנוך בלבד (השרת אוכף: apiChat* זורק לכל משתמש אחר). לא מוצג ללקוח, לפועל, ליוסי או למנהל אחר. */
  var CH={msgs:{},order:[],since:"",timer:0,open:false,busy:false,err:""};
  function isChatOwner(me){return !!(me&&!me.blocked&&!me.client&&me.role==="admin"&&me._pr&&me._pr.o&&String(me.email||"").toLowerCase()===String(me._pr.o).toLowerCase())}
  function chatSite(){var t=(document.getElementById("sitechip")||{}).textContent||"";var m=t.match(/A\d{2,3}/);return m?m[0]:"A01"}
  function chatTime(ts){try{var d=new Date(ts);return d.toLocaleString("he-IL",{timeZone:"Asia/Jerusalem",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}catch(e){return ""}}
  var CH_ST={sending:"שולח…",waiting:"ממתין לתשובה",answered:"נענה",failed:"לא הגיע לבוט — נסה שוב"};
  function chatMerge(list){(list||[]).forEach(function(m){if(!m||!m.id)return;if(!CH.msgs[m.id])CH.order.push(m.id);CH.msgs[m.id]=m;var u=m.upd||m.ts;if(u>CH.since)CH.since=u})}
  function chatRender(){
    var o=document.getElementById("wl-chat");if(!o||o.hidden)return;
    var box=o.querySelector(".wl-chat-list");if(!box)return;
    var atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<40;
    var ids=CH.order.slice().sort(function(a,b){return String(CH.msgs[a].ts).localeCompare(String(CH.msgs[b].ts))});
    box.innerHTML=ids.length?ids.map(function(id){var m=CH.msgs[id];var me=m.role!=="bot";
      return '<div class="wl-msg '+(me?"me":"bot")+'">'+(m.kind==="photo"?'<button type="button" class="wl-ph-th" data-ph-full="'+esc(m.fileId||"")+'" aria-label="הצג תמונה"><img alt="📷 תמונה" data-ph-thumb="'+esc(m.thumbId||m.fileId||"")+'"></button>'+(m.source==="pricelist"?'<div class="wl-mut">📒 מחירון ספקים</div>':''):'')+'<div class="wl-msg-t">'+esc(m.text).replace(/\n/g,"<br>")+'</div><div class="wl-msg-m">'+(me?"חנוך":"Grok Bot")+" · "+esc(m.site||"")+" · "+esc(chatTime(m.ts))+(me&&CH_ST[m.status]?' · <b class="st-'+esc(m.status)+'">'+CH_ST[m.status]+'</b>':"")+'</div></div>'}).join(""):'<p class="wl-mut">עוד אין הודעות. כתוב כאן לבוט — הוא יקבל את ההודעה ויענה כאן.</p>';
    var e=o.querySelector(".wl-chat-err");if(e){e.textContent=CH.err||"";e.hidden=!CH.err}
    phHydrate(box);
    if(atEnd||CH._scroll){box.scrollTop=box.scrollHeight;CH._scroll=false}
  }
  function chatPoll(){
    if(!CH.open)return;
    window.wlCall("apiChatList",[CH.since]).then(function(r){CH.err="";chatMerge(r&&r.messages);chatRender()},function(e){CH.err=e.message;chatRender()})
      .then(function(){clearTimeout(CH.timer);if(CH.open&&!document.hidden)CH.timer=setTimeout(chatPoll,4000);else if(CH.open)CH.timer=setTimeout(chatPoll,15000)});
  }
  function chatSend(){
    var o=document.getElementById("wl-chat");var ta=o&&o.querySelector("textarea");if(!ta||CH.busy)return;
    var t=ta.value.trim();if(!t)return;
    CH.busy=true;var btn=o.querySelector("[data-chat-send]");btn.disabled=true;btn.textContent="שולח…";
    var tmp="tmp"+Date.now();CH.msgs[tmp]={id:tmp,ts:new Date().toISOString(),role:"hanoch",site:chatSite(),text:t,status:"sending"};CH.order.push(tmp);CH._scroll=true;chatRender();
    window.wlCall("apiChatSend",[t,chatSite()]).then(function(r){
      delete CH.msgs[tmp];CH.order=CH.order.filter(function(x){return x!==tmp});
      ta.value="";CH.err=r&&r.ok===false?"ההודעה נשמרה אבל לא הגיעה לבוט. נסה שוב.":"";chatMerge([r&&r.message]);CH._scroll=true;chatRender();
    },function(e){delete CH.msgs[tmp];CH.order=CH.order.filter(function(x){return x!==tmp});CH.err=e.message;chatRender()})
      .then(function(){CH.busy=false;btn.disabled=false;btn.textContent="שלח"});
  }
  function chatOpen(){
    var o=document.getElementById("wl-chat");
    if(!o){o=document.createElement("div");o.id="wl-chat";o.className="wl-chat-ov";o.setAttribute("dir","rtl");document.body.appendChild(o);
      o.innerHTML='<div class="wl-sheet wl-chat" role="dialog" aria-label="צ\'אט עם הבוט"><div class="wl-head"><h2>צ\'אט עם הבוט</h2><button class="wl-x" type="button" data-chat-close aria-label="סגור">✕</button></div>'+
        '<p class="wl-mut wl-chat-sub">רק אתה רואה את המסך הזה. ההודעה עוברת ל-Grok Bot עם האתר שפתוח עכשיו.</p>'+
        '<div class="wl-chat-list" aria-live="polite"></div><p class="wl-err wl-chat-err" hidden></p>'+
        '<form class="wl-chat-form"><textarea rows="2" maxlength="2000" placeholder="כתוב לבוט…" aria-label="הודעה לבוט"></textarea><button class="wl-btn pri" type="submit" data-chat-send>שלח</button></form></div>';
      o.querySelector("[data-chat-close]").onclick=chatClose;
      o.querySelector(".wl-chat-list").addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-ph-full]");if(b&&b.getAttribute("data-ph-full"))phFull(b.getAttribute("data-ph-full"))});phChatBtn();
      o.onclick=function(e){if(e.target===o)chatClose()};
      o.querySelector("form").onsubmit=function(e){e.preventDefault();chatSend()};
      o.querySelector("textarea").addEventListener("keydown",function(e){if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();chatSend()}});
    }
    var sub=o.querySelector(".wl-chat-sub");if(sub)sub.textContent="רק אתה רואה את המסך הזה. ההודעה עוברת ל-Grok Bot עם האתר שפתוח עכשיו ("+chatSite()+").";
    o.hidden=false;CH.open=true;CH._scroll=true;chatRender();chatPoll();
    setTimeout(function(){var t=o.querySelector("textarea");if(t)t.focus()},50);
  }
  function chatClose(){var o=document.getElementById("wl-chat");if(o)o.hidden=true;CH.open=false;clearTimeout(CH.timer)}
  document.addEventListener("visibilitychange",function(){if(CH.open&&!document.hidden){clearTimeout(CH.timer);chatPoll()}});
  function addChatButton(me){
    var meta=document.querySelector(".meta");if(!meta||document.getElementById("wl-chat-btn")||!isChatOwner(me))return;
    var c=document.createElement("button");c.className="btn sm";c.type="button";c.id="wl-chat-btn";c.textContent="💬 צ'אט";c.title="צ'אט עם הבוט";c.onclick=chatOpen;
    var out=document.getElementById("wl-out");meta.insertBefore(c,out||null);
  }

  /* v3.34.0: «❓ שאלות פתוחות» — חנוך בלבד (השרת אוכף: apiQ* זורק לכל משתמש אחר). שאלות של הבוט; חנוך עונה כאן. */
  var Q={open:[],done:[],n:0,tab:"open",poll:0,err:"",load:false,draft:{}};
  function qBadge(n){Q.n=n;var b=document.getElementById("wl-q-badge");if(b){b.textContent=n>99?"99+":String(n);b.hidden=!n}var t=document.getElementById("wl-q-btn");if(t)t.setAttribute("aria-label","שאלות פתוחות: "+n)}
  function qCount(){window.wlCall("apiQCount",[]).then(function(r){qBadge((r&&r.open)||0)},function(){})}
  function qDate(ts){return chatTime(ts)}
  function qCard(q,isOpen){
    var h='<div class="wl-q" data-q="'+esc(q.id)+'"><div class="wl-q-meta"><span class="wl-tag">'+esc(q.site||"כללי")+'</span><span class="wl-tag">'+esc(q.topic||"כללי")+'</span><span class="wl-mut">נשאל '+esc(qDate(q.ts))+'</span></div>'+
      '<div class="wl-q-t">'+esc(q.q).replace(/\n/g,"<br>")+'</div>';
    if(isOpen){
      if(q.opts&&q.opts.length)h+='<div class="wl-q-opts">'+q.opts.map(function(o,i){return '<button class="wl-btn sm" type="button" data-qopt="'+i+'">'+esc(o)+'</button>'}).join("")+'</div>';
      h+='<textarea rows="2" maxlength="2000" placeholder="כתוב תשובה…" aria-label="תשובה לשאלה">'+esc(Q.draft[q.id]||"")+'</textarea>'+
        '<div class="wl-row"><button class="wl-btn pri sm" type="button" data-qsend>שלח תשובה</button><button class="wl-btn sm" type="button" data-qdismiss>לא רלוונטי</button></div>';
    }else if(q.status==="dismissed"){
      h+='<div class="wl-q-a na">סומנה «לא רלוונטי» · '+esc(qDate(q.ansTs))+'</div>';
    }else{
      var bad=q.fwd&&q.fwd!=="כן";
      h+='<div class="wl-q-a"><b>תשובה:</b> '+esc(q.answer).replace(/\n/g,"<br>")+'<div class="wl-mut">נענתה '+esc(qDate(q.ansTs))+(bad?' · <b class="st-failed">לא הגיעה לבוט</b> <button class="wl-btn sm" type="button" data-qresend>שלח שוב</button>':'')+'</div></div>';
    }
    return h+'</div>';
  }
  function qRender(){
    var o=document.getElementById("wl-q");if(!o||o.hidden)return;
    var box=o.querySelector(".wl-q-list");if(!box)return;
    o.querySelectorAll("[data-qtab]").forEach(function(b){var on=b.getAttribute("data-qtab")===Q.tab;b.classList.toggle("pri",on);b.setAttribute("aria-pressed",on?"true":"false")});
    o.querySelector('[data-qtab="open"] span').textContent=Q.open.length;
    o.querySelector('[data-qtab="done"] span').textContent=Q.done.length;
    var list=Q.tab==="open"?Q.open:Q.done;
    box.innerHTML=Q.load&&!list.length?'<div class="load"><div><div class="spin"></div>טוען…</div></div>':
      list.length?list.map(function(q){return qCard(q,Q.tab==="open")}).join(""):'<p class="wl-mut">'+(Q.tab==="open"?"אין שאלות פתוחות. 🎉":"עוד אין שאלות שנענו.")+'</p>';
    var e=o.querySelector(".wl-q-err");e.textContent=Q.err||"";e.hidden=!Q.err;
  }
  function qLoad(){
    Q.load=true;qRender();
    return window.wlCall("apiQList",[]).then(function(r){Q.open=(r&&r.open)||[];Q.done=(r&&r.done)||[];Q.err="";qBadge(Q.open.length)},function(e){Q.err=e.message})
      .then(function(){Q.load=false;qRender()});
  }
  function qAct(card,fn,args,okMsg,btn){
    var id=card.getAttribute("data-q");if(btn){btn.disabled=true}
    window.wlCall(fn,args).then(function(r){delete Q.draft[id];toast(typeof okMsg==="function"?okMsg(r):okMsg);return qLoad()},function(e){if(btn)btn.disabled=false;Q.err=e.message;qRender()});
  }
  function qOpen(){
    var o=document.getElementById("wl-q");
    if(!o){o=document.createElement("div");o.id="wl-q";o.className="wl-chat-ov";o.setAttribute("dir","rtl");document.body.appendChild(o);
      o.innerHTML='<div class="wl-sheet wl-qs" role="dialog" aria-label="שאלות פתוחות"><div class="wl-head"><h2>❓ שאלות פתוחות</h2><button class="wl-x" type="button" data-q-close aria-label="סגור">✕</button></div>'+
        '<p class="wl-mut">רק אתה רואה את המסך הזה. השאלות של הבוט — עונים כאן, והתשובה מועברת אליו.</p>'+
        '<div class="wl-row wl-q-tabs"><button class="wl-btn sm pri" type="button" data-qtab="open">פתוחות (<span>0</span>)</button><button class="wl-btn sm" type="button" data-qtab="done">נענו (<span>0</span>)</button></div>'+
        '<p class="wl-err wl-q-err" hidden></p><div class="wl-q-list" aria-live="polite"></div></div>';
      o.onclick=function(e){
        var t=e.target;if(t===o||t.hasAttribute("data-q-close")){qClose();return}
        var tab=t.closest&&t.closest("[data-qtab]");if(tab){Q.tab=tab.getAttribute("data-qtab");qRender();return}
        var card=t.closest&&t.closest("[data-q]");if(!card)return;
        var id=card.getAttribute("data-q"),ta=card.querySelector("textarea");
        var opt=t.closest("[data-qopt]");
        if(opt&&ta){ta.value=opt.textContent;Q.draft[id]=ta.value;ta.focus();return}
        if(t.hasAttribute("data-qsend")){var v=ta.value.trim();if(!v){ta.focus();return}qAct(card,"apiQAnswer",[id,v],function(r){return r&&r.forwarded?"התשובה נשלחה לבוט":"התשובה נשמרה, אבל עוד לא הגיעה לבוט"},t);return}
        if(t.hasAttribute("data-qdismiss")){if(!confirm("לסמן את השאלה כ«לא רלוונטי»?"))return;qAct(card,"apiQDismiss",[id],"השאלה סומנה כלא רלוונטית",t);return}
        if(t.hasAttribute("data-qresend")){qAct(card,"apiQResend",[id],function(r){return r&&r.forwarded?"נשלח לבוט":"עדיין לא הגיע לבוט"},t)}
      };
      o.addEventListener("input",function(e){var card=e.target.closest&&e.target.closest("[data-q]");if(card&&e.target.tagName==="TEXTAREA")Q.draft[card.getAttribute("data-q")]=e.target.value});
    }
    o.hidden=false;Q.tab="open";qRender();qLoad();
  }
  function qClose(){var o=document.getElementById("wl-q");if(o)o.hidden=true;qCount()}
  function addQButton(me){
    var meta=document.querySelector(".meta");if(!meta||document.getElementById("wl-q-btn")||!isChatOwner(me))return;
    var b=document.createElement("button");b.className="btn sm wl-q-btn";b.type="button";b.id="wl-q-btn";b.title="שאלות פתוחות מהבוט";
    b.innerHTML='❓ שאלות פתוחות <span class="wl-q-badge" id="wl-q-badge" hidden>0</span>';b.onclick=qOpen;
    var chat=document.getElementById("wl-chat-btn"),out=document.getElementById("wl-out");
    if(chat&&chat.nextSibling)meta.insertBefore(b,chat.nextSibling);else meta.insertBefore(b,out||null);
    qCount();clearInterval(Q.poll);Q.poll=setInterval(function(){if(!document.hidden)qCount()},60000);
  }
  document.addEventListener("visibilitychange",function(){if(!document.hidden&&document.getElementById("wl-q-btn"))qCount()});

  /* v3.35.0: «📷 צלם» — חנוך בלבד (השרת אוכף: apiPhoto* זורק לכל משתמש אחר). מסך «📒 מחירון ספקים» וחלון «💬 צ'אט». */
  var PH={busy:false,src:"chat",img:"",thumb:"",cache:{},me:null};
  function phScale(file,max,q){return new Promise(function(res,rej){var url=URL.createObjectURL(file);var im=new Image();
    im.onload=function(){try{var w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,s=Math.min(1,max/Math.max(w,h));var c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);res(c.toDataURL("image/jpeg",q))}catch(e){URL.revokeObjectURL(url);rej(e)}};
    im.onerror=function(){URL.revokeObjectURL(url);rej(new Error("לא הצלחתי לקרוא את התמונה. נסה לצלם שוב או לבחור תמונה אחרת."))};im.src=url})}
  function phPrepare(file){
    return phScale(file,1600,0.82).then(function(d){return d.length>2300000?phScale(file,1280,0.7):d}).then(function(d){
      if(d.length>2300000)throw new Error("התמונה גדולה מדי גם אחרי הקטנה.");
      return phScale(file,320,0.7).then(function(t){return {img:d,thumb:t}})});
  }
  function phB64(d){return String(d||"").replace(/^data:image\/jpeg;base64,/,"")}
  function phOpen(src){
    PH.src=src==="pricelist"?"pricelist":"chat";PH.img="";PH.thumb="";
    var o=document.getElementById("wl-ph");
    if(!o){o=document.createElement("div");o.id="wl-ph";o.className="wl-chat-ov wl-ph-ov";o.setAttribute("dir","rtl");document.body.appendChild(o);
      o.innerHTML='<div class="wl-sheet" role="dialog" aria-label="צילום מוצר"><div class="wl-head"><h2>📷 צלם מוצר / מחיר</h2><button class="wl-x" type="button" data-ph-close aria-label="סגור">✕</button></div>'+
        '<p class="wl-mut">צלם את המוצר ו/או את תווית המחיר. הבוט יזהה מה זה, ישלים פרטים מהאינטרנט וישאל אותך מאיזו חנות / ספק. רק אתה רואה את זה.</p>'+
        '<div class="wl-row"><label class="wl-btn pri wl-ph-pick">📷 צלם<input type="file" accept="image/*" capture="environment" hidden data-ph-in></label><label class="wl-btn wl-ph-pick">🖼️ מהגלריה<input type="file" accept="image/*" hidden data-ph-in></label></div>'+
        '<div class="wl-ph-prev" hidden><img alt="התמונה שנבחרה"></div><p class="wl-mut wl-ph-st" aria-live="polite"></p>'+
        '<textarea class="wl-ph-cap" rows="2" maxlength="500" placeholder="הערה (לא חובה): מה זה, כמה עלה, איפה…" aria-label="הערה לתמונה"></textarea>'+
        '<p class="wl-err wl-ph-err" hidden></p><button class="wl-btn pri" type="button" data-ph-send disabled>שלח לבוט</button></div>';
      o.onclick=function(e){if(e.target===o||e.target.hasAttribute("data-ph-close"))phClose();else if(e.target.hasAttribute("data-ph-send"))phSend()};
      o.querySelectorAll("[data-ph-in]").forEach(function(inp){inp.onchange=function(){var f=inp.files&&inp.files[0];inp.value="";if(f)phPick(f)}});
    }
    o.querySelector(".wl-ph-prev").hidden=true;o.querySelector(".wl-ph-cap").value="";o.querySelector(".wl-ph-st").textContent="";phErr("");
    o.querySelector("[data-ph-send]").disabled=true;o.querySelector("[data-ph-send]").textContent="שלח לבוט";o.hidden=false;
  }
  function phErr(m){var e=document.querySelector("#wl-ph .wl-ph-err");if(e){e.textContent=m||"";e.hidden=!m}}
  function phPick(f){
    var o=document.getElementById("wl-ph"),st=o.querySelector(".wl-ph-st"),btn=o.querySelector("[data-ph-send]");
    phErr("");st.textContent="מכין את התמונה…";btn.disabled=true;
    phPrepare(f).then(function(r){PH.img=r.img;PH.thumb=r.thumb;var p=o.querySelector(".wl-ph-prev");p.querySelector("img").src=r.img;p.hidden=false;
      st.textContent="מוכן לשליחה ("+Math.round(phB64(r.img).length*0.75/1024)+"KB)";btn.disabled=false},function(e){st.textContent="";phErr(e.message)});
  }
  function phSend(){
    var o=document.getElementById("wl-ph");if(!o||PH.busy||!PH.img)return;
    var btn=o.querySelector("[data-ph-send]");PH.busy=true;btn.disabled=true;btn.textContent="שולח…";phErr("");
    window.wlCall("apiPhotoSend",[{image:phB64(PH.img),thumb:phB64(PH.thumb),caption:o.querySelector(".wl-ph-cap").value.trim(),site:chatSite(),source:PH.src}]).then(function(r){
      if(r&&r.message){if(PH.thumb&&r.message.thumbId)PH.cache[r.message.thumbId]=PH.thumb;chatMerge([r.message]);CH._scroll=true;chatRender()}
      phClose();
      toast(r&&r.ok===false?"התמונה נשמרה, אבל לא הגיעה לבוט. נסה שוב.":(PH.src==="pricelist"?"התמונה נשלחה לבוט — התשובה תגיע ב«💬 צ'אט» וב«❓ שאלות פתוחות»":"התמונה נשלחה לבוט"));
    },function(e){phErr(e.message)}).then(function(){PH.busy=false;btn.disabled=!PH.img;btn.textContent="שלח לבוט"});
  }
  function phClose(){var o=document.getElementById("wl-ph");if(o)o.hidden=true}
  /* תמונה בהודעה בצ'אט — נטענת מהשרת (קובץ פרטי ב-Drive) */
  function phLoadInto(img,id){
    if(!id)return;if(PH.cache[id]){img.src=PH.cache[id];return}
    window.wlCall("apiPhotoGet",[id]).then(function(r){PH.cache[id]="data:image/jpeg;base64,"+r.b64;img.src=PH.cache[id]},function(){img.alt="התמונה לא נטענה";img.classList.add("bad")});
  }
  function phFull(id){
    var o=document.getElementById("wl-ph-full");
    if(!o){o=document.createElement("div");o.id="wl-ph-full";o.className="wl-chat-ov wl-ph-ov";o.onclick=function(){o.hidden=true};document.body.appendChild(o)}
    o.innerHTML='<div class="wl-ph-big"><img alt="תמונה"><p class="wl-mut">לחץ לסגירה</p></div>';o.hidden=false;phLoadInto(o.querySelector("img"),id);
  }
  function phHydrate(root){(root||document).querySelectorAll("img[data-ph-thumb]:not([data-ph-done])").forEach(function(im){im.setAttribute("data-ph-done","1");phLoadInto(im,im.getAttribute("data-ph-thumb"))})}
  function phChatBtn(){var o=document.getElementById("wl-chat");if(!o||o.querySelector("[data-ph-chat]"))return;var f=o.querySelector(".wl-chat-form");if(!f)return;
    var b=document.createElement("button");b.type="button";b.className="wl-btn";b.setAttribute("data-ph-chat","");b.textContent="📷";b.title="צלם / שלח תמונה";b.setAttribute("aria-label","צלם / שלח תמונה");b.onclick=function(){phOpen("chat")};f.insertBefore(b,f.firstChild)}
  /* כפתור במסך «📒 מחירון ספקים» (נבנה ע"י Index.html — מוסיפים את הכפתור אחרי כל ציור של המסך) */
  function phSplBtn(){var w=document.getElementById("splWrap");if(!w||w.hidden||!isChatOwner(PH.me))return;if(w.querySelector("[data-ph-spl]"))return;
    var bar=w.querySelector(".spl-in > .row > .row")||w.querySelector(".spl-in");if(!bar)return;
    var b=document.createElement("button");b.type="button";b.className="btn sm pri";b.setAttribute("data-ph-spl","");b.textContent="📷 צלם";b.title="צלם מוצר / תווית מחיר — הבוט יזהה וימלא";b.onclick=function(){phOpen("pricelist")};bar.insertBefore(b,bar.firstChild)}
  var phObs=null;
  function phWatch(me){PH.me=me;if(phObs||!isChatOwner(me)||!window.MutationObserver)return;
    phObs=new MutationObserver(function(){phSplBtn();phHydrate(document.getElementById("wl-chat"))});phObs.observe(document.body,{childList:true,subtree:true})}
  document.addEventListener("wl-me",function(e){addHeaderButtons(e.detail);addChatButton(e.detail);addQButton(e.detail);phWatch(e.detail)});
  function start(){
    if(!window.__wlHasToken){window.wlShowLogin("");return}
    iosBanner();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
