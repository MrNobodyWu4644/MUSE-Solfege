'use strict';
// Both clients use the same Auth API. No password, roster or activation code is persisted.
const ChoirSession=(()=>{
  const {url='',publishableKey=''}=window.choirConfig||{};
  const linked=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(publishableKey);
  const key='muse.choir.v26.'+url,life=14*86400000;
  let session=null,member=null,timer;
  const invalid='登录已失效，或团员资格已停用，请重新登录。';
  const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
  const notify=()=>window.dispatchEvent(new CustomEvent('choir-session',{detail:member}));
  const reset=(remove=true)=>{
    clearTimeout(timer);
    if(remove&&session?.keep&&read()?.id===session.id)try{localStorage.removeItem(key)}catch{}
    session=member=null;notify();
  };
  const store=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>reset(),Math.max(0,session.until-Date.now()));
    if(session.keep)try{localStorage.setItem(key,JSON.stringify(session))}catch{session.keep=false}
  };
  async function http(path,body,token){
    if(!linked)throw Error('尚未连接合唱团服务。');
    const headers={apikey:publishableKey};
    if(token)headers.Authorization='Bearer '+token;
    if(body)headers['Content-Type']='application/json';
    let r;
    try{
      r=await fetch(url+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body),
        cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
    }catch{throw Error('暂时无法连接团谱服务，请检查网络后重试。')}
    if(!r.ok){
      if(r.status===429)throw Error('操作频繁，请稍后再试。');
      if(path.includes('/signup')){
        const info=await r.json().catch(()=>({}));
        if(info.error_code==='email_address_not_authorized'||/sending confirmation|not authorized|send email/i.test(info.msg||''))
          throw Error('团内验证邮件尚未开通或发送失败。请联系名单负责人。');
        throw Error('未能注册。请核对学号、初始码和密码，已注册请切换到学号登录。');
      }
      if(path.endsWith('grant_type=password'))throw Error('无法登录，请核对学号和密码。');
      if(r.status===409)throw Error('记录已存在，请刷新后核对。');
      if(path.includes('refresh_token')&&r.status===400||r.status===401){
        if(!token||session?.token===token)reset();
        throw Error(invalid);
      }
      if(r.status===403)throw Error('当前账号没有这项权限。请刷新后再试。');
      if(r.status===400)throw Error('无法完成，请核对资料、成员状态和权限。');
      throw Error('团谱服务暂时不可用（'+r.status+'）。');
    }
    return r.status===204||r.status===201?null:r.json();
  }
  function tokens(auth){
    if(!auth?.access_token||!auth.refresh_token)throw Error('未获得有效登录，请重新登录。');
    return {token:auth.access_token,refresh:auth.refresh_token,expires:Date.now()+Number(auth.expires_in||3600)*1000};
  }
  const locked=fn=>navigator.locks?navigator.locks.request(key,fn):fn();
  async function request(path,body){
    if(!session||Date.now()>=session.until){reset();throw Error(invalid)}
    const sid=session.id;
    const token=await locked(async()=>{
      if(!session||session.id!==sid)throw Error(invalid);
      if(session.keep){
        const saved=read();
        if(saved?.id!==sid){reset(false);throw Error(invalid)}
        session=saved;
      }
      if(Date.now()>session.expires-60000){
        const auth=await http('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh});
        if(session?.id!==sid)throw Error(invalid);
        Object.assign(session,tokens(auth));store();
      }
      return session.token;
    });
    const result=await http(path,body,token);
    if(session?.id!==sid)throw Error(invalid);
    return result;
  }
  async function profile(){
    const row=await request('/rest/v1/rpc/my_choir_profile',{});
    const limit=Date.parse(row?.valid_until);
    if(!row||!['admin','member'].includes(row.role)||!Number.isFinite(limit)||limit<=Date.now()){
      reset();throw Error(invalid);
    }
    if(session.keep&&read()?.id!==session.id){reset(false);throw Error(invalid)}
    session.until=Math.min(session.until,limit);store();
    member={...row,remember:session.keep,until:session.until};notify();return member;
  }
  async function login(id,password,initial,keep){
    id=id.trim();
    if(!/^[0-9]{5,20}$/.test(id))throw Error('请填写正确的数字学号。');
    const body={email:id+'@shu.edu.cn',password};
    if(initial!==null){
      const code=initial.replace(/[\s-]/g,'').toUpperCase();
      if(!/^[0-9A-F]{20}$/.test(code))throw Error('请完整填写个人初始码。');
      if(password.length<8||new TextEncoder().encode(password).length>72)throw Error('请使用至少 8 个字符且不超过 72 字节的密码。');
      body.data={activation_code:code};
    }
    const auth=await http(initial!==null?'/auth/v1/signup':'/auth/v1/token?grant_type=password',body);
    if(!auth?.access_token&&initial!==null)throw Error('如需邮件确认，请前往学校邮箱完成确认，再用学号登录。未收到邮件请联系名单负责人。');
    const pair=tokens(auth);
    try{localStorage.removeItem(key)}catch{}
    session={...pair,id:crypto.randomUUID(),keep,until:Date.now()+life};
    store();return profile();
  }
  async function restore(){
    if(!linked)return null;
    if(!session)session=read();
    if(!session)return null;
    if(!session.until||session.until<=Date.now()){reset();return null}
    store();return profile();
  }
  async function logout(){
    const old=session;reset();
    if(old)await http('/auth/v1/logout?scope=local',{},old.token).catch(()=>{});
  }
  window.addEventListener('storage',e=>{
    if((e.key===key||e.key===null)&&session?.keep&&read()?.id!==session.id)reset(false);
  });
  window.addEventListener('pageshow',e=>{if(e.persisted&&session)profile().catch(()=>reset(false))});
  return {login,logout,restore,profile,request,linked,get member(){return member},get pending(){return !!session}};
})();
