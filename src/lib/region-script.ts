/**
 * Runs before the article body parses. Content wrapped in <censor> is hidden
 * by default; the attribute below only reveals it when the visitor is clearly
 * outside mainland China. Keep this tiny and dependency-free.
 */
export const regionScript = `(function(){try{var tz="";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||""}catch(e){}var langs=[navigator.language||""].concat(navigator.languages||[]);var mainland=tz==="Asia/Shanghai"||tz==="Asia/Chongqing"||tz==="Asia/Harbin"||tz==="Asia/Urumqi"||tz==="Asia/Kashgar";for(var i=0;i<langs.length&&!mainland;i++){if(/^zh(?:-Hans)?-CN$/i.test(langs[i]))mainland=true}document.documentElement.dataset.region=mainland?"cn":"intl"}catch(e){}})();`;
