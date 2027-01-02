'use strict';
(() => {
  const $=s=>document.querySelector(s), main=$('#main'),tabs=$('#tabs'),sheet=$('#sheet'),picker=$('#pick');
  const store=LedgerStore, today=()=>store.stamp().slice(0,10), current=()=>today().slice(0,7);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const won=n=>n==null?'미설정':amountText(n||0);
  const sources={shinhan:'신한카드',mom:'엄마 카드',bc:'BC카드',bank:'국민은행'};
  const labels={...sources,saving:'저축·투자·계 납입'};
  const menu={home:'한눈에',history:'내역',analysis:'분석',manage:'관리'};
  const titles={home:'',history:'거래 내역',analysis:'월별 분석',manage:'장부 관리'};
  const paths={
    home:'M2 11 12 2 22 11M5 10V21H10V15H14V21H19V10',history:'M9 6H20M9 12H20M9 18H20M4 6H4.2M4 12H4.2M4 18H4.2',
    analysis:'M10 2A10 10 0 1 0 19.6 18L10 12ZM14 2V9L21 5A10 10 0 0 0 14 2ZM14 12 22 8A10 10 0 0 1 21 16Z',
    manage:'M2 5H12M17 5H22M2 12H6M11 12H22M2 19H15M20 19H22M17 5A2.5 2.5 0 1 1 12 5 2.5 2.5 0 1 1 17 5M11 12A2.5 2.5 0 1 1 6 12 2.5 2.5 0 1 1 11 12M20 19A2.5 2.5 0 1 1 15 19 2.5 2.5 0 1 1 20 19',
    prev:'M15 5 8 12 15 19',next:'M9 5 16 12 9 19',down:'M5 9 12 16 19 9',plus:'M4 12H20M12 4V20',
    refresh:'M12 4a8 8 0 1 0 8 8M10 1l3 3-3 3',search:'M17 17 22 22M18 10A8 8 0 1 1 2 10 8 8 0 1 1 18 10',
    wallet:'M4 6 16 3Q18 3 18 6M20 11V8Q20 6 18 6H4Q2 6 2 8V18Q2 20 4 20H18Q20 20 20 18V16M22 11H16a2.5 2.5 0 0 0 0 5H22ZM17 13.5H17.1',
    bank:'M2 8 12 2 22 8ZM5 11V18M10 11V18M14 11V18M19 11V18M3 21H21',
    saving:'M20 18C16 20 4 20 3 4 9 9 20 1 20 15M8 11C12 14 19 12 22 21',
    chat:'M7 16 4 19V16A3 3 0 0 1 1 13V6Q1 3 4 3H14Q17 3 17 6M12 7H20Q23 7 23 10V16Q23 19 20 19V22L16 19H12Q9 19 9 16V10Q9 7 12 7M13 11H19M13 15H17',
    send:'M12 3V21M4 11 12 3 20 11',tag:'M3 12 13 2H20Q22 2 22 4V11L12 21Q10 23 8 21L3 16Q1 14 3 12ZM17 7H17.3',
    link:'M10 13A5 5 0 0 1 10 6L13 3A5 5 0 0 1 20 10L18 12M14 11A5 5 0 0 1 14 18L11 21A5 5 0 0 1 4 14L6 12',
    bell:'M4 17Q7 14 6 10A6 6 0 0 1 18 10Q17 14 20 17ZM10 20Q12 23 14 20M19 2H19.2',test:'M3 6 12 2 21 6V13Q20 19 12 22 4 19 3 13ZM8 12 11 15 16 8',
    qr:'M2 7V2H7M17 2H22V7M2 17V22H7M17 22H22V17M6 6H10V10H6ZM14 6H18V10H14ZM6 14H10V18H6ZM14 14H16V16H18V18M14 18H14.2',
    file:'M7 2H15L20 7V20Q20 22 18 22H6Q4 22 4 20V5Q4 2 7 2ZM14 2V8H20M8 12H16M8 16H14',
    load:'M3 11V19Q3 21 5 21H19Q21 21 21 19V11M12 2V15M7 10 12 15 17 10',
    export:'M3 11V19Q3 21 5 21H19Q21 21 21 19V11M12 2V15M7 7 12 2 17 7',
    check:'M22 12A10 10 0 1 1 2 12 10 10 0 1 1 22 12M7 12 11 16 17 8',circle:'M22 12A10 10 0 1 1 2 12 10 10 0 1 1 22 12',
  };
  function icon(key,cls=''){
    const svg={
      mom:'<path fill="currentColor" stroke="none" d="M12 21S2 15 2 8a5.6 5.6 0 0 1 10-3 5.6 5.6 0 0 1 10 3c0 7-10 13-10 13"/>',
      card:'<rect x="1.5" y="4" width="21" height="16" rx="3" fill="currentColor" stroke="none"/><path d="M2 9H22M6 15H8" stroke="white"/>',
      analysis:`<path d="${paths.analysis}" fill="currentColor" stroke="none"/>`,
      send:'<circle cx="12" cy="12" r="11" fill="currentColor" stroke="none"/><path stroke="white" d="M12 18V6M7.5 11 12 6 16.5 11"/>',
    };
    return `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${svg[key]||`<path d="${paths[key]}"/>`}</svg>`;
  }
  const badge=k=>`<span class="badge ${k}">${icon(k==='bc'||k==='shinhan'?'card':k)}</span>`;
  const btn=(action,text,cls='soft',attrs='')=>`<button type="button" class="${cls}" data-act="${action}" ${attrs}>${text}</button>`;
  const action=(a,k,t)=>btn(a,icon(k)+t,'action');
  const banner=(a,k,t)=>btn(a,icon(k)+`<span class="stretch">${t}</span>`+icon('next','chevron'),'banner panel');
  const metric=(name,value)=>`<div class="pair"><span>${name}</span><b class="amt">${value}</b></div>`;
  const toggle=(id,label,on)=>`<label class="pair" for="${id}">${label}<input type="checkbox" role="switch" id="${id}" ${on?'checked':''}></label>`;
  const progress=(n,max)=>`<progress aria-label="진행률" value="${Math.min(1,Math.max(0,n/Math.max(1,max)))}" max="1"></progress>`;
  const option=(key,text,active)=>`<option value="${esc(key)}" ${key===active?'selected':''}>${esc(text)}</option>`;
  const selectSource=(active,all=false)=>`<select id="source" aria-label="거래 출처">${Object.entries(sources).filter(([k])=>all||k!=='mom').map(([k,v])=>option(k,v,active)).join('')}</select>`;
  const blank=text=>`<p class="empty">${text}</p>`;
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  const filter={source:'all',all:false,hideTransfers:false,search:''};
  let book,month=current(),page='home',busy=false,backlog=[],timer,camera,registration,installState='오프라인 준비 중',pendingFile;
  const pageSize=100;

  function flash(text){
    clearTimeout(timer);
    document.querySelectorAll('.toast').forEach(n=>n.remove());
    const status=$('#status');status.hidden=true;
    if(!text)return;
    const box=sheet.open?document.createElement('div'):status;
    if(sheet.open){box.className='toast';box.setAttribute('role','status');sheet.append(box)}
    box.textContent=text;box.hidden=false;
    timer=setTimeout(()=>{if(box===status)box.hidden=true;else box.remove()},5000);
  }
  function report(error){
    if(error?.name==='AbortError')return;
    const msg=error?.name==='QuotaExceededError'?'저장 공간이 부족해요. 공간을 확보하고 다시 시도하세요.':
      /[가-힣]/.test(error?.message)?error.message:'작업을 마치지 못했어요. 저장본과 파일을 다시 확인해 주세요.';
    flash(msg);
  }
  async function task(fn){
    if(busy)return;
    busy=true;
    try{await fn()}catch(error){report(error)}finally{busy=false}
  }
  async function run(op,params={}){
    const result=await store.run({...params,op,month});book=result.view;return result;
  }
  async function reload(m=month,feedback=false,restore=false){
    if(!isMonth(m))return;
    const old=book;
    try{book=(await store.read(m,restore)).view;month=m;render()}
    catch(error){
      if(!old)main.innerHTML=`<section class="panel stack"><h2>장부 열기</h2><p>저장된 장부를 확인할 수 없어요. 가계부를 다시 열거나 직전 저장본으로 복구할 수 있어요.</p>${btn('refresh','다시 열기','primary')}${btn('restore','직전 저장본으로 복구')}</section>`;
      throw error;
    }
    if(feedback)flash(`저장본 확인 · 전체 ${book.rows.length}건\n${month} 국민은행 ${won(book.summary.balance)}`);
  }
  const bar=()=>`<div class="bar">${btn('prev',icon('prev'),'','aria-label="이전 달"')}${btn('today',`${month.slice(0,4)}년 ${+month.slice(5)}월`,'month','title="이번 달로"')}${btn('next',icon('next'),'','aria-label="다음 달"')}${btn('refresh',icon('refresh'),'refresh','aria-label="새로고침"')}${btn('add',icon('plus'),'plus','aria-label="직접 기록"')}</div>`;
  function sourceRow(key,n,note,goal){
    const content=`${badge(key)}<span class="stretch"><span class="head"><b>${labels[key]}</b><b class="amt money">${won(n)}</b></span>${goal!=null?progress(n,goal):''}<small>${note}</small></span>${icon('next','chevron')}`;
    return btn('detail',content,'row '+key,`data-source="${key}"`);
  }
  function home(){
    const s=book.summary,e=book.events[0];
    const hero=`<span class="spread"><span class="stretch"><span class="title">${icon('wallet')}남은 예산</span>
      <span class="number ${won(s.balance).length>=11?'long':''}">${won(s.balance)}</span><small>국민은행 장부 잔액</small></span>
      <img class="mark" src="./card-dark-180.png" alt=""></span><span class="foot">${s.fixed?'직접 설정한 시작액':'지난달 이월'} <b class="amt">${won(s.opening)}</b>${icon('manage')}</span>`;
    const first=`<section class="panel stack"><h2>첫 장부를 준비해요</h2><p>아이폰에서 추가한 거래가 있다면 이전 백업부터 불러오세요. 그다음 PC의 장부 QR을 읽어 빠진 거래를 확인하세요.</p>
      <div class="line">${btn('transfer','이전 백업 읽기')}${btn('scan','장부 QR 읽기','primary')}</div>${btn('budget','빈 장부로 시작 · 시작 잔액 입력','plain')}</section>`;
    return `${bar()}${btn('budget',hero,'panel hero')}
      ${book.draft?banner('review','load',`가져오기 이어서 확인 · ${book.draft.items.length}건`):!book.rows.length&&s.balance==null?first:''}
      ${book.waiting.length||book.missed?banner('events','bell',`검토 대기 ${book.waiting.length}건 · 미인식 ${book.missed}건`):''}
      <section class="panel list">
      ${sourceRow('shinhan',s.shinhan,s.left?`여행 전 목표까지 ${won(s.left)}`:'이번 달 사용 목표 달성',s.goal)}
      ${sourceRow('mom',s.mom,s.mom>s.limit?'한도 초과 '+won(s.mom-s.limit):`한도 ${won(s.limit)} 중 ${won(s.remaining)} 남음`,s.limit)}
      ${sourceRow('bc',s.bc,`미납 추정 보류금 ${won(s.hold)}`+(book.rows.some(r=>r.checkFee)?' · 해외 수수료 확인':''))}
      ${sourceRow('bank',s.income-s.debit,`입금 ${won(s.income)} · 출금 ${won(s.debit)}`)}
      ${sourceRow('saving',s.saving,'이번 달에 따로 모아 둔 돈')}</section>
      ${btn('mom',`${icon('chat')}<b>엄마 카드</b><span>점심 8500</span>${icon('send','send')}`,'panel memo')}
      ${e?btn('events',`${esc(e.at.slice(5))} · ${sources[e.source]||'알림'} · ${esc(e.status)}`,'latest'):''}
      ${btn('notices',icon('file')+'알림 파일 반영','soft')}`;
  }
  function settlementNote(r){
    if(r.bcIds)return `BC 승인 ${r.bcIds.length}건 연결 · 수수료 ${won(r.fee)}`;
    if(r.paymentID)return '국민은행 납부 연결됨';
    if(r.bcPayment)return r.checkFee?'해외 수수료 확인 · BC 승인 연결':'BC 승인 연결';
    return '';
  }
  function entry(r,warning=r.warn,showIcon=true,feeOnly=false){
    const bank=r.source==='bank',dir=bank?(r.amount<0?'출금':'입금'):(r.amount<0?'취소':'승인');
    const note=feeOnly?`국민은행 출금 ${won(-r.amount)}에 포함`:settlementNote(r);
    return `${showIcon?badge(r.source):''}<span class="stretch"><span class="head"><b>${esc(r.name)}</b>
      <b class="amt ${bank&&r.amount<0&&!feeOnly?'danger':''}">${bank&&r.amount>0?'+':''}${won(feeOnly?r.fee:r.amount)}</b></span>
      ${feeOnly?'':`<small>${sources[r.source]} · ${r.overseas?'해외 ':''}${dir} · ${esc(Book.categoryLabel(r))}</small>`}
      ${note?`<small class="pine">${note}</small>`:''}
      <small class="time ${warning?'danger':''}">${r.date} ${r.time||''}${warning?' · '+esc(warning):''}</small></span>`;
  }
  function rows(items,count=pageSize,feeOnly=false){
    if(!items.length)return blank('아직 기록이 없어요.');
    const sorted=items.slice().reverse().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
    return sorted.slice(0,count).map(r=>btn('edit',entry(r,r.warn,true,feeOnly),'row entry',`data-id="${r.id}"`)).join('')+
      (sorted.length>count?btn('more',`내역 더 보기 · ${items.length-count}건 남음`,'plain wide',`data-count="${count}"`):'');
  }
  function historyList(count){
    const query=filter.search.trim().toLowerCase().replaceAll(',','');
    const accepts=r=>(filter.source==='all'||filter.source===r.source)&&(!query||
      [r.name,sources[r.source],Book.categoryLabel(r),r.date,r.amount+'원',r.overseas?'해외':'',r.fee?`${Book.feeLabel} ${r.fee}원`:''].join(' ').toLowerCase().includes(query));
    const waiting=book.waiting.filter(accepts),list=book.rows.filter(r=>(filter.all||r.date.startsWith(month))&&accepts(r)&&(!filter.hideTransfers||r.cat!=='계좌 이동'));
    return `${waiting.length?`<h3>미반영 · 검토 대기</h3><section class="panel list">${rows(waiting,count)}</section>`:''}
      <h3>기록 ${list.length}건 · 누르면 수정</h3><section class="panel list">${rows(list,count)}</section>`;
  }
  function historyPage(){
    return `<section class="panel filters">${bar()}
      <div class="segments" role="group" aria-label="거래 출처">${Object.entries({all:'전체',shinhan:'신한',mom:'엄마',bc:'BC',bank:'국민'}).map(([k,v])=>btn('filter',v,'',`data-source="${k}" aria-pressed="${filter.source===k}"`)).join('')}</div>
      ${toggle('all','이전 달 포함 전체 기간',filter.all)}${['all','bank'].includes(filter.source)?toggle('hide-transfers','내 계좌 이동 숨기기',filter.hideTransfers):''}
      <label class="search">${icon('search')}<input type="search" id="search" placeholder="거래처, 분류, 금액 검색" aria-label="거래 검색" autocomplete="off" value="${esc(filter.search)}"></label></section>
      <div class="stack" id="results">${historyList()}</div>`;
  }
  function analysis(){
    const s=book.summary;
    return `<section class="panel filters">${bar()}${spendingChart(s,won,esc)}</section>
      ${s.groups.length?`<p class="hint">카드 사용액과 통장 생활비, 회비${s.fees?', 수수료':''}를 합쳤어요. 항목을 누르면 거래를 볼 수 있어요.</p>`:''}
      <h3>소비와 따로 보는 돈</h3><section class="panel list">${metric(s.fees?'카드 대금 원금':'카드 대금',won(s.payment-s.fees))}${metric('내 계좌 이동 · 출금',won(s.transfer))}${s.transferIn?metric('내 계좌 이동 · 입금',won(s.transferIn)):''}${metric('송금',won(s.sent))}${metric('저축·투자·계 납입',won(s.saving))}</section>`;
  }
  function groupList(group,count){
    const g=book.summary.groups[+group.dataset.index];
    const feeOnly=g.name===Book.feeLabel;
    group.querySelector('.group-list').innerHTML=rows(book.rows.filter(r=>inMonth(r)&&(feeOnly?r.fee:Book.categoryLabel(r)===g.name&&(r.source!=='bank'||r.amount<0))),count,feeOnly);
  }
  function manage(){
    return `<section class="panel list"><div class="profile"><img class="mark" src="./card-dark-180.png" alt=""><span><b>${iphone?'내 iPhone':'이 기기'} · 전체 ${book.rows.length}건</b><small>기기 내 암호화 · 서버 동기화 꺼짐</small></span></div>
      ${metric('국민은행 누적',book.rows.filter(t=>t.source==='bank').length+'건')}
      ${action('budget','manage','잔액과 한도 · '+month)}${action('rules','tag','기억한 분류 '+book.rules.length+'개')}</section>
      <h3>알림과 단축어</h3><section class="panel list">
      ${action('guide','link','자동 기록 연결 방법')}${action('notices','file','알림 파일 반영')}
      ${action('events','bell',`수신 기록 · 대기 ${book.waiting.length} · 미인식 ${book.missed}`)}${action('trial','test','알림 인식 시험 · 저장 안 함')}
      ${toggle('private','알림 파일 처리 결과에서 잔액 숨기기',book.notify)}</section>
      <h3>가져오기와 백업</h3><section class="panel list">
      ${book.draft?action('review','load','가져오기 이어서 확인'):action('scan','qr','장부 QR 읽기')+action('transfer','load','JSON·표·알림 가져오기')}
      ${action('backup','export','장부 백업 내보내기')}</section>
      <p class="hint">홈 화면의 이 가계부에만 저장해요. 기기를 바꾸거나 앱·웹사이트 데이터를 지우기 전에 백업하세요.</p>
      <section class="panel list">${metric('홈 화면판','<span id="offline">'+esc(installState)+'</span>')}${action('refresh','refresh','저장본 다시 확인')}${action('update','load',registration?.waiting?'새 버전 적용':'업데이트 확인')}</section>`;
  }
  function render(){
    const expanded=$('.spend-chart')?.dataset.month===month?new Set(Array.from(main.querySelectorAll('.group[open] .purpose'),el=>el.textContent)):null;
    main.innerHTML=(titles[page]?`<h1>${titles[page]}</h1>`:'')+({home,history:historyPage,analysis,manage})[page]();
    if(page==='analysis'&&expanded)for(const g of main.querySelectorAll('.group'))if(expanded.has(g.querySelector('.purpose').textContent))g.open=true;
    tabs.innerHTML=Object.entries(menu).map(([key,label])=>btn('tab',icon(key)+label,'',`data-key="${key}" ${key===page?'aria-current="page"':''}`)).join('');
    tabs.hidden=false;
  }

  // The previous sheet (including its scroll position and unsaved fields) stays in memory.
  function show(title,html,foot='',nested=false){
    flash('');
    if(!nested)backlog=[];
    else if(sheet.open)backlog.push({node:sheet.firstElementChild,offset:$('.scroll').scrollTop});
    sheet.innerHTML=`<div class="scene"><header>${backlog.length?btn('back','‹ 이전',''):'<span></span>'}<b id="sheet-title">${title}</b>${btn('close','닫기','')}</header><div class="scroll stack">${html}</div>${foot?`<footer>${foot}</footer>`:''}</div>`;
    if(!sheet.open)sheet.showModal();
    $('.scroll').scrollTop=0;
  }
  function close(){
    stopCamera();backlog=[];sheet.close();sheet.replaceChildren();
  }
  function back(){
    stopCamera();
    if(!backlog.length){close();return}
    const prior=backlog.pop();sheet.replaceChildren(prior.node);$('.scroll').scrollTop=prior.offset;
  }
  const inMonth=t=>t.date.startsWith(month);
  function detail(key,older=false,count=pageSize){
    const s=book.summary,bank=key==='bank';
    const list=book.rows.filter(t=>key==='saving'?inMonth(t)&&t.source==='bank'&&t.amount<0&&book.savings.includes(t.cat):
      t.source===key&&(inMonth(t)||bank&&(older?monthOf(t.date)<month:t.date.startsWith(Book.shift(month,-1)))));
    const waiting=book.waiting.filter(t=>t.source===key),event=bank&&book.events.find(e=>e.after!=null&&e.at.startsWith(month));
    const payments=key==='bc'?book.rows.filter(r=>r.bcPayment&&inMonth(r)):[];
    const text={
      bank:metric(s.fixed?'직접 설정한 시작액':'이월액',won(s.opening))+metric('입금',won(s.income))+metric('출금',won(s.debit))+metric('장부 잔액',won(s.balance))+toggle('older','전달보다 오래된 내역도 보기',older)+action('budget','manage','시작 잔액과 이월 확인'),
      mom:metric('한도',won(s.limit))+metric('사용',won(s.mom))+metric('남은 한도',won(s.remaining))+action('mom','chat','한 줄로 기록'),
      bc:metric('승인 − 취소',won(s.bc))+metric('보류금 추정',won(s.hold))+metric('이달 낸 카드 대금',won(s.payment))+
         (s.fees?metric('이 중 해외결제 수수료',won(s.fees)):'')+
         action('bc-message','chat','결제 문자 붙여넣기')+
         (month===current()?action('prepay','bank','오늘 낸 카드 대금 기록'):'')+
         '<p class="note">국민은행에 출금이 있으면 그 내역을 누르세요. ‘카드 대금’에서 이번에 낸 승인을 모두 고르면 차액만 출금일의 수수료로 더해요.</p>',
      shinhan:metric('승인 − 취소',won(s.shinhan))+metric('여행 전 목표까지',won(s.left))+action('shinhan-message','chat','결제 알림 붙여넣기')+`<p class="note">승인일 기준 월 ${won(s.goal)} 목표예요. 실제 실적은 카드사 기준에 따라 달라요. 다른 통장에서 결제해요.</p>`,
      saving:metric('이번 달 납입',won(s.saving)),
    }[key];
    show(labels[key],`<section class="panel list" id="detail" data-source="${key}">${metric(month,btn('add',icon('plus')+' 기록','plain',`data-source="${key}"`))}${text}</section>
      ${event?`<section class="panel stack"><b>최근 잔액 대조 · ${esc(event.at)}</b><p>알림 잔액 ${won(event.after)} · 당시 장부 ${won(event.balance)}</p>${event.balance!=null&&event.after!==event.balance?`<p class="danger">차이 ${won(event.after-event.balance)} · 빠진 거래를 확인하세요. 차액은 장부에 더하지 않았어요.</p>`:''}</section>`:''}
      ${payments.length?`<h3>국민은행 카드 대금 · 눌러서 승인 연결</h3><section class="panel list" id="bc-payments">${rows(payments,count)}</section>`:''}
      ${waiting.length?`<h3>아직 반영되지 않았어요</h3><section class="panel list">${rows(waiting,count)}</section>`:''}
      <h3>${bank?older?'이전 달 전체 포함':'통장 내역 · 전달 포함':'거래 내역'} ${list.length}건</h3><section class="panel list">${rows(list,count)}</section>`);
  }
  function events(count=pageSize){
    const byId=new Map(book.rows.map(t=>[t.id,t]));
    show('수신 기록',`<div id="events" class="stack">
      ${book.waiting.length?`<h3>검토 대기 · 눌러서 반영하거나 제외하세요</h3><section class="panel list">${rows(book.waiting,count)}</section>`:''}
      ${book.missed?`<section class="panel stack"><b>미인식 ${book.missed}건</b><p>아래 시각과 원래 알림을 비교하세요. 같은 파일을 다시 골라도 미인식 건은 다시 처리하지 않아요. 내역과 검토 대기에 없는 거래만 추가하세요.</p>${btn('add','누락된 거래 직접 기록','primary')}${btn('clear','미인식 건수 확인했어요')}</section>`:''}
      <h3>출처별 최근 수신</h3><section class="panel list">${['bank','bc','shinhan'].map(k=>{
        const e=book.events.find(e=>e.source===k);
        return metric(sources[k],`<small>${e?esc(e.at.slice(5))+' · '+esc(e.status):'아직 수신 전'}</small>`);
      }).join('')}</section><p class="hint">선택한 알림 파일에서 읽은 결과예요. 알림 원문은 장부에 보관하지 않아요.</p>
      <h3>수신 당시 결과 · 최근 90건</h3><section class="panel list">${book.events.map(e=>{
        const t=byId.get(e.rowID);
        return `<div class="event"><b>${sources[e.source]||'알림'} · ${esc(e.status)}</b><small>${esc(e.at)}</small>${t?btn('edit',esc(t.name)+' · '+won(t.amount),'plain',`data-id="${t.id}"`):''}<p>${esc(e.detail)}</p>${e.after==null?'':`<small>알림 잔액 ${won(e.after)}</small>`}</div>`;
      }).join('')||blank('아직 읽은 알림이 없어요.')}</section></div>`,btn('notices','알림 파일 반영','primary wide'));
  }
  function cardMessage(source){
    const bc=source==='bc',kind=bc?'문자':'알림';
    show(`결제 ${kind} 붙여넣기`,`<section class="panel fields"><label>${sources[source]} 승인·취소 ${kind} 한 건<textarea id="${source}-text" placeholder="여기를 길게 눌러 붙여넣으세요." autocomplete="off" autocorrect="off" spellcheck="false"></textarea></label>
      <small>내역과 검토 대기에 없는 거래만 넣으세요. 다음 화면에서 날짜와 금액을 확인한 뒤 저장하세요.</small>
      <p class="note">${bc?'해외 결제는 원화(KRW) 금액을 읽어요. 외화는 최종 원화 청구액을 확인한 뒤 BC카드 → ＋ 기록에서 직접 넣어 주세요.':'알림.txt에서 승인·취소 내용만 복사하세요. #가계부, 자동신한, #끝과 다른 안내는 빼 주세요.'}</p></section>`,
      btn('read-'+source,'내용 확인','primary wide',`data-source="${source}"`),true);
  }
  function readCard(source){
    const parsed=Book.parse($('#'+source+'-text').value,source,today(),book.rules,true),row=parsed.rows[0];
    need(row&&!parsed.skipped,`원화 승인·취소 한 건을 읽지 못했어요. ${sources[source]} → ＋ 기록에서 직접 넣어 주세요.`);
    if(parsed.undated){row.date='';row.warn='날짜가 없어요. 실제 거래일을 입력하세요.'}
    else if(row.date>today())row.warn='오늘보다 늦은 날짜예요. 거래일을 확인하세요.';
    else if(Book.duplicate(book.rows,row)||Book.duplicate(book.waiting,row))row.warn='중복 후보 · 같은 거래라면 저장하지 마세요.';
    back(); // Discard the pasted text; return to card details after saving.
    edit(null,source,{prefill:row});
  }
  function edit(original,src,{prepay=false,prefill}={}){
    const filled=original||prefill;
    const r=filled||{source:src==='saving'?'bank':src,name:prepay?'BC카드 선결제':'',date:prepay||month===current()?today():month,cat:prepay?'카드 대금':src==='saving'?'저축':'',time:''};
    const payment=getRow(r.paymentID);
    show(filled?'거래 확인':prepay?'BC카드 선결제':'직접 기록',`<form id="editor" class="fields" autocomplete="off" data-id="${original?.id||''}">
      ${r.warn?`<p class="danger">${esc(r.warn)}${original?' · 아직 장부에 반영되지 않았어요.':''}</p>`:''}
      ${payment?`<section class="panel fields"><b>국민은행 카드 대금에 연결됨</b><small>${payment.date} · 승인 ${payment.bcIds.length}건 · 출금 ${won(-payment.amount)} 중 수수료 ${won(payment.fee)}</small>${btn('payment','연결된 출금 보기','soft',`data-id="${payment.id}"`)}</section>`:''}
      <section class="panel fields"><label>결제 수단${selectSource(r.source,true)}</label>
      <div class="segments" id="direction"></div>
      <label>금액 (원)<input name="amount" inputmode="numeric" placeholder="${prepay?'실제로 빠진 금액':'금액'}" required value="${filled?Math.abs(r.amount):''}"></label>
      <label>거래처<input name="name" autocorrect="off" maxlength="60" value="${esc(r.name)}"></label>
      <label>분류<select name="category"></select></label>${toggle('remember','같은 거래처의 분류 기억',false)}
      ${toggle('overseas','BC 해외결제',!!r.overseas)}
      <p class="note" id="bank-tip">내 통장끼리 주고받은 돈은 ‘계좌 이동’이에요. 국민은행 잔액에는 반영하고 소비에서는 빼요. 토스 이체는 이름이 일부 일치하면 내 계좌로 추정할 수 있으니 분류를 확인하세요.</p>
      <p class="note" id="debit-tip">BC 선결제는 ‘카드 대금’이에요. 모임 회비는 거래처에 ‘회비’를 넣고 ‘송금’을 고르세요.</p></section>
      <section class="panel fields" id="settlement" hidden>
        <div class="head"><b>BC 승인 연결</b>${btn('unlink','연결 해제','plain','hidden')}</div>
        <small>이번 출금으로 전액 낸 승인만 모두 고르세요. 일부만 납부했거나 차액이 수수료가 아니면 선택하지 마세요.</small>
        <div class="result" id="fee-preview" aria-live="polite"></div>
        <input type="search" id="bc-search" placeholder="이전 승인도 검색 · 사용처, 금액, 날짜" aria-label="BC 승인 검색" hidden>
        <div id="bc-choices"></div>
      </section>
      <section class="panel fields"><label>거래일<input name="date" value="${r.date}" placeholder="YYYY-MM-DD" required></label>
      <label>시각 (선택)<input name="clock" value="${r.time||''}" placeholder="HH:mm"></label>
      <small>날짜를 모르면 연도와 월(YYYY-MM)만 적어도 돼요. 모르는 시각은 비워 두세요.</small>${btn('set-today','오늘 날짜로')}</section>
      ${original?btn('remove',r.warn?'대기함에서 제외':'거래 삭제','remove'):''}</form>`,
      '<button type="submit" class="primary wide" form="editor"></button>',sheet.open);
    const f=$('#editor');
    f.linked=new Set(r.bcIds||[]);
    f.approvals=book.rows.filter(a=>a.source==='bc'&&a.amount>0&&(!a.paymentID||a.paymentID===r.id));
    direction(filled?Math.sign(r.amount):undefined,r.cat);
  }
  function direction(sign,cat=''){
    const f=$('#editor'),key=$('#source').value,bank=key==='bank';
    sign=sign||(bank?-1:1);f.dataset.sign=sign;
    $('#direction').innerHTML=(bank?[[-1,'출금'],[1,'입금']]:[[1,'승인'],[-1,'취소']]).map(([s,t])=>btn('sign',t,'',`aria-pressed="${s===sign}" data-sign="${s}"`)).join('');
    f.elements.name.placeholder=bank?'거래처 (비워도 돼요)':'사용처';
    f.elements.category.innerHTML=option('','자동 분류',cat)+Book.categories(key,sign).map(c=>option(c,c,cat)).join('');
    $('#overseas').parentElement.hidden=key!=='bc';
    refreshSettlement();
  }
  function settlement(f){
    const debit=$('#source').value==='bank'&&f.dataset.sign==='-1',name=Book.clean(f.elements.name.value);
    let amount=0;
    try{amount=integer(f.elements.amount.value)}catch{}
    const date=f.elements.date.value.trim(),cat=f.elements.category.value||Book.category('bank',name,-(amount||1),book.rules);
    const eligible=debit&&Book.bcPayment({source:'bank',name,cat,amount:-1});
    const selected=f.approvals.filter(a=>f.linked.has(a.id)),principal=Book.sum(selected),fee=amount-principal;
    const issue=!selected.length?'':!eligible?'연결을 해제하거나 국민은행 출금 · 카드 대금을 선택하세요.':
      date.length!==10||!Book.validDate(date)?'실제 출금일을 연도·월·일까지 입력하세요.':
      selected.some(a=>a.date>date)?'출금일보다 늦은 승인은 선택할 수 없어요.':
      !amount?'국민은행에서 실제 빠진 금액을 입력하세요.':fee<0?'승인 합계가 출금보다 커요. 전액 낸 건만 선택하세요.':'';
    return {debit,eligible,selected,principal,fee,amount,date,issue};
  }
  function refreshSettlement(count=5){
    const f=$('#editor'),box=$('#settlement'),search=$('#bc-search'),list=$('#bc-choices');
    const {debit,eligible,selected,principal,fee,amount,date,issue}=settlement(f);
    const original=getRow(f.dataset.id),n=selected.length;
    $('#bank-tip').hidden=$('#source').value!=='bank'||eligible;
    $('#debit-tip').hidden=!debit||eligible;
    box.hidden=!eligible&&!n;
    $('[form=editor]').textContent=n&&!issue?`승인 ${n}건 · 수수료 ${won(fee)} 저장`:original?.bcIds&&!n?'연결 해제하고 저장':original?.warn?'확인하고 장부에 반영':'저장하기';
    if(box.hidden)return;
    $('[data-act=unlink]').hidden=!n;
    const preview=$('#fee-preview');
    preview.classList.toggle('danger',!!issue);
    preview.textContent=issue||(!n?'':`출금 ${won(amount)} − 승인 ${won(principal)}\n해외결제 수수료 ${won(fee)}`);
    const query=search.value.trim().toLowerCase().replaceAll(',','');
    const dated=Book.validDate(date)&&date.length===10;
    const choices=f.approvals.filter(a=>f.linked.has(a.id)||((!dated||a.date<=date)&&
      (!query||[a.name,a.date,a.time,a.amount+'원',a.overseas?'해외':''].join(' ').toLowerCase().includes(query))));
    // Keep old purchases available even if they predate the overseas marker.
    // Sorting suggests possibilities, never a confirmed match.
    const rank=a=>f.linked.has(a.id)?0:amount&&a.amount>amount?4:a.overseas?1:a.amount===amount?2:3;
    choices.sort((a,b)=>rank(a)-rank(b)||(b.date+b.time).localeCompare(a.date+a.time));
    const size=Math.max(n+1,count);
    search.hidden=f.approvals.length<=5&&!query;
    list.innerHTML=choices.slice(0,size).map(a=>{
      const on=f.linked.has(a.id);
      const info=[a.date,a.time,a.overseas?'해외':'',!n&&amount>=a.amount?`차액 ${won(amount-a.amount)}`:''].filter(Boolean).join(' · ');
      return btn('bc-select',icon(on?'check':'circle')+`<span class="stretch"><span class="head"><b>${esc(a.name)}</b><b class="amt">${won(a.amount)}</b></span><small>${info}</small></span>`,
        'select-row approval',`data-id="${a.id}" aria-pressed="${on}"`);
    }).join('')||blank(query?'검색 결과가 없어요.':'출금일까지 연결 가능한 BC 승인이 없어요.');
    if(choices.length>size)list.innerHTML+=btn('bc-more','승인 더 보기','plain wide',`data-count="${size}"`);
  }
  function mom(){
    const listed=book.rows.filter(t=>t.date===today()&&t.source==='mom');
    show('엄마 카드 한 줄 기록',`<small>오늘 · ${today()}</small>${month===current()?`<h2>${won(book.summary.remaining)} 남았어요</h2>`:''}
      <p class="panel">사용처와 금액을 한 줄로 보내세요.<br>취소는 ‘취소 점심 8500’처럼 적어요.</p>
      <div class="chat">${listed.map(r=>`<span>${esc(r.name)}　${won(r.amount)}</span>`).join('')}</div>
      <form id="memo" class="line" autocomplete="off"><input class="stretch" id="message" placeholder="점심 8500" maxlength="100" aria-label="사용처와 금액" required enterkeyhint="send"><button class="round" aria-label="보내기" type="submit">${icon('send')}</button></form>`,'',sheet.open);
    $('#message').focus();$('.chat').scrollTop=$('.chat').scrollHeight;
  }
  function budget(){
    const s=book.summary,auto=s.canCarry&&!s.fixed;
    const field=(name,label,n,hide=false)=>`<label ${hide?'hidden':''}>${label}<input name="${name}" ${name==='opening'?'':'inputmode="numeric"'} value="${n??''}"></label>`;
    show('잔액과 한도',`<form id="budget" class="fields" autocomplete="off"><section class="panel fields"><b>${month} · 국민은행</b>
      ${s.canCarry?toggle('auto','전달 마감 잔액 자동 이월',auto):''}${field('opening','시작 잔액 (원)',s.opening,auto)}
      ${metric('현재 장부 잔액',won(s.balance))}<small>이달 첫 거래 직전 금액이에요. 직접 설정하면 이전 달에 거래를 추가해도 이달 시작액은 바뀌지 않아요.</small></section>
      <section class="panel fields">${field('limit','엄마 카드 한도 (원)',s.limit)}${field('hold','BC 보류금 (원)',s.hold)}
      <small>보류금을 수정하면 지금까지의 BC 승인·납부를 반영한 금액으로 맞춰요.</small></section></form>`,
      '<button type="submit" form="budget" class="primary wide">설정 저장</button>',sheet.open);
  }
  function rules(){
    show('기억한 분류',`<section class="panel list">${book.rules.map((r,i)=>`<div class="pair"><span>${esc(r.name)}<small>${r.type} · ${esc(r.cat)}</small></span>${btn('forget','해제','plain danger',`data-index="${i}"`)}</div>`).join('')||blank('거래를 기록할 때 ‘같은 거래처의 분류 기억’을 켜세요.')}</section>`);
  }
  const getRow=id=>id&&[...book.rows,...book.waiting].find(t=>t.id===id);
  function integer(str,signed=false){
    const v=str.trim();
    need(/^-?(?:\d{1,3}(?:,\d{3})+|\d{1,12})$/.test(v),'금액은 원 단위 숫자로 적어 주세요.');
    const n=Number(v.replaceAll(',',''));
    need(Book.amountOK(n)&&(signed||n>=0),'금액을 확인해 주세요.');return n;
  }
  function completed(message){
    const d=backlog.at(-1),detailNode=d?.node.querySelector('#detail');
    if(detailNode){detail(detailNode.dataset.source,!!d.node.querySelector('#older')?.checked);$('.scroll').scrollTop=d.offset}
    else if(d?.node.querySelector('#events')){events();$('.scroll').scrollTop=d.offset}
    else close();
    render();flash(message);
  }
  async function saveEntry(f){
    const cmd={};
    if(f.id==='memo'){cmd.text=$('#message').value}
    else{
      const original=getRow(f.dataset.id),source=$('#source').value,amount=integer(f.elements.amount.value)*Number(f.dataset.sign);
      need(amount!==0,'금액은 1원 이상으로 적으세요.');
      let name=f.elements.name.value.trim();
      if(!name&&source==='bank')name=amount>0?'국민은행 입금':'국민은행 출금';
      need(name,'사용처를 적어 주세요.');
      const date=f.elements.date.value.trim(),time=f.elements.clock.value.trim();
      need(Book.validDate(date)&&(!time||/^([01]\d|2[0-3]):[0-5]\d$/.test(time)),'날짜나 시각을 확인해 주세요.');
      cmd.row={id:original?.id||'',source,amount,name,date,time,cat:f.elements.category.value};
      if(source==='bc'&&$('#overseas').checked)cmd.row.overseas=true;
      const {selected,principal,fee,issue}=settlement(f);
      need(!issue,issue);
      if(selected.length){
        cmd.row.bcIds=[...f.linked];cmd.row.fee=fee;
        const unchanged=fee===original?.fee&&selected.length===original.bcIds.length&&original.bcIds.every(id=>f.linked.has(id));
        if(fee&&!unchanged&&
          !confirm(`국민은행 출금 ${won(-amount)}\nBC 승인 ${selected.length}건 ${won(principal)}\n차액 ${won(fee)}이 전부 해외결제 수수료가 맞나요?\n\n맞으면 차액만 소비에 더해요. 함께 낸 다른 승인이 있다면 취소하고 추가로 선택하세요.`))return;
      }else if(original?.bcIds)cmd.unlink=true;
      cmd.original=original;cmd.remember=$('#remember').checked;
    }
    const op=f.id==='memo'?'mom':'save';
    let result;
    try{result=await run(op,cmd)}catch(e){
      if(e.message!==duplicateMsg)throw e;
      if(!confirm('같은 날짜와 금액의 거래가 있어요. 별도 거래로 저장할까요?'))return;
      result=await run(op,{...cmd,confirm:true});
    }
    completed(result.message);
  }
  function transfer(){
    if(book.draft)return review();
    show('가져오기',`<section class="panel stack"><h2>이전 장부 또는 내역</h2><p>백업 JSON을 먼저 읽으면 직접 적은 내역과 분류를 유지하면서 빠진 거래만 더할 수 있어요.</p>
      ${btn('file',icon('file')+'파일 앱에서 선택','primary')}<small>가계부 JSON · CSV · TSV · TXT · 최대 12MB</small></section>
      <section class="panel fields"><b>문자·알림·표</b><label>가져올 출처 (표 파일 포함)${selectSource('bank')}</label>
      <textarea id="paste" placeholder="거래일, 거래처, 금액 또는 알림을 붙여 넣으세요." autocomplete="off" autocorrect="off" spellcheck="false"></textarea>
      ${btn('paste','가져올 내역 확인')}</section>`);
  }
  async function stage(text,kind,source){
    need(text,'가져올 내용이 없어요.');
    const key=kind==='seed'?'seed':kind==='backup'||text.startsWith('{')?'backup':'text';
    need(!text.startsWith('#가계부'),'알림 모음 파일은 관리 → 알림 파일 반영에서 선택하세요.');
    await run('stage',{kind:key,source,text});render();review();
  }
  function pick(mode){
    if(mode!=='notices'&&book.draft)return review();
    pendingFile={mode,source:$('#source')?.value||'bank'};
    picker.value='';
    // Let Files show all local text encodings, including files with an unknown UTI.
    if(sheet.open)sheet.append(picker);else document.body.append(picker);
    picker.click();
  }
  async function chosenFile(file,job){
    if(!file||!job)return;
    need(file.size<=12*1024*1024,'12MB 이하 파일을 선택하세요.');
    const data=new Uint8Array(await file.arrayBuffer());
    let text;
    const encoding=data[0]===255&&data[1]===254?'utf-16le':data[0]===254&&data[1]===255?'utf-16be':'utf-8';
    try{text=new TextDecoder(encoding,{fatal:true}).decode(data)}catch{
      try{text=new TextDecoder('euc-kr',{fatal:true}).decode(data)}catch{throw Error('읽을 수 없는 글자가 있어요. UTF-8로 저장하세요.')}
    }
    if(job.mode!=='notices'){
      text=text.trim();
      const seed=file.name.normalize('NFC')==='시작장부.json'&&text.startsWith('{')&&isStarter(text);
      return stage(text,seed?'seed':/\.json$/i.test(file.name)?'backup':'text',job.source);
    }
    let result;
    try{result=await store.notices(text,month)}catch(e){
      if(e.name!=='NoticeFormatError')throw e;
      show('알림 파일 확인',`<section class="panel stack"><b>${esc(e.message)}</b>
        <p>나의 iPhone → 가계부 → 알림.txt를 선택했는지 확인하세요. 파일을 쓰는 중이라면 잠시 후 다시 고르세요.</p>
        <p>각 알림은 #가계부와 날짜·시각으로 시작하고 #끝으로 끝나요. 제목과 부제는 비어도 돼요. 원본을 지우지 마세요.</p>
        ${btn('guide','자동 기록 연결 방법')}</section>`,btn('notices','알림 파일 다시 선택','primary wide'));
      return;
    }
    book=result.view;render();
    if(sheet.open)events();
    flash(book.notify?result.message.split(' · 장부 ')[0]:result.message);
  }
  function isStarter(text){
    try{return Book.validRepair(JSON.parse(text).rows.slice(-6))}catch{return false}
  }
  function review(auto=false,count=pageSize){
    const d=book.draft,selected=d.items.filter(i=>i.selected).length;
    const list=d.items.slice(0,count).map(({row,selected,warn,link},i)=>btn('toggle',icon(selected?'check':'circle')+
      `<span class="stretch"><span class="row entry">${entry(row,warn,false)}</span>${link?`<small>기존: ${esc(link.name)} · ${link.date} ${link.time||''}</small>`:''}</span>`,
      'select-row',`data-index="${i}" aria-pressed="${selected}"`)).join('');
    show('저장 전 확인',`<section class="panel list" id="review" data-count="${count}">
      ${metric('기존 유지',d.matched+'건')}${d.edited?`<p>수정한 ${d.edited}건은 이 기기 기록을 유지해요.</p>`:''}
      ${d.skipped?`<p class="danger">읽지 못한 ${d.skipped}건 · 직접 확인해 주세요.</p>`:''}
      ${metric('저장 후 전체',d.count+'건')}${d.canCarry?toggle('carry',d.carry+' 직접 설정 해제 · 자동 이월',auto):''}
      ${metric(month+' 예상 잔액',`<span id="prediction">${won(auto&&d.canCarry?d.carryBalance:d.balance)}</span>`)}${d.issue?`<p class="danger">${esc(d.issue)}</p>`:''}</section>
      <p class="hint">닫아도 선택한 내역이 남아요. 중복 후보는 기본으로 제외해요. 빠진 거래와 잔액을 확인해 주세요.</p>
      ${btn('discard','이 가져오기 비우기','plain danger')}
      <h3>선택 ${selected} / ${d.items.length}건</h3>
      <section class="panel list">${list||blank('더할 거래가 없어요.')}${d.items.length>count?btn('more',`내역 더 보기 · ${d.items.length-count}건 남음`,'plain wide',`data-count="${count}"`):''}</section>`,
      btn('apply',selected?`선택한 ${selected}건 저장`:'추가 거래 없이 확인 완료','primary wide',d.issue||!selected&&d.kind==='text'?'disabled':''));
  }
  function backupSheet(){
    show('장부 백업 내보내기',`<section class="panel stack"><h2>전체 ${book.rows.length}건</h2><p>거래, 분류 규칙, 월 설정, 대기 거래와 알림 중복 확인용 식별자를 일반 JSON으로 내보내요. 파일을 가진 사람은 내용을 볼 수 있어요.</p>
      ${book.draft?'<p class="danger">검토 중인 가져오기는 백업에 포함되지 않아요. 먼저 저장해 주세요.</p>':''}
      <p>공유 메뉴에서 <b>파일에 저장 → 나의 iPhone → 가계부 → 저장</b>을 선택하세요.</p>
      ${navigator.share?btn('export',icon('export')+'공유 메뉴에서 파일에 저장','primary'):''}${btn('download',icon('load')+'JSON 파일 다운로드',navigator.share?'soft':'primary')}
      <small>다운로드는 Safari 설정에 따라 iCloud Drive에 저장될 수 있어요. 설정 → 앱 → Safari → 다운로드에서 ‘나의 iPhone’을 선택하세요.</small></section>`);
  }
  async function exportFile(share){
    const {result}=await run('backup');
    const file=new File([result],'가계부-'+store.stamp().replace(/[: ]/g,'-')+'.json',{type:'application/json'});
    if(share){
      try{
        await navigator.share({files:[file]});close();flash('파일 앱에서 백업이 저장됐는지 확인하세요.');
      }catch(e){if(e.name!=='AbortError')flash('공유 메뉴를 열 수 없어요. 아래 JSON 파일 다운로드를 이용하세요.')}
      return;
    }
    const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=file.name;
    sheet.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    close();flash('다운로드에서 JSON 파일을 확인하세요.');
  }
  function stopCamera(){
    if(!camera)return;
    clearTimeout(camera.timer);camera.stream?.getTracks().forEach(t=>t.stop());camera.video.srcObject=null;camera=null;
  }
  function scan(){
    if(book.draft)return review();
    show('장부 QR 읽기',`<section class="panel stack"><b>PC에서 아이폰 설치 도우미를 여세요.</b><p>② 홈 화면판 장부 QR 보기 → 아래 카메라 켜기 → 허용. QR 전체를 화면 중앙에 맞추고 7장을 읽을 때까지 그대로 비춰 주세요.</p>
      <video playsinline muted autoplay hidden></video><progress value="0" max="7" aria-label="장부 QR 진행률"></progress><small id="camera-note">아이폰에서 추가한 거래가 있다면 백업 JSON을 먼저 읽으세요.</small>
      ${btn('start-camera','카메라 켜기','primary wide')}${btn('transfer','JSON 파일로 가져오기')}</section>`);
  }
  async function startCamera(){
    const video=$('video'),note=$('#camera-note'),start=$('[data-act=start-camera]');
    const session=camera={video},collect=store.scanner(),canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    start.hidden=true;note.textContent='카메라 권한을 확인하고 있어요.';
    function retry(message){
      if(session!==camera)return;
      stopCamera();note.textContent=message;start.hidden=false;start.textContent='카메라 다시 켜기';video.hidden=true;
    }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
      if(session!==camera){stream.getTracks().forEach(t=>t.stop());return}
      session.stream=stream;video.srcObject=stream;video.hidden=false;await video.play();
    }catch{return retry('카메라를 열지 못했어요. 카메라 사용을 허용하거나 PC의 시작장부.json을 선택하세요.')}
    if(session!==camera)return;
    note.textContent='QR을 중앙에 맞춰 주세요. 같은 장은 한 번만 읽어요.';
    const meter=$('dialog progress');meter.value=0;
    let previous='';
    async function frame(){
      if(session!==camera)return;
      try{
        if(video.readyState>=2){
          const w=video.videoWidth,h=video.videoHeight,side=Math.min(w,h),size=Math.min(side,920);
          if(canvas.width!==size)canvas.width=canvas.height=size;
          ctx.drawImage(video,(w-side)/2,(h-side)/2,side,side,0,0,size,size);
          const value=jsQR(ctx.getImageData(0,0,size,size).data,size,size,{inversionAttempts:'dontInvert'})?.data;
          if(value&&value!==previous){
            previous=value;
            if(!value.startsWith('HWB1:'))note.textContent='도우미 ②의 홈 화면판 장부 QR을 비춰 주세요.';
            else{
              const part=await collect(value);
              if(session!==camera)return;
              meter.max=part.total;meter.value=part.count;
              note.textContent=`${part.count} / ${part.total}장 확인 · 화면이 바뀌어도 계속 비춰 주세요.`;
              if(part.text){
                stopCamera();video.hidden=true;note.textContent='장부를 확인하고 있어요.';
                await task(async()=>{try{await stage(part.text,'seed','bank')}catch(e){start.hidden=false;note.textContent='저장할 수 없어요. 다시 확인해 주세요.';throw e}});return;
              }
            }
          }
        }
      }catch{return retry('장부 QR을 확인하지 못했어요. 화면 밝기와 QR 종류를 확인하고 다시 비춰 주세요.')}
      if(session===camera)session.timer=setTimeout(frame,160);
    }
    frame();
  }
  function guide(){
    show('알림과 단축어',`<section class="panel stack"><h2>알림을 모아 한 번에 반영해요</h2>
      <p>단축어가 알림을 아이폰의 파일에 모아요. 가계부에서 <b>알림 파일 반영</b>을 누르고 같은 파일을 고르면 새 내역만 읽어요. 홈 화면판이 닫힌 동안에는 장부 잔액이 바뀌지 않아요.</p>
      <p class="note">알림 파일은 일반 텍스트예요. ‘나의 iPhone’에만 두고 인증번호나 다른 계좌 알림이 들어가지 않도록 출처와 필터를 확인하세요.</p></section>
      <section class="panel stack"><h2>1. 공통 단축어 만들기</h2><ol>
      <li>파일 앱 → 둘러보기 → 나의 iPhone → … → 새로운 폴더 → <b>가계부</b>.</li>
      <li>단축어 → 단축어 탭 → ＋ → 이름을 <b>가계부 모으기</b>로 바꿔요.</li>
      <li>‘날짜’ 동작에서 현재 날짜를 선택하고 ‘날짜 포맷’ 동작을 추가해요. 날짜 포맷 → 사용자 설정 → <code>yyyy-MM-dd HH:mm:ss</code>로 지정하세요. 한국 시각을 기준으로 해요.</li>
      <li>‘텍스트’ 동작을 추가해 아래 세 줄을 넣어요. 대괄호 자리는 키보드 위 <b>변수 선택</b>에서 파란색 변수를 넣으세요.</li></ol>
      <pre>#가계부 [포맷 지정된 날짜]\n[단축어 입력]\n#끝</pre>
      <p>동작 검색에서 ‘파일에 추가’를 찾아 <b>텍스트 파일에 추가</b>를 선택해요. 입력은 위 <b>텍스트</b>, 폴더는 <b>나의 iPhone → 가계부</b>, 파일 경로는 <b>알림.txt</b>예요. 새 줄 추가를 켜고 파일 끝에 추가해요.</p>
      <p>파일 추가 다음에 마지막으로 <b>텍스트</b> 동작을 넣고 <b>OK</b>만 적어요. ⓘ → 개인정보 보호 → 잠겨 있는 동안 실행 허용을 확인하세요. 재시동한 뒤에는 한 번 잠금을 풀어 주세요.</p></section>
      <section class="panel stack"><h2>2. 자동화별로 연결하기</h2><p>단축어 → 자동화 → 기존 알림을 켜고 ‘즉시 실행’이 보이면 선택하세요. ‘텍스트’는 유지하고 예전 스크립트 실행을 지워요. ‘단축어 실행’ → <b>가계부 모으기</b> → 입력으로 바로 위 텍스트 결과를 선택하세요.</p>
      <b>KB스타뱅킹 · 주거래 통장 하나</b><p>알림을 수신할 앱은 <b>KB스타뱅킹</b>만 고르고 ‘필터 추가’는 비워 두세요. ‘제목에 결제 포함’을 넣으면 일반 입금과 출금이 빠질 수 있어요.</p>
      <pre>자동통장\n[제목]\n[부제]\n[본문]</pre><small>‘자동국민’도 같은 국민은행으로 읽어요. 아래 세 줄은 수신한 알림의 파란색 변수예요. KB스타뱅킹 → 전체메뉴 → 환경설정 → 알림설정 → 입출금 → 입출금 전체 · 금액 미지정 · 실시간.</small>
      <b>신한 SOL페이 · 전체 결제 알림</b><pre>자동신한\n[제목]\n[부제]\n[본문]</pre><small>마이 → 카드관리 → 카드사용알림 → 앱 알림 → 전체 결제. 제목·부제가 비어도 본문에 승인·취소와 금액이 있으면 읽어요. 광고·월간 리포트는 지울 필요 없어요.</small>
      <b>BC카드 · 국내와 해외 승인 문자</b><pre>자동BC\n[메시지의 콘텐츠]</pre><small>메시지 대화 상단에서 실제 발신번호를 확인하세요. 국내·해외 번호가 다르면 같은 자동화의 ‘보낸 사람’에 둘 다 추가하고, 취소도 받도록 ‘메시지 포함 내용’은 비워 두세요.</small>
      <small>설정 전 받은 문자는 한눈에 → BC카드 → 결제 문자 붙여넣기에서 한 건씩 추가하세요. 해외 원화(KRW) 승인은 문자 금액을 유지해요. 수수료가 붙으면 BC카드 → 국민은행 카드 대금에서 출금을 누르고 이번에 낸 승인을 모두 연결하세요.</small></section>
      <section class="panel stack"><h2>3. 금액 없이 시험하기</h2><p>시험용 단축어의 ‘텍스트’에 아래 두 줄을 쓰고 ‘단축어 실행’으로 가계부 모으기에 전달하세요. 처음에는 잠금을 풀고 실행해 폴더 접근을 허용해 주세요.</p>
      <pre>자동통장\n연결확인</pre><p>아래 버튼으로 알림.txt를 선택해 ‘연결 확인’이 뜨는지 보세요. 다시 같은 파일을 고르면 ‘추가 0건’이 정상이에요. 실제 잠금 중 수신은 다음 은행 알림 때 파일과 수신 기록을 함께 확인하세요.</p>
      <p class="note">은행 알림 자체가 없다면 KB 알림설정과 iPhone 알림 센터를, 알림은 왔지만 파일에 없다면 자동화와 폴더 권한을 확인하세요. 파일에 있는데 잔액이 그대로라면 관리 → 수신 기록에서 검토 대기·미인식을 확인하세요.</p>
      <p class="note">미인식이면 수신 시각과 원문을 대조하세요. 내역과 대기함에 없는 결제만 신한카드 → 결제 알림 붙여넣기 또는 BC카드 → 결제 문자 붙여넣기로 확인하세요. 본문이 빈 BC 알림은 메시지 앱의 원문을 확인하세요.</p>
      ${btn('notices','알림 파일 반영','primary')}</section>`);
  }
  function trial(){
    show('알림 인식 시험',`<section class="panel fields" id="trial"><label>출처${selectSource('bank')}</label><label>제목·부제·본문 또는 문자<textarea id="example" autocorrect="off" autocomplete="off" spellcheck="false">입금 1원\n입금 1원\n잔액 100원</textarea></label>
      ${btn('test','저장 없이 시험하기','primary')}<p class="result" role="status" id="test-result"></p></section>`);
  }
  function more(target){
    const n=Number(target.dataset.count)+pageSize,offset=$('.scroll')?.scrollTop;
    if($('#review'))review(!!$('#carry')?.checked,n);
    else if($('#events'))events(n);
    else if($('#detail'))detail($('#detail').dataset.source,!!$('#older')?.checked,n);
    else if(target.closest('.group'))groupList(target.closest('.group'),n);
    else $('#results').innerHTML=historyList(n);
    if($('.scroll'))$('.scroll').scrollTop=offset;
  }
  async function act(target){
    const {act,key,source,id,index,sign}=target.dataset;
    switch(act){
      case 'tab':page=key;render();scrollTo(0,0);break;
      case 'back':back();break;
      case 'close':back();break;
      case 'refresh':await reload(month,true);break;
      case 'restore':if(confirm('가장 최근 저장본을 읽을 수 없을 때만 직전 장부를 복구해요. 계속할까요?'))await reload(month,true,true);break;
      case 'prev':case 'next':case 'today':await reload(act==='today'?current():Book.shift(month,act==='prev'?-1:1));break;
      case 'filter':filter.source=source;render();break;
      case 'more':more(target);break;
      case 'detail':detail(source);break;
      case 'bc-message':cardMessage('bc');break;
      case 'shinhan-message':cardMessage('shinhan');break;
      case 'read-bc':case 'read-shinhan':readCard(source);break;
      case 'prepay':edit(null,'bank',{prepay:true});break;
      case 'payment':back();edit(getRow(id));break;
      case 'bc-select':{
        const f=$('#editor');
        if(f.linked.has(id))f.linked.delete(id);else f.linked.add(id);
        refreshSettlement(Math.max(5,$('#bc-choices').querySelectorAll('.approval').length));break;
      }
      case 'bc-more':refreshSettlement(+target.dataset.count+25);break;
      case 'unlink':$('#editor').linked.clear();refreshSettlement();break;
      case 'add':edit(null,source||((page==='history'&&filter.source!=='all')?filter.source:'bank'));break;
      case 'edit':edit(getRow(id));break;
      case 'sign':direction(+sign,$('#editor').elements.category.value);break;
      case 'set-today':$('#editor').elements.date.value=today();refreshSettlement();break;
      case 'remove':{
        const row=getRow($('#editor').dataset.id);
        if(confirm(`${row.name} · ${won(row.amount)}\n${row.warn?'대기함에서 제외할까요?':row.bcIds?'출금과 수수료를 삭제할까요? 연결된 승인은 남아요.':'이 거래를 삭제할까요?'}`))completed((await run('remove',{row,queue:!!row.warn})).message);
        break;
      }
      case 'mom':mom();break;
      case 'budget':budget();break;
      case 'rules':rules();break;
      case 'forget':await run('forget',book.rules[+index]);render();rules();break;
      case 'guide':guide();break;
      case 'events':events();break;
      case 'clear':await run('clearMissed',{count:book.missed});render();events();break;
      case 'trial':trial();break;
      case 'test':{
        const code={bank:'자동통장',bc:'자동BC',shinhan:'자동신한'}[$('#source').value];
        $('#test-result').textContent=(await run('test',{text:code+'\n'+$('#example').value})).message;break;
      }
      case 'transfer':stopCamera();transfer();break;
      case 'file':case 'notices':pick(act);break;
      case 'paste':await stage($('#paste').value.trim(),'text',$('#source').value);break;
      case 'scan':scan();break;
      case 'start-camera':startCamera().catch(report);break;
      case 'review':review();break;
      case 'toggle':{
        const offset=$('.scroll').scrollTop,auto=!!$('#carry')?.checked,count=+$('#review').dataset.count;
        await run('toggle',{id:book.draft.id,index:+index});review(auto,count);$('.scroll').scrollTop=offset;break;
      }
      case 'discard':if(confirm('검토 중인 가져오기만 비울까요?'))completed((await run('discard',{id:book.draft.id})).message);break;
      case 'apply':completed((await run('apply',{id:book.draft.id,version:book.version,auto:!!$('#carry')?.checked})).message);break;
      case 'backup':backupSheet();break;
      case 'export':case 'download':await exportFile(act==='export');break;
      case 'update':await update();break;
      case 'retry':location.reload();break;
    }
  }
  document.addEventListener('click',e=>{
    const target=e.target.closest('button[data-act]');
    if(target)task(()=>act(target));
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();if(!busy)back()});
  sheet.addEventListener('click',e=>{if(e.target===sheet&&!busy)back()});
  sheet.addEventListener('submit',e=>{
    e.preventDefault();const f=e.target;
    task(async()=>{
      if(f.id!=='budget')return saveEntry(f);
      const open=$('#auto')?.checked?null:integer(f.elements.opening.value,true);
      const result=await run('settings',{version:book.version,open,limit:integer(f.elements.limit.value),hold:integer(f.elements.hold.value)});
      completed(result.message);
    });
  });
  main.addEventListener('toggle',e=>{if(e.target.matches('.group[open]'))groupList(e.target)},true);
  document.addEventListener('input',e=>{
    if(e.target.matches('#editor [name=amount],#editor [name=name],#editor [name=date],#bc-search'))refreshSettlement();
    if(e.target.id==='search'){filter.search=e.target.value;$('#results').innerHTML=historyList()}
    if(e.target.id==='example')$('#test-result').textContent='';
  });
  document.addEventListener('change',e=>{
    const field=e.target;
    if(field.matches('#editor [name=category]'))refreshSettlement();
    switch(field.id){
      case 'all':filter.all=field.checked;$('#results').innerHTML=historyList();break;
      case 'hide-transfers':filter.hideTransfers=field.checked;$('#results').innerHTML=historyList();break;
      case 'older':detail('bank',field.checked);break;
      case 'auto':$('#budget').elements.opening.parentElement.hidden=field.checked;break;
      case 'carry':$('#prediction').textContent=won(field.checked?book.draft.carryBalance:book.draft.balance);break;
      case 'private':task(async()=>{try{await run('notify',{on:field.checked})}finally{field.checked=book.notify}});break;
      case 'source':
        if($('#editor'))direction();
        if($('#trial')){
          $('#test-result').textContent='';$('#example').value=field.value==='bank'?'출금 1원\n출금 1원':sources[field.value]+' 승인 1,200원 동네서점';
        }break;
    }
  });
  picker.onchange=()=>{
    const file=picker.files[0],job=pendingFile;pendingFile=null;picker.value='';document.body.append(picker);
    task(()=>chosenFile(file,job));
  };
  picker.oncancel=()=>{pendingFile=null;document.body.append(picker)};
  function cover(hidden){
    document.body.classList.toggle('covered',hidden);$('#mask').hidden=!hidden;
    if(hidden&&camera){stopCamera();scan()}
  }
  document.addEventListener('visibilitychange',()=>cover(document.hidden));
  window.addEventListener('pagehide',()=>cover(true));
  window.addEventListener('pageshow',()=>cover(false));
  function offline(text){
    installState=text;
    if($('#offline'))$('#offline').textContent=text;
    const button=$('[data-act=update]');
    if(button)button.lastChild.textContent=text==='새 버전 준비됨'?'새 버전 적용':'업데이트 확인';
  }
  async function setup(){
    if(!navigator.serviceWorker){offline('오프라인 미지원');return}
    try{
      const reg=registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      function track(){
        const worker=reg.installing;
        worker?.addEventListener('statechange',()=>{
          if(worker.state==='redundant'&&reg.active!==worker)offline(reg.active?'업데이트 재시도':'다시 열어 준비하세요');
          if(worker.state==='installed'&&reg.active)offline('새 버전 준비됨');
          if(worker.state==='activated')offline('오프라인 사용 가능');
        });
      }
      reg.addEventListener('updatefound',track);track();
      if(reg.active)offline(reg.waiting?'새 버전 준비됨':'오프라인 사용 가능');
      else if(!reg.installing&&!reg.waiting)offline('다시 열어 준비하세요');
      else navigator.serviceWorker.ready.then(r=>{if(r.scope===reg.scope)offline('오프라인 사용 가능')});
    }catch{offline('온라인에서 다시 확인')}
  }
  async function update(){
    if(!registration)await setup();
    if(!registration)throw Error('온라인 상태에서 다시 열어 주세요.');
    try{
      if(!registration.waiting)await registration.update();
      if(registration.installing){flash('새 화면을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요.');return}
      if(!registration.waiting){flash(registration.active&&installState!=='업데이트 재시도'?'현재 최신 버전이에요.':'오프라인 준비를 완료하지 못했어요. 인터넷 연결 후 다시 시도하세요.');return}
      navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
      registration.waiting.postMessage('use-new-shell');
    }catch{flash('지금은 업데이트를 확인할 수 없어요. 연결을 확인하세요.')}
  }
  function install(){
    main.innerHTML=`<section class="panel install stack"><div class="profile"><img class="mark" src="./card-dark-180.png" alt=""><span><h1>가계부</h1><small>홈 화면에 추가해서 시작하세요</small></span></div>
      <ol><li><span><b>Safari</b>에서 아래쪽 <b>… → 공유</b>를 눌러요. ${icon('export')} 모양이 보이면 바로 누르세요.</span></li>
      <li><span>아래로 내려 <b>홈 화면에 추가</b>를 찾아요. 없다면 맨 아래 <b>동작 편집</b>에서 추가하세요.</span></li>
      <li><span><b>웹 앱으로 열기</b>를 켜고 이름이 <b>가계부</b>인지 확인한 뒤 <b>추가</b>를 눌러요.</span></li>
      <li><span>홈 화면에서 흑백 카드 모양의 <b>가계부</b>를 열어요.</span></li></ol></section>
      <section class="panel stack"><h2>처음 한 번만 장부 옮기기</h2><p><b>이미 장부를 옮겼다면</b> 기존 아이콘 → 관리 → 장부 백업 내보내기 → 파일에 저장. 새 카드 아이콘에서 <b>이전 백업 읽기</b>로 그 JSON을 불러오세요. 건수와 잔액을 확인할 때까지 기존 아이콘을 두세요.</p>
      <p><b>처음 시작한다면</b> PC 도우미에서 <b>② 홈 화면판 장부 QR 보기</b>를 누르고 새 가계부에서 <b>장부 QR 읽기</b>를 선택하세요.</p>
      <small>웹 앱은 아이폰에 장부를 저장해요. 화면을 지우거나 기기를 바꾸기 전에 관리에서 백업하세요.</small></section>`;
  }
  if(iphone&&!standalone)install();
  else{
    setup();task(()=>reload());
    if(standalone)navigator.storage?.persist?.().catch(()=>{});
  }
})();
