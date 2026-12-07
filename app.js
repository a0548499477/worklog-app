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
  document.addEventListener("wl-me",function(e){addHeaderButtons(e.detail)});
  function start(){
    if(!window.__wlHasToken){window.wlShowLogin("");return}
    iosBanner();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
