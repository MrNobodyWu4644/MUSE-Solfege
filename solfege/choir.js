'use strict';
(()=>{
  const api=ChoirSession,request=api.request;
  const account=$('account');
  let role='',busy=false,creating=false;
  const say=text=>$('choirStatus').textContent=text;
  const status=()=>say(role?(role==='admin'?'管理员 · 可从本地曲谱库发布':'团员 · 可下载曲谱到本机'):api.linked?'登录后可下载团内曲谱。':'暂未连接团谱服务。');
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
  function choices(){
    const items=Book.localList();
    $('localChoice').replaceChildren(new Option(items.length?'选择一份已核对的曲谱':'请先在本地曲谱中导入',''),...items.map(r=>new Option(r.title,r.id)));
  }
  function view(){
    const me=api.member;
    role=me?.role||'';
    $('toLogin').hidden=!!me||!api.linked;
    $('signIn').hidden=!!me||!api.linked;
    $('profile').hidden=$('memberTools').hidden=$('signedDot').hidden=!me;
    $('openAdmin').hidden=$('publishScore').hidden=role!=='admin';
    $('accessLabel').textContent=role==='admin'?'管理员':role?'团员':'仅限成员';
    $('memberName').textContent=me?.full_name||'上海大学Dreamon学生合唱团';
    $('memberType').textContent=me?'上海大学Dreamon学生合唱团':api.linked?'首次使用请创建账号':'暂未连接团谱服务';
    $('memberId').textContent=me?.student_id||'';
    $('campusMail').textContent=me?me.student_id+'@shu.edu.cn':'';
    $('memberRole').textContent=me?$('accessLabel').textContent:'';
    $('sessionInfo').textContent=me?(me.remember?'记住至 '+new Date(me.until).toLocaleString('zh-CN',{hour12:false}):'仅本次使用'):'';
    if(!me){
      $('choirList').replaceChildren();$('localChoice').replaceChildren();
      if($('shareConfirm').open)$('shareConfirm').close();
    }
    if(role!=='admin'&&$('adminWindow').open)$('adminWindow').close();
    status();
  }
  function authMode(create){
    creating=create;
    $('mailPreview').hidden=!creating;$('studentId').oninput();
    $('loginMode').setAttribute('aria-pressed',String(!create));
    $('createMode').setAttribute('aria-pressed',String(create));
    $('initialLabel').hidden=$('initialCode').disabled=$('repeatLabel').hidden=$('repeatPass').disabled=!create;
    $('passLabel').textContent=create?'设置密码':'密码';
    $('choirPass').placeholder=create?'至少 8 个字符':'请输入密码';
    $('choirPass').autocomplete=create?'new-password':'current-password';
    $('submitAuth').textContent=create?'创建账号并登录':'登录';
    $('accountStatus').textContent='';
    clearInputs();
  }
  function clearInputs(){
    for(const k of ['choirPass','repeatPass','initialCode'])$(k).value='';
  }
  function showAccount(){
    if(!account.open){authMode(false);account.showModal()}
    if(api.pending&&!busy)task(()=>api.profile());
  }
  $('studentId').oninput=()=>{
    const id=$('studentId').value.trim();
    $('mailPreview').textContent=/^[0-9]{5,20}$/.test(id)?'校园邮箱　'+id+'@shu.edu.cn':'自动匹配学号对应的校园邮箱，无需另填。';
  };
  $('loginMode').onclick=()=>authMode(false);
  $('createMode').onclick=()=>authMode(true);
  $('myAccount').onclick=$('toLogin').onclick=showAccount;
  $('accountClose').onclick=()=>account.close();
  account.onclose=()=>{clearInputs();$('studentId').value='';$('rememberMe').checked=false};
  $('goCloud').onclick=()=>{account.close();tabs[5].click();showCloud(true)};
  window.ChoirSession=api;
  $('openAdmin').onclick=()=>{
    if(api.member?.role!=='admin')return;
    account.close();stop();
    $('adminFrame').src='admin.html';$('adminWindow').showModal();
  };
  $('adminWindow').onclose=()=>{
    $('adminFrame').removeAttribute('src');
    if(!$('choir').hidden&&role)task(refresh);
  };
  window.addEventListener('message',e=>{
    if(e.source===$('adminFrame').contentWindow&&(e.origin===location.origin||location.protocol==='file:')&&e.data==='muse-admin-close')$('adminWindow').close();
  });
  window.addEventListener('choir-session',view);
  function showCloud(on){
    $('localArea').hidden=$('importScore').hidden=on;
    $('choir').hidden=!on;
    $('localTab').setAttribute('aria-pressed',String(!on));
    $('cloudTab').setAttribute('aria-pressed',String(on));
    if(on&&api.pending&&!busy)task(refresh);
  }
  $('cloudTab').onclick=()=>showCloud(true);
  $('localTab').onclick=()=>showCloud(false);
  async function task(run){
    if(busy)return;
    busy=true;
    const lock=value=>document.querySelectorAll('#choir button,#choir select,#signIn button,#profile button').forEach(b=>b.disabled=value);
    lock(true);
    try{await run()}
    catch(e){say(e.message);$('accountStatus').textContent=e.message}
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
    await api.profile();
    if(role==='admin')choices();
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
      const password=$('choirPass').value,initial=creating?$('initialCode').value:null;
      if(creating&&password!==$('repeatPass').value)throw Error('两次输入的密码不一致。');
      $('accountStatus').textContent=creating?'正在验证初始码…':'正在登录…';
      const keep=$('rememberMe').checked;
      const me=await api.login($('studentId').value,password,initial,keep);
      clearInputs();
      $('accountStatus').textContent=keep&&!me.remember?'本机禁用存储，登录仅本次有效。':creating?'账号已创建，初始码已失效。':'登录成功。';
      if(!$('choir').hidden)await refresh();
    });
  };
  $('leaveChoir').onclick=$('signOut').onclick=()=>task(async()=>{
    authMode(false);$('studentId').value='';$('rememberMe').checked=false;
    await api.logout();$('accountStatus').textContent='已退出本机登录。';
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
  view();
  if(api.linked)task(async()=>{if(await api.restore()&&!$('choir').hidden)await refresh()});
})();
