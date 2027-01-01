'use strict';
// No HTTP, URL, clipboard or analytics transport. Only the selected file / live QR is read.
const LedgerStore=(()=>{
  const utf8=new TextEncoder(),decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
  const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
  const fail=message=>{throw new Error(message)};
  const stamp=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,19).replace('T',' ');
  let db,revision=null,raw='';
  const protect={name:'AES-GCM',length:256};
  const parameters=iv=>({name:'AES-GCM',additionalData:utf8.encode('Hanoon.Home.1'),iv});
  const conflict='다른 화면에서 먼저 저장했어요. 새로고침한 뒤 다시 확인해 주세요.';
  function open(){
    if(!window.isSecureContext||!window.crypto?.subtle||!window.indexedDB)fail('Safari에서 보안 연결로 다시 열어 주세요.');
    if(db)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('hanoon-home-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('safe');
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('열려 있는 다른 가계부 창을 닫아 주세요.'));
      request.onsuccess=()=>{
        const connection=db=request.result;
        connection.onversionchange=()=>{connection.close();if(db===connection)db=null};
        connection.onclose=()=>{if(db===connection)db=null};
        resolve();
      };
    });
  }
  function load(){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('safe'),s=tx.objectStore('safe');
      const key=s.get('device'),now=s.get('now'),prior=s.get('prior');
      tx.oncomplete=()=>resolve({key:key.result,now:now.result,prior:prior.result});
      tx.onabort=()=>reject(tx.error);
    });
  }
  const unpack=async(record,key)=>decode(await crypto.subtle.decrypt(parameters(record.iv),key,record.box));
  function command(text,c,at=stamp()){
    const r=JSON.parse(runBook(text,JSON.stringify(c),at));
    if(r.error)fail(r.error);
    return r;
  }
  async function save(next,restore=false){
    const old=await load();
    if((old.now?.id??null)!==revision)fail(conflict);
    if(!old.key&&(old.now||old.prior))fail('저장 키를 찾지 못했어요. 백업을 확인해 주세요.');
    const key=old.key||await crypto.subtle.generateKey(protect,false,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12)),id=crypto.randomUUID();
    const box=await crypto.subtle.encrypt(parameters(iv),key,utf8.encode(next));
    const record={id,iv,box};
    if(await unpack(record,key)!==next)fail('내용을 암호화하지 못했어요.');
    const expected=revision;
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('safe','readwrite'),s=tx.objectStore('safe'),check=s.get('now');
      let stale=false;
      check.onsuccess=()=>{
        if((check.result?.id??null)!==expected){stale=true;tx.abort();return}
        if(!old.key)s.add(key,'device');
        if(old.now&&!restore)s.put(old.now,'prior');
        s.put(record,'now');
      };
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(stale?Error(conflict):tx.error||Error('저장 공간을 확인해 주세요.'));
    });
    const check=await load();
    if(check.now?.id!==id)fail(conflict);
    if(await unpack(check.now,check.key)!==next)fail('저장본을 검증하지 못했어요. 다시 열어 확인해 주세요.');
    raw=next;revision=id;
  }
  async function read(month,restore=false){
    await open();
    const local=await load(), c={op:'read',month};
    let data='';
    try{
      if(local.now)data=await unpack(local.now,local.key);
      else if(local.prior||local.key)fail('missing');
      const snapshot=command(data,c);
      revision=local.now?.id??null;raw=data;
      return snapshot;
    }catch{
      if(!restore||!local.prior)fail('장부를 열 수 없어요. 기존 저장본을 보존했어요. 직전 저장본을 확인해 주세요.');
      const prior=await unpack(local.prior,local.key),snapshot=command(prior,c);
      revision=local.now?.id??null;
      await save(prior,true);
      return snapshot;
    }
  }
  // Keep web-only deduplication metadata alongside the portable review inbox.
  // A cancelled or partial backup import must not mark missing notices as read.
  async function run(c){
    await open();
    const result=command(raw,c);
    if(c.op==='backup'){
      if(((await load()).now?.id??null)!==revision)fail(conflict);
      const backup=JSON.parse(result.result);
      backup.review4.received=raw?JSON.parse(raw).received||[]:[];
      result.result=JSON.stringify(backup);
    }else if(c.op==='stage'&&c.kind==='backup'){
      const input=JSON.parse(c.text.replace(/^\uFEFF/,''));
      const received=(input.db||input).review4?.received;
      if(received!==undefined){
        if(!Array.isArray(received)||received.some(v=>typeof v!=='string'||!/^([a-f0-9]{64}):[1-9]\d{0,4}$/.test(v)))fail('알림 처리 기록이 손상됐어요. 원본 백업을 확인하세요.');
        const state=JSON.parse(result.raw);
        state.draft.received=received;
        result.raw=JSON.stringify(state);
      }
    }else if(c.op==='apply'){
      const draft=JSON.parse(raw).draft;
      if(draft.received?.length&&draft.items.every(i=>i.selected)){
        const state=JSON.parse(result.raw);
        state.received=[...new Set([...(state.received||[]),...draft.received])];
        result.raw=JSON.stringify(state);
      }
    }
    if(result.raw)await save(result.raw);
    return result;
  }
  // The automation wraps the existing source and text in a timestamped block.
  // A missing delimiter or corrupt date cannot silently post a transaction today.
  function blocks(text){
    if(text.length>3000000)fail('알림 파일을 300만 자 이하로 나누어 주세요.');
    const entries=[];
    let body=null,at;
    const invalid=()=>fail('알림 형식을 확인해 주세요. 첫 줄은 #가계부와 날짜·시각, 마지막 줄은 #끝이에요. 이번 파일은 반영하지 않았어요.');
    for(const line of text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n')){
      if(!body&&!line.trim())continue;
      if(line.trim().startsWith('#가계부')){
        if(body)invalid();
        const match=line.trim().match(/^#가계부\s+(20\d\d-\d\d-\d\d)[ T]([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/);
        if(!match||!Book.validDate(match[1])||match[1]>stamp().slice(0,10))invalid();
        at=match[1]+' '+match.slice(2).join(':');body=[];
      }else if(!body)invalid();
      else if(line.trim()==='#끝'){
        const text=body.join('\n').trim();
        if(!/^(자동통장|자동신한|자동BC)(?:\n|$)/.test(text))invalid();
        entries.push({at,text});body=null;
      }else body.push(line);
    }
    if(body||!entries.length)invalid();
    if(entries.length>10000)fail('알림을 1만 건 이하로 나누어 주세요.');
    return entries;
  }
  async function notices(text,month){
    await open();
    const records=blocks(text),state=raw?validate(JSON.parse(raw)):emptyState();
    const seen=new Set(state.received||[]),repeats=new Map();
    const counts={'저장 완료':0,'검토 대기':0,'미인식':0,'연결 확인':0};
    let fresh=0;
    for(const {at,text} of records){
      const key=await hash(utf8.encode(at+'\n'+text));
      const n=(repeats.get(key)||0)+1;repeats.set(key,n);
      const fingerprint=key+':'+n;
      if(seen.has(fingerprint))continue;
      seen.add(fingerprint);fresh++;
      const status=notice(state,text,at,utf8.encode(text).length>8192);
      counts[status]++;
    }
    if(fresh){
      state.received=[...seen];state.version++;refreshDraft(state);validate(state);
    }
    const next=fresh?JSON.stringify(state):raw;
    const result=command(next,{op:'read',month});
    if(fresh)await save(next);
    result.message=fresh?Object.entries(counts).filter(([,count])=>count).map(([name,count])=>name+' '+count+'건').join(' · '):'이미 확인한 알림이에요. 추가 0건';
    result.message+=' · 장부 '+amountText(result.view.summary.balance);
    return result;
  }
  // Frames never enter navigation, request parameters, persistent storage or logs.
  function scanner(){
    let ref='',total=0;
    const pieces=new Map();
    return async value=>{
      const m=value.match(/^HWB1:([a-f0-9]{16}):(\d{1,2}):(\d{1,2}):([A-Za-z0-9+/]{1,440}={0,2})$/);
      if(!m)fail('PC 도우미의 ‘홈 화면판 장부 QR 보기’를 선택해 주세요.');
      const [,token,number,size,b64]=m;
      if(+size<2||+size>30||+number<1||+number>+size||ref&&(ref!==token||total!==+size))fail('다른 장부 QR이에요. 닫고 다시 스캔하세요.');
      ref=token;total=+size;
      pieces.set(+number,atob(b64));
      if(pieces.size<total)return {count:pieces.size,total};
      const data=Uint8Array.from(Array.from({length:total},(_,i)=>pieces.get(i+1)).join(''),c=>c.charCodeAt(0));
      if((await hash(data)).slice(0,16)!==ref)fail('QR이 손상됐어요. 다시 스캔해 주세요.');
      const key=await crypto.subtle.importKey('raw',data.slice(0,32),protect,false,['decrypt']);
      const compressed=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(32,44),additionalData:utf8.encode('Hanoon.Optical.1')},key,data.slice(44));
      const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
      const chunks=[];
      for(let length=0;;){
        const {value,done}=await reader.read();
        if(done)break;
        length+=value.length;
        if(length>1024*1024){await reader.cancel();fail('장부 QR의 크기를 확인해 주세요.')}
        chunks.push(value);
      }
      const text=decode(await new Blob(chunks).arrayBuffer());
      const db=Book.checked(JSON.parse(text));
      if(!Book.validRepair(db.rows.slice(-6)))fail('장부의 월 마감과 날짜를 확인해 주세요.');
      pieces.clear();
      return {count:total,total,text};
    };
  }
  return {read,run,notices,scanner,stamp,blocks};
})();
