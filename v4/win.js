// หน้าต่างโปรแกรม Trade Replay (pywebview/WebView2): บอกธีมสว่าง/มืดให้แถบหัวหน้าต่างเปลี่ยนสีตาม
// เปิดในเบราว์เซอร์ทั่วไป = ไม่ทำอะไร
(function(){
 var last=null;
 function sync(){if(!window.pywebview||!window.pywebview.api||!window.pywebview.api.theme)return;
  var d=document.documentElement.classList.contains('dk');if(d===last)return;last=d;window.pywebview.api.theme(d)}
 function setup(){document.documentElement.classList.add('wv');sync();
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']})}
 if(window.pywebview&&window.pywebview.api)setup();else window.addEventListener('pywebviewready',setup)})();
