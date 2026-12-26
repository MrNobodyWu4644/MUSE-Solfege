'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const embedded=parent!==window;
  let api=ChoirSession,inner=false;
  if(embedded){
    try{if(parent.ChoirSession){api=parent.ChoirSession;inner=true}}catch{}
  }
  const call=(action,target='',member_name='')=>api.request('/rest/v1/rpc/choir_manage',{action,target,member_name});
  let mode='members',records=[],op=null,busy=false;
  const el=(tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
  $('back').onclick=()=>{
    if(embedded)parent.postMessage('muse-admin-close',location.protocol==='file:'?'*':location.origin);
    else location.replace('./index.html');
  };
  function hide(){
    records=[];op=null;
    $('panel').hidden=true;$('login').hidden=!!api.member;$('logout').hidden=!api.member;
    $('roster').replaceChildren();$('scoresList').replaceChildren();
    $('search').value='';$('summary').textContent='';
    $('issued').close();$('edit').close();$('code').textContent=$('issuedFor').textContent='';
    $('status').textContent=api.member?'管理中心仅对管理员开放，请返回拾谱。':'仅限受邀管理员。';
  }
  async function task(fn){
    if(busy)return;
    const controls=document.querySelectorAll('button:not(#back),select');
    busy=true;controls.forEach(b=>b.disabled=true);
    try{await fn()}
    catch(e){
      if(!api.member||api.member.role!=='admin')hide();
      ($('edit').open?$('opStatus'):$('status')).textContent=e.message;
    }finally{busy=false;controls.forEach(b=>b.disabled=false)}
  }
  function ask(action,row={}){
    const messages={
      publish:['发布团谱','仅向本团成员分享。请确认已核对曲谱、署名、歌词和分享权限。'],
      add:['录入团员','核对学号后保存。系统会生成一枚个人初始码。'],
      rename:['更正姓名','学号和账号不会改变。'],
      reissue:['重新发放初始码','旧码将立即失效，请将新码私下发给本人。'],
      suspend:['停用团员','该成员将不能注册或读取团谱。已下载的副本仍可使用。'],
      enable:['恢复团员','该成员将重新获得访问资格。'],
      withdraw:['下架曲谱','成员将不能再下载此曲谱。可在这里恢复上架。'],
      restore:['重新上架','全团成员将可以下载此曲谱。']
    };
    op={action,row};
    const [title,hint]=messages[action],name=row.title||[row.full_name,row.student_id].filter(Boolean).join(' · ');
    $('editTitle').textContent=title;$('editHint').textContent=(name?name+'。':'')+hint;$('opStatus').textContent='';
    $('number').disabled=$('idBox').hidden=action!=='add';
    $('fullName').disabled=$('nameBox').hidden=!['add','rename','publish'].includes(action);
    $('nameBox').firstChild.nodeValue=action==='publish'?'曲名':'姓名';
    $('fullName').maxLength=action==='publish'?120:80;
    $('number').value='';$('fullName').value=row.full_name||'';
    if(action==='publish')$('editHint').textContent=row.summary+'。'+hint;
    $('edit').showModal();
  }
  const state=r=>!r.active?'已停用':r.registered?'已注册':'待注册';
  function render(){
    const members=mode==='members',list=$(members?'roster':'scoresList');
    $('people').hidden=!members;$('library').hidden=members;
    for(const id of ['members','scores'])$(id).setAttribute('aria-pressed',String(mode===id));
    const keyword=$('search').value.trim(),filter=$('filter').value;
    const rows=members?records.filter(r=>(r.student_id+' '+r.full_name).includes(keyword)&&
      (!filter||filter===state(r)||filter==='管理员'&&r.role==='admin')):records;
    $('summary').textContent='共 '+records.length+' 人　·　当前显示 '+rows.length+' 人';
    list.replaceChildren();
    for(const r of rows){
      const row=el('div','','row record'),title=el('strong',members?r.full_name:r.title);
      title.append(el('small',members?r.student_id:new Date(r.created_at).toLocaleDateString()));
      const actions=el('div','','row actions');
      const add=(action,text)=>{const b=el('button',text);b.onclick=()=>ask(action,r);actions.append(b)};
      row.append(title);
      if(members){
        row.append(el('span',r.role==='admin'?'管理员':'团员','badge'),el('span',state(r),'badge'+(r.active&&r.registered?'':' muted')));
        if(r.role==='member'){
          add('rename','改名');
          if(!r.registered&&r.active)add('reissue','重发初始码');
          add(r.active?'suspend':'enable',r.active?'停用':'恢复');
        }
      }else{
        row.append(el('span',r.withdrawn?'已下架':'已发布','badge'+(r.withdrawn?' muted':'')));
        add(r.withdrawn?'restore':'withdraw',r.withdrawn?'重新上架':'下架');
      }
      row.append(actions);list.append(row);
    }
    if(!rows.length)list.append(el('div',members?'没有匹配的成员。':'暂无团谱。','record'));
  }
  async function load(next=mode){
    const me=await api.profile();
    if(me?.role!=='admin'){hide();return}
    const data=await call(next);
    if(!Array.isArray(data)||api.member?.role!=='admin')throw Error('无法读取管理数据。');
    mode=next;records=data;
    $('login').hidden=true;$('panel').hidden=$('logout').hidden=false;
    $('status').textContent=me.full_name+'　·　管理员';
    render();
  }
  $('credentials').onsubmit=e=>{
    e.preventDefault();task(async()=>{
      const password=$('password').value;$('password').value='';
      await api.login($('sid').value,password,null,$('remember').checked);
      $('credentials').reset();await load();
    });
  };
  $('logout').onclick=()=>task(async()=>{await api.logout();hide()});
  $('members').onclick=()=>task(()=>load('members'));$('scores').onclick=()=>task(()=>load('scores'));
  $('reload').onclick=()=>task(()=>load());$('add').onclick=()=>ask('add');
  $('search').oninput=$('filter').onchange=render;
  $('cancel').onclick=()=>$('edit').close();
  $('uploadButton').onclick=()=>$('file').click();
  $('file').onchange=()=>{
    const file=$('file').files[0];$('file').value='';
    if(!file)return;
    task(async()=>{
      if(file.size>24*1024*1024||!/[.](xml|musicxml|mxl)$/i.test(file.name))throw Error('请选择 24 MB 以内的 MusicXML、XML 或 MXL 文件。');
      const xml=(await Score.unpack(new Uint8Array(await file.arrayBuffer())))
        .replace(/^(<\?xml\s[^?]*encoding\s*=\s*['"])[^'"]+/i,'$1UTF-8');
      const bytes=new TextEncoder().encode(xml);
      if(bytes.length>8*1024*1024)throw Error('云端单谱解压后上限为 8 MB。');
      const data=Score.parse(xml);
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      const id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      const name=(data.title||file.name.replace(/\.[^.]+$/,'')).slice(0,120);
      ask('publish',{id,xml,full_name:name,summary:data.bars.length+' 小节 · '+data.tracks.filter(t=>!t.piano).length+' 个练唱声部 · '+data.issues.length+' 个小节建议核对'});
    });
  };
  $('edit').onclose=()=>{op=null};
  $('operation').onsubmit=e=>{
    e.preventDefault();
    task(async()=>{
      const {action,row}=op,id=row.student_id||row.id||$('number').value.trim(),name=$('fullName').value.trim();
      if(['add','rename','publish'].includes(action)&&!name)throw Error('请填写名称。');
      const result=action==='publish'?await api.request('/rest/v1/choir_scores',{id,title:name,xml:row.xml}):await call(action,id,name);
      $('edit').close();op=null;
      if(result?.code){
        $('issuedFor').textContent=(row.full_name||name)+' · '+id;
        $('code').textContent=result.code;
        $('copyHint').textContent='请单独交给本人。关闭后不再显示，注册成功后失效。';
        $('issued').showModal();
      }
      await load();
    });
  };
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('code').textContent);$('copyHint').textContent='已复制，请私下交给本人，使用后及时清理剪贴板。'}
    catch{$('copyHint').textContent='请选中初始码后手动复制。'}
  };
  $('done').onclick=()=>$('issued').close();
  $('issued').onclose=()=>{$('code').textContent=$('issuedFor').textContent=''};
  const owner=inner?parent:window;
  function check(){if(api.member?.role!=='admin')hide()}
  owner.addEventListener('choir-session',check);
  window.addEventListener('pagehide',()=>{owner.removeEventListener('choir-session',check);hide()});
  window.addEventListener('pageshow',e=>{if(e.persisted){owner.addEventListener('choir-session',check);task(()=>load())}});
  task(async()=>{
    const me=inner?api.member:await api.restore();
    if(me?.role==='admin')await load();else hide();
  });
})();
