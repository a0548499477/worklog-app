/* יומן עבודה – C.T Projects · שכבת החיבור לשרת (במקום google.script.run של Apps Script).
 * הכניסה בקישור אישי בלבד (#t=…). הקישור נשמר רק במכשיר הזה. השרת מחליט מה מותר — כאן אין שום הרשאה. */
(function(){
  var CFG=window.WL_CONFIG||{};
  var KEY="wl-token";
  var tok=null;
  function readHash(){
    var h=location.hash||"";var m=h.match(/[#&]t=([0-9a-f]{64})\b/);
    if(m){try{var oldTok=localStorage.getItem(KEY);if(oldTok&&oldTok!==m[1])clearLocal();localStorage.setItem(KEY,m[1])}catch(e){}tok=m[1];history.replaceState(null,"",location.pathname+location.search);return true}
    return false;
  }
  readHash();
  if(!tok){try{tok=localStorage.getItem(KEY)}catch(e){}}
  window.__wlHasToken=!!tok;
  window.__wlMe=null;
  window.wlToken=function(){return tok};
  window.wlPersonalLink=function(){return tok?location.origin+location.pathname+"#t="+tok:""};
  function clearLocal(){try{Object.keys(localStorage).forEach(function(k){if(/^(worklog-|wl-)/.test(k))localStorage.removeItem(k)})}catch(e){}}
  window.wlLogout=function(){if(!confirm("לצאת מהאפליקציה במכשיר הזה? כדי להיכנס שוב צריך את הקישור האישי."))return;clearLocal();location.replace(location.pathname)};
  /* כניסה עם קישור שהודבק (אייפון: אפליקציה שהותקנה במסך הבית לא רואה את הקישור מ-Safari) */
  window.wlLoginWith=function(text){
    var m=String(text||"").match(/([0-9a-f]{64})/);
    if(!m)return false;
    try{var oldTok=localStorage.getItem(KEY);if(oldTok&&oldTok!==m[1])clearLocal();localStorage.setItem(KEY,m[1])}catch(e){}
    location.replace(location.pathname);return true;
  };
  window.addEventListener("hashchange",function(){if(readHash())location.reload()});
  window.wlTimings=[];
  function call(fn,args){
    var t0=performance.now();
    if(!CFG.API_URL)return Promise.reject(new Error("האתר עוד לא מחובר לשרת (חסרה כתובת שרת)."));
    return fetch(CFG.API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({fn:fn,args:args,token:tok}),redirect:"follow",cache:"no-store"})
      .catch(function(){throw new Error("אין חיבור לשרת. בדוק אינטרנט ונסה שוב.")})
      .then(function(r){if(!r.ok)throw new Error("השרת החזיר שגיאה "+r.status+". נסה שוב בעוד רגע.");return r.text()})
      .then(function(txt){
        var j;try{j=JSON.parse(txt)}catch(e){throw new Error(/Access Denied|You need access|authorization|הרשאה/i.test(txt)?"השרת עוד לא הופעל (חנוך צריך לאשר אותו פעם אחת).":"תשובה לא תקינה מהשרת. נסה שוב.")}
        window.wlTimings.push({fn:fn,clientMs:Math.round(performance.now()-t0),serverMs:j.ms,ok:j.ok});
        if(!j.ok){
          if(j.auth===false){clearLocal();tok=null;window.__wlHasToken=false;if(window.wlShowLogin)window.wlShowLogin("הקישור האישי לא תקף או בוטל. בקש מחנוך קישור חדש.")}
          throw new Error(j.error||"שגיאה");
        }
        if(fn==="permWhoAmI"&&j.result){window.__wlMe=j.result;try{document.dispatchEvent(new CustomEvent("wl-me",{detail:j.result}))}catch(e){}}
        return j.result;
      });
  }
  window.wlCall=call;
  function runner(ok,fail){
    return new Proxy({},{get:function(_,name){
      if(name==="withSuccessHandler")return function(f){return runner(f,fail)};
      if(name==="withFailureHandler")return function(f){return runner(ok,f)};
      if(name==="withUserObject")return function(){return runner(ok,fail)};
      return function(){var a=[].slice.call(arguments);call(String(name),a).then(function(v){ok&&ok(v)},function(e){fail&&fail(e)})};
    }});
  }
  window.google={script:{run:runner(null,null)}};
  if("serviceWorker" in navigator)window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})});
})();
