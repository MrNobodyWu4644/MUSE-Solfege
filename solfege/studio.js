'use strict';
(()=>{
 const icon=(d)=>'<svg class="etch" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>';
 const paths=[
 'M5 18V7m0 9c-5-2-6 5-2 5 1 0 2-1 2-3M21 12V2m0 8c-5-2-6 5-2 5 1 0 2-1 2-3M9 14l7-7m-6 0h6v6',
 'M2 17q4-6 10 0t10 0M2 12q4-6 10 0t10 0M2 7q4-6 10 0t10 0',
 'M3 7h6q3 0 4 5t4 5h4m-3-3 3 3-3 3M3 17h5l2-2m4-6 2-2h5m-3-3 3 3-3 3',
 'M5 21 10 3h4l5 18H5Zm7-7L20 4m-10 13h4M10 8h4',
 'M3 4h14v16H3zM20 6v12M8 14c-3 0-2 4 0 3q1 0 1-2V8l4-1v2l-4 1',
 'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1ZM12 6v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1'
 ];
 const titles=['音程构唱','声部视唱','转调接唱','节奏训练','曲谱库','乐理课堂'];
 const english=['INTERVALS','SIGHT SINGING','MODULATION','RHYTHM','SCORE LIBRARY','MUSIC THEORY'];
 const crumb=document.createElement('div');crumb.className='crumb';$('tabs').after(crumb);
 const buttons=tabs.filter(Boolean);
 buttons.forEach((b,i)=>b.insertAdjacentHTML('afterbegin',icon(paths[i])));
 function section(){
   const i=buttons.findIndex(b=>b.classList.contains('active'));
   if(i<0)return;
   document.body.dataset.section=String(i);
   crumb.innerHTML='<button aria-label="回到首页">首页</button><span>／</span><strong>'+titles[i]+'</strong><small>'+english[i]+'</small>';
   crumb.firstElementChild.onclick=()=>$('homeBack').click();
 }
 new MutationObserver(section).observe($('tabs'),{attributes:true,attributeFilter:['class'],subtree:true});section();
 const settings=document.querySelector('.layout>aside article:first-child');
 settings.classList.add('settings');
 settings.querySelector('h2').insertAdjacentHTML('afterbegin',icon('M3 6h9m5 0h4M3 12h3m5 0h10M3 18h9m5 0h4M12 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0M6 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0M12 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0'));
 const head=document.querySelector('.mic h2');
 head.insertAdjacentHTML('afterbegin',icon('M2 10v4m4-8v12m4-16v20m4-16v12m4-10v8m4-6v4'));
 $('new').innerHTML=icon('M20 9a8.5 8.5 0 1 0 0 6M20 3v6h-6')+'换一题';
 $('halt').innerHTML=icon('M6 6h12v12H6Z')+'停止';
 $('listen').insertAdjacentHTML('afterbegin',icon('M3 17v-5a9 9 0 0 1 18 0v5M3 13h4v7H5a2 2 0 0 1-2-2zM21 13h-4v7h2a2 2 0 0 0 2-2z'));
 $('reference').insertAdjacentHTML('afterbegin',icon('M10 17V3l9 3v4l-9-3M10 17a4 3 0 1 0-8 0 4 3 0 0 0 8 0'));
 $('go').parentNode.classList.add('transport');
 $('title').closest('.row').classList.add('workTitle');
 const sheet=$('score').parentNode;
 const flourish='<svg class="flourish" viewBox="0 0 130 22" aria-hidden="true" fill="none" stroke="currentColor"><path d="M0 11h51c11 0 10-9 3-6-6 4 4 11 11 6 7 5 17-2 11-6-7-3-8 6 3 6h51M35 11q21 0 30 9 9-9 30-9"/><path fill="currentColor" d="M65 1q-6 6 0 10 6-4 0-10"/></svg>';
 sheet.insertAdjacentHTML('afterbegin','<div class="filigree" aria-hidden="true">'+flourish+'</div>');
 $('lesson').querySelector('.paper').insertAdjacentHTML('afterbegin','<div class="filigree" aria-hidden="true"></div>');
 const tempo=$('speed'),speedbar=document.createElement('div');
 tempo.before(speedbar);speedbar.className='speedbar';speedbar.append(tempo);
 for(const n of [-1,1]){
   const btn=document.createElement('button');btn.type='button';btn.textContent=n<0?'−':'+';
   btn.setAttribute('aria-label',n<0?'减慢两拍每分钟':'加快两拍每分钟');
   btn.onclick=e=>{e.preventDefault();tempo.stepUp(n);tempo.dispatchEvent(new Event('input',{bubbles:true}))};
   if(n<0)speedbar.prepend(btn);else speedbar.append(btn);
 }
 function color(){tempo.style.setProperty('--played',100*(tempo.value-tempo.min)/(tempo.max-tempo.min)+'%')}
 tempo.addEventListener('input',color);new MutationObserver(color).observe($('speedText'),{childList:true});color();
 $('status').setAttribute('aria-live','polite');
 const wink=()=>{
   if(matchMedia('(prefers-reduced-motion: reduce)').matches||isPlaying)return;
   sheet.animate([{transform:'translateY(7px)',opacity:.4},{transform:'none',opacity:1}],{duration:400,easing:'cubic-bezier(.22,1,.36,1)'});
 };
 $('new').addEventListener('click',wink);
 for(const id of ['plain','pitched','localTab','cloudTab','nextLesson','prevLesson']){
   $(id).addEventListener('click',()=>{
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
       $(id).closest('article,section').animate([{opacity:.5},{opacity:1}],{duration:300});
   });
 }
 $('library').firstElementChild.classList.add('shelfHero');
 $('library').querySelector('.eyebrow').textContent='SCORE LIBRARY';
 const art=document.createElementNS('http://www.w3.org/2000/svg','svg');
 art.setAttribute('viewBox','0 0 500 140');art.setAttribute('aria-hidden','true');art.setAttribute('class','libraryArt');
 for(let i=0;i<10;i++)art.innerHTML+='<path stroke="'+(i<5?'#c69a5e':'#9678aa')+'" d="M0 '+(55+i*4)+'C160 '+(-60+i*8)+' 310 '+(191-i*10)+' 500 '+(45+i*5)+'" fill="none"/>';
 document.querySelector('.shelfHero').append(art);
 const hint=$('tag');hint.setAttribute('aria-hidden','true');
})();

document.querySelector('main').append($('choirMark'));
