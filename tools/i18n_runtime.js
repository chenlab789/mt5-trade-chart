// ภาษา: localStorage v4-lang = 'th' (ค่าเริ่ม) / 'en' · โหมดอังกฤษ = แปลข้อความไทยบนหน้าจอด้วยพจนานุกรม I18N_EN ตอนแสดงผล
// (โค้ดหน้าเว็บเขียนภาษาไทยตามเดิม ไม่ต้องแก้) ข้อความที่เปลี่ยนทีหลัง (ข้อมูลสด/ทูลทิป) แปลตามผ่าน MutationObserver
(function(){
 var L='th';try{L=localStorage.getItem('v4-lang')||'th'}catch(e){}
 window.LANG=L;
 if(L!=='en')return;
 document.documentElement.lang='en';
 var D=I18N_EN,TH=/[฀-๿]/,M='\u0001';
 var keys=Object.keys(D).filter(function(k){return k.length>2}).sort(function(a,b){return b.length-a.length});
 var RE=new RegExp(keys.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|'),'g');
 var W=/[A-Za-z0-9%).:,'’×]/,WA=/[A-Za-z0-9(+−\-$#‹฿]/;
 function conv(s){
  if(!TH.test(s))return s;
  var t=s.trim();if(D[t]!=null)return s.replace(t,D[t]);
  var o=s.replace(RE,function(m,i,str){if(/^[0-9]/.test(m)&&i>0&&/[0-9.,]/.test(str[i-1]))return m;return M+D[m]+M}); // คีย์ที่ขึ้นต้นด้วยเลข ("1 ชม.") ห้ามกินหลักท้ายของเลขอื่น (32.1 ชม.)
  if(TH.test(o))o=o.replace(/[฀-๿]+\.?/g,function(w){var r=D[w];if(r==null)r=D[w.replace(/\.$/,'')];return r!=null?M+r+M:w});
  // ตัวไทยไม่เว้นวรรค -> คำแปลที่มาต่อกัน/ติดตัวเลข ต้องเติมช่องว่าง
  return o.replace(/\u0001+/g,function(x,i,str){var b=str[i-1],a=str[i+x.length];return b&&a&&W.test(b)&&WA.test(a)?' ':''});
 }
 var ATTR=['title','placeholder','aria-label','alt'];
 function walk(n){
  if(n.nodeType===3){var pt=n.parentNode&&n.parentNode.nodeName;if(pt==='SCRIPT'||pt==='STYLE'||pt==='TEXTAREA')return;var v=n.nodeValue,c=conv(v);if(c!==v)n.nodeValue=c;return}
  if(n.nodeType!==1)return;var tg=n.tagName;if(tg==='SCRIPT'||tg==='STYLE'||tg==='TEXTAREA')return;
  for(var i=0;i<ATTR.length;i++){var a=n.getAttribute&&n.getAttribute(ATTR[i]);if(a&&TH.test(a)){var c2=conv(a);if(c2!==a)n.setAttribute(ATTR[i],c2)}}
  for(var ch=n.firstChild;ch;ch=ch.nextSibling)walk(ch);
 }
 window.tr=conv;
 function tt(){if(TH.test(document.title))document.title=conv(document.title)}
 new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i];
  if(m.type==='characterData')walk(m.target);else if(m.type==='attributes')walk(m.target);else for(var j=0;j<m.addedNodes.length;j++)walk(m.addedNodes[j])}tt()})
  .observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
 document.addEventListener('DOMContentLoaded',function(){walk(document.body);tt()});
})();
