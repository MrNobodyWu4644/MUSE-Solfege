'use strict';
if (window.chrome?.webview && location.hostname==='muse-solfege.example') {
  const host=window.chrome.webview;
  $('sourceCode').onclick=e=>{e.preventDefault();host.postMessage('source')};
  document.body.classList.add('desktop');
  const bar=document.querySelector('header'),topRow=bar.querySelector('.top');
  const controls=document.createElement('div');controls.className='windowControls';
  for(const [cmd,label,d] of [['min','最小化','M2 8H14'],['max','最大化','M2.5 2.5H13.5V13.5H2.5Z'],['close','关闭','M3 3L13 13M3 13L13 3']]){
    const btn=document.createElement('button');btn.title=label;btn.id='win'+cmd;
    btn.setAttribute('aria-label',label);
    btn.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" stroke="currentColor" stroke-width="1.25" fill="none"><path d="'+d+'"/></svg>';
    btn.onclick=()=>host.postMessage(cmd);controls.append(btn);
  }
  topRow.append(controls);
  bar.addEventListener('mousedown',e=>{
    if(!e.button&&!e.target.closest('button')){e.preventDefault();host.postMessage('drag')}
  });
  host.addEventListener('message',e=>{
    if(e.data!=='max'&&e.data!=='normal')return;
    const max=e.data==='max',btn=document.querySelector('#winmax');
    document.body.classList.toggle('maximized',max);
    btn.title=max?'还原':'最大化';btn.setAttribute('aria-label',btn.title);
    btn.querySelector('path').setAttribute('d',max?'M5 4V1.5H14.5V11H12M1.5 5H11V14.5H1.5Z':'M2.5 2.5H13.5V13.5H2.5Z')
  });
  ['w','e','n','nw','ne','s','sw','se'].forEach((dir,i)=>{
    const edge=document.createElement('div');edge.className='resizeZone';
    for(const c of dir)edge.style[({w:'left',e:'right',n:'top',s:'bottom'})[c]]='0';
    edge.style.width=dir.length===2?'9px':i<2?'5px':'100%';
    edge.style.height=dir.length===2?'9px':i<2?'100%':'5px';
    edge.style.cursor=dir+'-resize';
    edge.onmousedown=e=>{if(!e.button){e.preventDefault();host.postMessage('edge:'+(i+1))}};
    document.body.append(edge);
  });
}

