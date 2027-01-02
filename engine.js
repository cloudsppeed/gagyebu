// All commands run against the latest verified snapshot inside the app's single writer.
// The only executable code is bundled with the app. Incoming text is always data.
const Book = makeLedger();
const sourcesByHeader = {'자동통장':'bank','자동BC':'bc','자동신한':'shinhan'};
const noticeHeader = header => header.trim()==='자동국민'?'자동통장':header.trim();
const need = (ok, message='저장 형식이 올바르지 않아요. 백업 파일을 확인해 주세요.') => {
  if (!ok) throw new Error(message);
};
const monthOf = day => day.slice(0,7);
const isMonth = m => Book.validDate(m) && m.length===7;
const rowFields = r => ({id:r.id,source:r.source,date:r.date,time:r.time||'',name:r.name,amount:r.amount,cat:r.cat,
  overseas:r.overseas,bcIds:r.bcIds,fee:r.fee});
const same = (a,b) => JSON.stringify(rowFields(a))===JSON.stringify(rowFields(b));
const amountText = n => n===null ? '시작 잔액 미설정' : String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원';
const stop = message => { throw new Error(message) };
const duplicateMsg = '같은 날짜와 금액의 거래가 있어요. 거래 내역에서 별도 건인지 확인해 주세요.';
const emptyState = () => ({schema:1,version:0,db:Book.blank(),waiting:[],events:[],missed:0,draft:null,notify:false});
function checkReceived(keys){
  need(Array.isArray(keys)&&keys.every(v=>typeof v==='string'&&/^[a-f0-9]{64}:[1-9]\d{0,4}$/.test(v)),
    '알림 처리 기록이 손상됐어요. 원본 백업을 확인하세요.');
}
function validate(state) {
  need(state.schema===1 && Number.isSafeInteger(state.version) && state.version>=0 && typeof state.notify==='boolean');
  state.db=Book.checked(state.db);
  if(state.received!==undefined)checkReceived(state.received);
  need(Number.isSafeInteger(state.missed) && state.missed>=0 && Array.isArray(state.events) && Array.isArray(state.waiting));
  const ids=new Set(state.db.rows.map(t=>t.id));
  for(const r of state.waiting){
    need(Book.validRow(r)&&!r.bcIds&&!ids.has(r.id)&&typeof r.warn==='string');ids.add(r.id);
  }
  if(state.draft){
    if(state.draft.received!==undefined)checkReceived(state.draft.received);
    need(typeof state.draft.id==='string' && Array.isArray(state.draft.items));
    for(const item of state.draft.items) need(Book.validRow(item.row)&&typeof item.selected==='boolean');
    if(state.draft.settings)Book.checked({...state.draft.settings,rows:[]});
  }
  return state;
}
function sourceOf(header){
  const name=noticeHeader(header);
  return Object.hasOwn(sourcesByHeader,name)?sourcesByHeader[name]:'unknown';
}
// Only entries from the same source, month and signed amount can collide.
// Index before previewing large imports, including on the background write path.
function indexRows(rows){
  const buckets=new Map();
  const key=t=>`${t.source}|${monthOf(t.date)}|${t.amount}`;
  const add=t=>{const k=key(t);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(t)};
  rows.forEach(add);
  return {add,has:t=>Book.duplicate(buckets.get(key(t))||[],t)};
}
function notice(state,text,at,oversized=false){
  const [header,...fields]=text.trim().replace(/\r\n?/g,'\n').split('\n');
  const source=sourceOf(header), body=fields.join('\n').trim(), day=at.slice(0,10);
  const event={id:Book.uid(),at,source,status:'미인식',detail:'첫 줄은 자동통장(자동국민), 자동BC 또는 자동신한이에요.'};
  if(oversized)event.detail='알림이 너무 길어 거래 내역에서 확인이 필요해요.';
  else if(source==='shinhan'&&/광고|수신\s*거부|월간\s*리포트/.test(body)){
    if(/승인|취소|환불|결제\s*완료|사용\s*완료/.test(body))event.detail='안내 문구와 거래 문구가 함께 있어요. 실제 승인·취소 내역을 확인하세요.';
    else{event.status='안내 제외';event.detail='광고·월간 리포트 안내예요. 소비에 넣지 않았어요.'}
  }else if(source!=='unknown'){
    const parsed=Book.parse(body,source,day,state.db.rules,true), t=parsed.rows[0];
    if(body==='연결확인'){
      event.status='연결 확인';event.detail='가계부까지 도착했어요. 거래는 추가하지 않았어요.';
    }else if(!t || parsed.skipped || parsed.rows.length!==1){
      event.detail=!body?(source==='bc'?'본문이 비어 있어요. 같은 시각의 BC 문자를 확인하세요. 반복되면 단축어에서 메시지의 ‘콘텐츠’를 확인하세요.':'본문이 비어 있어요. 단축어의 알림 제목·부제·본문 변수를 확인하세요.'):source==='bank'?Book.bankHint(body):
        parsed.overseas?'해외 승인·취소의 원화 금액을 확인하세요. 외화는 최종 청구액을 원 단위로 직접 기록하세요.':'승인·취소와 한 건의 금액을 확인하세요.';
    }else{
      const warning = t.date>day||t.date.length!==10 ? '거래 날짜 확인' : t.warn ||
        (/정산예시|잔액|인증|거절|포인트|충전|한도|이벤트|금리|혜택|카드발급|예약|요청|부탁|예정|입금하세요|하시면|드립니다|해\s*주세|하시기|바랍니다|하면|드려요|필요합니다/.test(t.name)?'완료된 거래인지 확인':'') ||
        (Book.duplicate(state.db.rows,t)||Book.duplicate(state.waiting,t)?'중복 후보':'');
      event.rowID=t.id;
      if(warning){
        state.waiting.unshift({...rowFields(t),warn:warning});
        event.status='검토 대기';event.detail=warning+' · 미반영';
      }else{
        state.db.rows.push(rowFields(t));event.status='저장 완료';
        const m=monthOf(t.date), s=Book.summary(state.db,m);
        event.detail=source==='bank'?(s.balance===null?'거래 저장 · 시작 잔액 필요':'통장 반영 · '+amountText(s.balance)):
          parsed.overseas?'해외 원화 거래 · 문자 금액 기준이에요. 수수료는 국민은행 카드 대금에서 승인을 연결하세요.':'카드 내역 반영 · 국민은행 별도';
        if(source==='bank' && parsed.after!==undefined){
          event.after=parsed.after;event.balance=s.balance;
          if(s.balance!==null)event.detail+=parsed.after===s.balance?' · 잔액 일치':' · 잔액 차이 확인';
        }
        if(parsed.inferredTransfer)event.detail+=' · 내 계좌 이동으로 추정했어요. 다른 용도라면 거래를 눌러 분류를 바꾸세요.';
      }
    }
  }
  if(event.status==='미인식')state.missed++;
  state.events.unshift(event);state.events.length=Math.min(90,state.events.length);
  return event.status;
}
// Shortcuts appends a complete, dated block per notification. Validate the entire
// snapshot before posting anything, including when a writer is still appending.
function noticeBlocks(text,day){
  need(text.length<=3000000,'알림 파일을 300만 자 이하로 나누어 주세요.');
  const entries=[];
  let body=null,at,lineNumber=0,start=0;
  const invalid=(line,reason)=>{
    const error=Error(`알림 파일 ${line}번째 줄 · ${reason} 이번 파일은 반영하지 않았어요.`);
    error.name='NoticeFormatError';throw error;
  };
  for(const line of text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n')){
    lineNumber++;
    if(!body&&!line.trim())continue;
    if(line.trim().startsWith('#가계부')){
      if(body)invalid(start,'여기서 시작한 알림에 #끝이 없어요.');
      const match=line.trim().match(/^#가계부\s+(20\d\d-\d\d-\d\d)[ T]([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/);
      if(!match||!Book.validDate(match[1]))invalid(lineNumber,'#가계부 뒤의 날짜와 시각을 확인하세요.');
      if(match[1]>day)invalid(lineNumber,'오늘보다 늦은 날짜예요. 아이폰 날짜를 확인하세요.');
      start=lineNumber;
      at=match[1]+' '+match.slice(2).join(':');body=[];
    }else if(!body)invalid(lineNumber,'#가계부로 시작하는 알림.txt를 선택하세요.');
    else if(line.trim()==='#끝'){
      const first=body.findIndex(v=>v.trim());
      if(first<0||sourceOf(body[first])==='unknown')invalid(start+1+Math.max(0,first),'출처는 자동통장(자동국민), 자동신한, 자동BC 중 하나예요.');
      // Canonicalize only the source, before both WebCrypto and CryptoKit.
      // Keep empty fields and the rest of the message byte-for-byte for replay.
      body[first]=noticeHeader(body[first]);
      entries.push({at,text:body.join('\n').trim()});body=null;
      need(entries.length<=10000,'알림을 1만 건 이하로 나누어 주세요.');
    }else body.push(line);
  }
  if(body)invalid(start,'마지막 알림에 #끝이 없어요. 저장이 끝난 뒤 다시 선택하세요.');
  if(!entries.length)invalid(1,'알림이 비어 있어요. 알림.txt를 확인하세요.');
  return entries;
}
// Same fingerprint on both devices: SHA-256(UTF-8(timestamp + LF + body))
// plus the occurrence number, even when two notifications share a second.
function postNotices(state,entries){
  const seen=new Set(state.received||[]),repeats=new Map();
  const counts={'저장 완료':0,'검토 대기':0,'미인식':0,'안내 제외':0,'연결 확인':0};
  let fresh=0;
  for(const {at,text,signature} of entries){
    // WebCrypto runs asynchronously before this command; JavaScriptCore uses CryptoKit.
    const {key,bytes}=signature||globalThis.noticeSignature(at,text);
    need(/^[a-f0-9]{64}$/.test(key)&&Number.isSafeInteger(bytes)&&bytes>=0);
    const n=(repeats.get(key)||0)+1;repeats.set(key,n);
    const fingerprint=key+':'+n;
    if(seen.has(fingerprint))continue;
    seen.add(fingerprint);fresh++;
    counts[notice(state,text,at,bytes>8192)]++;
  }
  if(!fresh)return '';
  state.received=[...seen];
  return Object.entries(counts).filter(([,count])=>count).map(([name,count])=>name+' '+count+'건').join(' · ');
}
function backup(input){
  const source=input.db||input, db=Book.checked(source), pending=source.review4 || input.pending || {};
  const waiting=pending.rows??[], missed=pending.missed??0;
  need(Array.isArray(waiting)&&waiting.every(r=>Book.validRow(r)&&!r.bcIds)&&Number.isSafeInteger(missed)&&missed>=0);
  return {rows:db.rows,waiting,missed,received:pending.received,settings:{format:'hanoon-1',months:db.months,rules:db.rules,reference:db.reference}};
}
function makeDraft(state,cmd,day){
  need(!state.draft,'먼저 검토 중인 가져오기를 저장하거나 비워 주세요.');
  const db=state.db, isFile=['backup','seed'].includes(cmd.kind);
  let incoming,skipped=0;
  if(isFile){
    try{incoming=backup(JSON.parse(cmd.text.replace(/^\uFEFF/,'')))}catch{stop('장부가 아니거나 일부 값이 손상됐어요. 원본 JSON을 확인해 주세요.')}
  }else{
    const src=cmd.source;
    need(Object.hasOwn(Book.sources,src));
    need(cmd.text.length<=250000,'표나 텍스트를 25만 자 이내로 나누어 주세요.');
    const single=Book.parse(cmd.text,src,day,db.rules,true);
    const parsed=single.rows.length===1?single:Book.parse(cmd.text,src,day,db.rules,false);
    if(parsed.undated&&parsed.rows.length)parsed.rows[0].warn||='거래 날짜 확인';
    incoming={rows:parsed.rows,waiting:[],missed:0};skipped=parsed.skipped;
    if(parsed.overseas)need(incoming.rows.length,'해외 승인·취소 문자 한 건과 KRW 금액을 확인해 주세요. 외화는 최종 청구액을 원 단위로 직접 기록하세요.');
    need(incoming.rows.length,'읽을 거래가 없어요. 날짜·거래처·금액이나 입출금 방향을 확인해 주세요.');
  }
  const draft={id:Book.uid(),kind:cmd.kind,items:[],matched:0,skipped,missed:incoming.missed,settings:incoming.settings};
  if(cmd.kind==='backup'&&incoming.received!==undefined){
    checkReceived(incoming.received);draft.received=incoming.received;
  }
  const existing=[...db.rows,...state.waiting], ids=new Map(existing.map(t=>[t.id,t]));
  // Reconcile the closing credits and the next month's debits even when they
  // occur under different receipt IDs. Never infer ownership just from a name.
  const closing=cmd.kind==='seed'?incoming.rows.slice(-6):[];
  const plan=closing.length===6 && closing.every(Book.validRow) ? Book.planRepair(db,closing,state.waiting):null;
  if(plan)draft.carry=plan.following;
  const seen=indexRows(existing);
  for(const [queue,rows] of [[false,incoming.rows],[true,incoming.waiting]]){
    for(const original of rows){
      const row=rowFields(original), known=ids.get(row.id);
      if(known){draft.matched++;if(!same(known,row))draft.edited=(draft.edited||0)+1;continue}
      let warn=queue?'이전 대기함':isFile?'':original.warn||'', link;
      if(plan&&closing.includes(original)){
        link=plan.links.find(v=>v.debit.id===row.id);
        const match=plan.additions.find(v=>v.amount===row.amount);
        if(link)warn=link.label+' 후보 · 선택하면 기존 거래에 연결';
        else if(plan.conflicts.includes(original))warn='기존 거래와 겹칠 수 있어요';
        else if(!match){draft.matched++;continue}
        else if(match.id!==row.id){
          const candidate=state.waiting.find(t=>t.id===match.id);
          link={candidate,linked:match,posted:false};warn='대기 거래 연결';
        }
      }else if(!warn && seen.has(row))warn='중복 후보';
      if(!isFile&&row.date>day)warn='거래 날짜 확인';
      const item={row:link?rowFields(link.linked):row,warn,selected:queue||!warn,queue};
      if(link){item.link=rowFields(link.candidate);item.posted=link.posted}
      draft.items.push(item);if(!isFile)seen.add(row);ids.set(row.id,row);
    }
  }
  // The option belongs to this import only; a manual opening is never reset implicitly.
  if(!draft.carry && incoming.rows.some(t=>t.source==='bank')){
    const candidate=Book.shift(incoming.rows.filter(t=>t.source==='bank').map(t=>monthOf(t.date)).sort()[0],1);
    if(db.months[candidate]?.open!==undefined)draft.carry=candidate;
  }
  state.draft=draft;
}
function mergeSettings(db,settings){
  if(!settings)return;
  for(const [m,v] of Object.entries(settings.months)){
    const old=db.months[m]||{};
    db.months[m]={...v,...old};
    if(old.hold!==undefined)db.months[m].included=old.included||[];
  }
  db.reference={...settings.reference,...db.reference};
  for(const r of settings.rules)if(!db.rules.some(x=>x.name===r.name&&x.type===r.type))db.rules.push(r);
}
function applyDraft(state,auto){
  const {db,draft}=state;
  need(draft,'먼저 가져올 장부를 골라 주세요.');
  let added=0,linked=0,queued=0;
  mergeSettings(db,draft.settings);
  const existing=[...db.rows,...state.waiting];
  const ids=new Set(existing.map(t=>t.id)), seen=indexRows(existing);
  for(const item of draft.items.filter(item=>item.selected)){
    const t=item.row;
    if(item.link){
      const list=item.posted?db.rows:state.waiting;
      const i=list.findIndex(r=>r.id===item.link.id && same(r,item.link));
      need(i>=0,'연결할 거래가 바뀌었어요. 다시 가져와 주세요.');
      if(item.posted){list[i]=t;linked++;continue}
      list.splice(i,1);linked++;
    }else{
      need(!ids.has(t.id),'이미 있는 거래예요. 해당 항목을 해제해 주세요.');
      if(!item.warn)need(!seen.has(t),'새로 들어온 알림과 겹쳐요. 중복 후보를 확인하세요.');
    }
    if(item.queue){state.waiting.push({...t,warn:item.warn});queued++}
    else{db.rows.push(t);added++}
  }
  if(auto&&draft.carry){
    need(db.months[draft.carry]?.open!==undefined && Book.summary(db,Book.shift(draft.carry,-1)).balance!==null,'이월할 전달 잔액이 없어요.');
    delete db.months[draft.carry].open;
  }
  // A cancelled or partial restore must not consume notifications for omitted rows.
  if(draft.received?.length&&draft.items.every(i=>i.selected)){
    state.received=[...new Set([...(state.received||[]),...draft.received])];
  }
  state.missed=Math.max(state.missed,draft.missed);state.draft=null;
  return `거래 ${added}건 추가`+(linked?` · ${linked}건 연결`:'')+(queued?` · ${queued}건 대기`:'')+(auto?' · 자동 이월':'');
}
function refreshDraft(state){
  if(!state.draft)return;
  const seen=indexRows([...state.db.rows,...state.waiting]);
  for(const item of state.draft.items){
    if(!item.warn && seen.has(item.row)){
      item.warn='중복 후보 · 새 거래 도착';item.selected=false;
    }
  }
}
// Category colours stay with the purpose even when the ranking changes next month.
const spendingColors={
  '음식 및 음료':0x138073,'도서 구입':0x416bc3,'급식비(추정)':0x628439,'기타 학교 납부금':0x977242,
  '지자체 납부금':0x60568b,'기름값':0x995d40,'교통·시설':0x326ab0,'선물':0xa44883,
  '게임·상품권':0x7452b7,'생활·차량용품':0x2a7d9c,'의료·미용':0xc44767,'구독료':0x6775a6,
  '통신비':0x226f59,'보험료':0x875181,'문화·여가':0xb34447,'쇼핑':0x994fb0,
  '기타 소비':0x576e91,'미분류':0x68767e,'회비':0xb45f17,[Book.feeLabel]:0x46624c,
};
function spendingBreakdown(s){
  const items=[...s.cards,...s.spend.map(t=>({...t,display:Book.categoryLabel(t),amount:-t.amount}))];
  const grouped=Book.group(items,t=>t.display||Book.categoryLabel(t));
  // Offset cancellations within their category first. A net credit from a
  // previous month's purchase reduces net spend, but has no positive sector.
  const chartTotal=grouped.reduce((n,g)=>n+Math.max(0,g.total),0);
  const groups=grouped.map(({label:name,total})=>{
    const pct=total>0?Math.round(1000*total/chartTotal)/10:0;
    const share=total<=0?'':!pct?'<0.1%':pct===100&&total<chartTotal?'>99.9%':pct+'%';
    return {name,total,share,tint:spendingColors[name]??spendingColors['미분류']};
  });
  return {chartTotal,groups};
}
function monthly(db,m){
  const s=Book.summary(db,m), sum=Book.sum;
  return {month:m,opening:s.opening,balance:s.balance,fixed:db.months[m]?.open!==undefined,
    limit:s.limit,hold:s.hold,bc:sum(s.bc),mom:sum(s.mom),remaining:s.remaining,
    shinhan:s.shinhanUsed,goal:s.shinhanGoal,left:s.shinhanLeft,bank:s.bank.length,
    income:sum(s.ins),debit:-sum(s.outs),saving:-sum(s.saves),payment:-sum(s.paid),fees:s.fees,
    sent:-sum(s.sends),spend:sum(s.cards)-sum(s.spend),transfer:-sum(s.outs.filter(r=>r.cat==='계좌 이동')),
    transferIn:sum(s.ins.filter(r=>r.cat==='계좌 이동')),...spendingBreakdown(s),
    canCarry:Book.summary(db,Book.shift(m,-1)).balance!==null};
}
function draftView(state,month){
  const d=state.draft;
  if(!d)return null;
  const preview=JSON.parse(JSON.stringify(state));
  let issue='';
  try{applyDraft(preview,false);Book.checked(preview.db)}catch(e){issue=e.message}
  const base=Book.summary(preview.db,month);
  let carryBalance,canCarry=false;
  if(d.carry && preview.db.months[d.carry]?.open!==undefined && Book.summary(preview.db,Book.shift(d.carry,-1)).balance!==null){
    canCarry=true;delete preview.db.months[d.carry].open;
    carryBalance=Book.summary(preview.db,month).balance;
  }
  return {...d,settings:undefined,received:undefined,canCarry,carryBalance,issue,balance:base.balance,count:preview.db.rows.length};
}
function visibleRows(rows,m){
  const paidBy=new Map();
  for(const p of rows)if(p.bcIds)for(const id of p.bcIds)paidBy.set(id,p.id);
  // Only prompt for review. A KB total cannot establish which purchases were
  // settled or distinguish a fee from another outstanding authorization.
  const since=Book.shift(m,-2);
  const abroad=rows.filter(t=>t.overseas&&t.amount>0&&!paidBy.has(t.id)&&t.date>=since&&monthOf(t.date)<=m)
    .sort((a,b)=>a.date.localeCompare(b.date));
  const payments=rows.filter(t=>Book.bcPayment(t)&&!t.bcIds&&monthOf(t.date)===m).sort((a,b)=>a.date.localeCompare(b.date));
  const check=new Set();
  let i=0,smallest=Infinity;
  for(const p of payments){
    while(i<abroad.length&&abroad[i].date<=p.date)smallest=Math.min(smallest,abroad[i++].amount);
    if(smallest < -p.amount)check.add(p.id);
  }
  return rows.map(t=>({...rowFields(t),label:Book.categoryLabel(t),paymentID:paidBy.get(t.id),
    bcPayment:Book.bcPayment(t)||undefined,checkFee:check.has(t.id)||undefined}));
}
function view(state,m){
  const db=state.db;
  return {version:state.version,summary:monthly(db,m),rows:visibleRows(db.rows,m),
    waiting:state.waiting,events:state.events,missed:state.missed,draft:draftView(state,m),notify:state.notify,
    rules:db.rules,cards:Book.cardCats,deposits:Book.deposits,debits:Book.categories('bank',-1),savings:Book.savingCats};
}
function saveRow(state,c,day){
  const db=state.db;
  let t;
  if(c.op==='mom'){
    t=Book.momMemo(c.text,day,db.rules);
    need(t,'한 줄에 한 건씩, 예: 점심 8500 또는 취소 점심 8500');
  }else{
    const input=c.row;
    t=rowFields(input);t.name=Book.clean(t.name);
    if(!t.id)t.id=Book.uid();
    if(!t.cat)t.cat=Book.category(t.source,t.name,t.amount,db.rules);
    need(Book.validRow(t),'날짜, 사용처, 원 단위 금액과 분류를 확인해 주세요.');
  }
  const index=db.rows.findIndex(r=>r.id===t.id), waiting=state.waiting.findIndex(r=>r.id===t.id);
  if(c.original){
    const old=index>=0?db.rows[index]:state.waiting[waiting];
    need(old&&same(old,c.original)&&t.id===c.original.id,'그사이 거래가 바뀌었어요. 다시 열어 주세요.');
    if(old.bcIds&&!t.bcIds)need(c.unlink,'연결을 해제하려면 카드 대금에서 ‘연결 해제’를 눌러 주세요.');
    if(old.source==='bc'&&(t.amount!==old.amount||t.source!=='bc')){
      need(!db.rows.some(p=>p.bcIds?.includes(t.id)),'먼저 국민은행 카드 대금에서 이 승인의 연결을 해제하세요.');
    }
  }else need(index===-1&&waiting===-1);
  if(index<0&&!c.confirm && (Book.duplicate(db.rows,t)||Book.duplicate(state.waiting.filter(r=>r.id!==t.id),t)))stop(duplicateMsg);
  if(index>=0)db.rows[index]=t;else db.rows.push(t);
  if(waiting>=0)state.waiting.splice(waiting,1);
  if(c.remember){
    const name=Book.norm(t.name),type=Book.key(t.source,t.amount);
    if(name)db.rules=[{name,type,cat:t.cat},...db.rules.filter(r=>r.name!==name||r.type!==type)];
  }
  const m=monthOf(t.date), s=Book.summary(db,m);
  return (index<0?'저장':'수정')+' 완료 · '+m+' '+Book.sources[t.source]+' · '+
    (t.source==='bank'?amountText(s.balance):t.source==='mom'?'한도 남음 '+amountText(s.remaining):t.source==='shinhan'?'목표까지 '+amountText(s.shinhanLeft):'보류 '+amountText(s.hold))+
    (t.bcIds?' · 승인 '+t.bcIds.length+'건 연결 · 수수료 '+amountText(t.fee):'');
}
function runBook(raw,request,at,preparedNotices){
  try{
    const state=raw?validate(JSON.parse(raw)):emptyState(), c=JSON.parse(request), db=state.db;
    const day=at.slice(0,10),m=c.month||monthOf(day);
    need(isMonth(m)&&Book.validDate(day));
    let message='',result='',change=true;
    switch(c.op){
      case 'read':change=false;break;
      case 'backup':
        change=false;result=JSON.stringify({...db,review4:{rows:state.waiting,missed:state.missed,received:state.received||[]}});break;
      case 'noticeFile':
        message=postNotices(state,preparedNotices||noticeBlocks(c.text,day));change=!!message;break;
      case 'notice':message=notice(state,c.text,at,c.oversized);break;
      case 'test':{
        const temp=emptyState();temp.db=JSON.parse(JSON.stringify(db));
        notice(temp,c.text,at);const e=temp.events[0];change=false;
        const row=[...temp.db.rows,...temp.waiting].find(t=>t.id===e.rowID);
        message=(row?[row.date,row.name,amountText(row.amount),row.cat].join(' · ')+'\n':'')+
          (e.status==='저장 완료'?'자동 기록 가능':e.status+' · '+e.detail)+'\n시험 결과예요. 장부는 바뀌지 않았어요.';break;
      }
      case 'stage':makeDraft(state,c,day);break;
      case 'toggle':{
        need(state.draft?.id===c.id && state.draft.items[c.index]);
        const i=state.draft.items[c.index];i.selected=!i.selected;break;
      }
      case 'discard':need(state.draft?.id===c.id);state.draft=null;message='가져오기를 비웠어요.';break;
      case 'apply':{
        need(state.draft?.id===c.id&&c.version===state.version,'새 거래가 들어왔어요. 미리보기를 다시 확인해 주세요.');
        message=applyDraft(state,c.auto)+' · 전체 '+db.rows.length+'건 · '+m+' '+amountText(Book.summary(db,m).balance);break;
      }
      case 'mom':case 'save':message=saveRow(state,c,day);break;
      case 'remove':{
        const list=c.queue?state.waiting:db.rows;
        need(!db.rows.some(p=>p.bcIds?.includes(c.row.id)),'먼저 국민은행 카드 대금에서 이 승인의 연결을 해제하세요.');
        const i=list.findIndex(r=>same(r,c.row));need(i>=0,'바뀐 거래예요. 다시 열어 주세요.');list.splice(i,1);
        message=c.queue?'대기함에서 제외했어요.':'거래 삭제 완료 · '+amountText(Book.summary(db,m).balance);break;
      }
      case 'settings':{
        const s=Book.summary(db,m);
        need(c.version===state.version,'알림이나 설정이 바뀌었어요. 화면을 다시 열어 주세요.');
        const v=db.months[m]||{};
        if(c.open===null)delete v.open;else v.open=c.open;
        if(s.limit!==c.limit||v.limit!==undefined)v.limit=c.limit;
        if(s.hold!==c.hold){v.hold=c.hold;v.included=s.rows.filter(Book.affectsHold).map(r=>r.id)}
        db.months[m]=v;message=m+' 저장 완료 · '+amountText(Book.summary(db,m).balance);break;
      }
      case 'forget':db.rules=db.rules.filter(r=>r.name!==c.name||r.type!==c.type);break;
      case 'notify':state.notify=!!c.on;break;
      case 'clearMissed':need(state.missed===c.count,'새 미인식 알림이 들어왔어요.');state.missed=0;break;
      default:stop('지원하지 않는 동작이에요.');
    }
    if(change){refreshDraft(state);state.version++;validate(state)}
    return JSON.stringify({raw:change?JSON.stringify(state):null,view:view(state,m),result,message});
  }catch(e){return JSON.stringify({error:e instanceof SyntaxError||e instanceof TypeError?'장부 형식을 읽을 수 없어요. 원본을 확인해 주세요.':e.message})}
}
