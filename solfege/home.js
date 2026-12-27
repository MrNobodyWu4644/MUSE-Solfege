'use strict';
(()=>{
  const body=document.body,home=$('home'),main=document.querySelector('main');
  const icons=[
   'M5 18V6m0 8c-5-1-5 6-1 5q1 0 1-2M19 13V2m0 8c-5-1-5 6-1 5q1 0 1-2M9 13l6-6m-5 0h5v5',
   'M2 17q4-6 10 0t10 0M2 12q4-6 10 0t10 0M2 7q4-6 10 0t10 0',
   'M3 7h6q3 0 4 5t4 5h4m-3-3 3 3-3 3M3 17h5l2-2m4-6 2-2h5m-3-3 3 3-3 3',
   'M5 21 10 3h4l5 18H5Zm7-7L20 4m-10 13h4M10 8h4',
   'M3 4h14v16H3zM20 6v12M8 14c-3 0-2 4 0 3q1 0 1-2V8l4-1v2l-4 1',
   'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1ZM12 6v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1'
  ];
  const captions=['听起音，唱出目标音','按首调唱名读谱','在新调中找到主音','练节拍与节奏组合','本地曲谱与云端团谱','从读谱到合唱进阶'];
  const hall=home.querySelector('.hall');
  let drawing='';
  for(let i=0;i<7;i++){
    const r=218-i*5;
    drawing+='<path stroke="#aa773f" opacity="'+(i===0||i===6?.75:.35)+'" stroke-width="'+(i===1?2:.9)+'" d="M'+(250-r)+' 392V246a'+r+' '+r+' 0 1 1 '+2*r+' 0V392"/>';
  }
  for(let j=0;j<2;j++){
    drawing+='<g transform="'+(j?'translate(500,0) scale(-1,1)':'')+'">';
    for(let i=0;i<11;i++){
      const x=20+i*8,y=270+Math.cos(i*.31)*50+i*11;
      drawing+='<path stroke="#6b4986" stroke-opacity=".37" d="M'+x+' 429V'+y+'l3-9 3 9v'+(429-y)+'M'+x+' '+(y+9)+'h6"/>';
    }
    drawing+='<path stroke="#ad7536" d="M23 249H72M26 254H69M35 259H59m-27-19h30l-15-10zM25 391H73M25 396H73"/>';
    drawing+='</g>';
  }
  for(let j=0;j<2;j++)for(let i=0;i<5;i++){
    drawing+='<path class="ribbon" stroke="'+(j?'#573574':'#b57b3b')+'" stroke-width="'+(i===2?1.7:1)+'" opacity=".78" transform="translate(0,'+(i*7)+')" d="'+(j?'M1 371C157 565 305 317 499 462':'M1 440C152 307 294 586 499 370')+'"/>';
  }
  for(const [x,y,s] of [[250,29,12],[69,150,5],[431,150,5],[159,364,6],[339,370,4],[250,491,8],[218,486,3],[282,486,3]]){
    drawing+='<path fill="#b77b38" transform="translate('+x+','+y+') scale('+s+')" d="M-1 0Q0 0 0-1Q0 0 1 0Q0 0 0 1Q0 0-1 0Z"/>';
  }
  hall.innerHTML=drawing;
  tabs.filter(Boolean).forEach((tab,i)=>{
    const btn=document.createElement('button');
    btn.dataset.entry=tab.dataset.mode;btn.style.setProperty('--n',i);
    btn.innerHTML='<i>0'+(i+1)+'</i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i]+'"/></svg><b>'+tab.textContent+'</b><span>'+captions[i]+'</span><svg aria-hidden="true" viewBox="0 0 28 24"><path d="M2 12h23l-7-7m7 7-7 7"/></svg>';
    btn.onclick=()=>{tab.click();tab.focus({preventScroll:true})};
    $('entries').append(btn);
  });
  function cover(on){
    body.classList.toggle('atHome',on);home.hidden=!on;main.hidden=on;
    window.scrollTo(0,0);main.scrollTop=home.scrollTop=0;
  }
  $('homeBack').onclick=()=>{
    stop();micOff();if(manual)setManual(false);
    cover(true);$('coverTitle').focus({preventScroll:true});
  };
  $('tabs').addEventListener('click',e=>{
    if(!e.target.closest('button'))return;
    cover(false);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      main.animate([{opacity:.28,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
  },true);
  cover(true);
})();
