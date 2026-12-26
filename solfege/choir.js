'use strict';
(()=>{
  const {url='',publishableKey=''}=window.choirConfig||{};
  const linked=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(publishableKey);
  let token='',role='',busy=false;
  const say=text=>$('choirStatus').textContent=text;
  const status=()=>say(role?(role==='admin'?'管理员 · 可从本地曲谱库发布':'团员 · 可下载曲谱到本机'):linked?'使用合唱团分配的账号登录。':'暂未连接团谱服务。');
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
  function choices(){
    const items=Book.localList();
    $('localChoice').replaceChildren(new Option(items.length?'选择一份已核对的曲谱':'请先在本地曲谱中导入',''),...items.map(r=>new Option(r.title,r.id)));
  }
  function view(){
    $('signIn').hidden=!linked||!!role;
    $('memberTools').hidden=!role;
    $('publishScore').hidden=role!=='admin';
    $('notLinked').hidden=linked;
    $('accessLabel').textContent=role==='admin'?'管理员':role?'团员':'仅限成员';
    if(role==='admin')choices();
    status();
  }
  function showCloud(on){
    $('localArea').hidden=$('importScore').hidden=on;
    $('choir').hidden=!on;
    $('localTab').setAttribute('aria-pressed',String(!on));
    $('cloudTab').setAttribute('aria-pressed',String(on));
    if(!on)$('choirPass').value='';
    if(on&&role==='admin')choices();
  }
  $('cloudTab').onclick=()=>showCloud(true);
  $('localTab').onclick=()=>showCloud(false);
  function clear(){
    role=token='';$('choirPass').value=$('choirEmail').value='';
    $('choirList').replaceChildren();$('localChoice').replaceChildren();view();
  }
  async function request(path,body){
    if(!linked)throw Error('团谱服务尚未配置。');
    const headers={apikey:publishableKey};
    if(token)headers.Authorization='Bearer '+token;
    if(body)headers['Content-Type']='application/json';
    const response=await fetch(url+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body),
      cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(35000)});
    if(!response.ok){
      if(path.startsWith('/auth/v1/token'))throw Error('无法登录，请核对邮箱、密码或联系管理员。');
      if([401,403].includes(response.status)){clear();throw Error('会话过期或权限不足，请重新登录。')}
      if(response.status===409)throw Error('这份曲谱已在团谱库中。');
      throw Error('云端请求失败（'+response.status+'），请检查团谱配置或稍后重试。');
    }
    return response.status===204||response.status===201?null:response.json();
  }
  async function task(run){
    if(busy)return;
    busy=true;
    const lock=value=>$('choir').querySelectorAll('button, input, select').forEach(b=>b.disabled=value);
    lock(true);
    try{await run()}
    catch(e){say(e instanceof TypeError||e.name==='TimeoutError'?'暂时无法连接团谱服务，请检查网络后重试。':e.message)}
    finally{busy=false;lock(false)}
  }
  async function download(row,button){
    say('正在下载曲谱…');
    const [file]=await request('/rest/v1/choir_scores?select=xml&id=eq.'+encodeURIComponent(row.id));
    if(!file)throw Error('曲谱不可用，请刷新曲目或核对成员权限。');
    const result=await Book.downloadScore(file.xml,row.title);
    button.textContent='已下载';
    say((result.duplicate?'本地已有':'已下载到本地曲谱')+'《'+result.rec.title+'》。');
  }
  async function refresh(){
    say('正在核对成员身份…');
    const [me]=await request('/rest/v1/choir_members?select=role&limit=1');
    if(!['admin','member'].includes(me?.role)){clear();throw Error('该账号不在团员名单中，请联系管理员。')}
    role=me.role;view();
    $('choirList').replaceChildren();
    const rows=await request('/rest/v1/choir_scores?select=id,title,created_at&order=created_at.desc');
    for(const row of rows){
      const box=el('div',''),info=el('div',''),btn=el('button','下载到本地');
      box.className='row cloudRow';
      info.append(el('strong',row.title),el('p',new Date(row.created_at).toLocaleDateString()+' 发布'));
      btn.onclick=()=>task(()=>download(row,btn));
      box.append(info,btn);$('choirList').append(box);
    }
    if(!rows.length)$('choirList').append(el('p','暂无团谱。'));
  }
  $('signIn').onsubmit=e=>{
    e.preventDefault();
    task(async()=>{
      const email=$('choirEmail').value.trim(),password=$('choirPass').value;
      $('choirPass').value='';say('正在登录…');
      try{
        const session=await request('/auth/v1/token?grant_type=password',{email,password});
        if(!session.access_token)throw Error('登录失败。');
        token=session.access_token;
        await refresh();
      }catch(e){clear();throw e}
    });
  };
  $('leaveChoir').onclick=()=>task(async()=>{
    try{await request('/auth/v1/logout?scope=local',{})}finally{clear()}
  });
  $('reloadChoir').onclick=()=>task(refresh);
  $('publishScore').onsubmit=e=>{
    e.preventDefault();
    if(role!=='admin'||busy||!$('localChoice').value)return;
    const choice=$('localChoice').selectedOptions[0],id=choice.value;
    const box=$('shareConfirm');
    $('shareText').textContent='将《'+choice.text+'》的曲名、MusicXML 谱面及其中的署名等信息分享给全团成员。请确认有权分享。不会上传原始 PDF、录音和练习记录。';
    $('stopShare').onclick=()=>box.close();
    $('yesShare').onclick=()=>{
      box.close();
      task(async()=>{
        const rec=await Book.localScore(id);
        if(!rec||rec.title!==choice.text)throw Error('曲谱已变更，请刷新后重选。');
        if(new TextEncoder().encode(rec.xml).length>8*1024*1024)throw Error('云端单谱上限为 8 MB，请分段导入。');
        say('正在发布…');
        await request('/rest/v1/choir_scores',{id:rec.id,title:rec.title,xml:rec.xml});
        await refresh();say('已发布《'+rec.title+'》，团员可以下载。');
      });
    };
    box.showModal();
  };
  window.addEventListener('pagehide',clear);
  view();
})();
