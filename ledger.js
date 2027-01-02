// Local rules shared by the iOS app and the offline desktop edition.
function makeLedger() {
  'use strict';
  const sources = {bc:'BC카드', shinhan:'신한카드', mom:'엄마 카드', bank:'국민은행'};
  const cardKeys = ['bc','shinhan','mom'];
  const shinhanGoal = 300000;
  const icons = {'음식 및 음료':0,'도서 구입':1,'급식비(추정)':2,'기타 학교 납부금':2,
    '지자체 납부금':3,'기름값':4,'교통·시설':5,'선물':6,'게임·상품권':7,'생활·차량용품':8,
    '의료·미용':9,'구독료':12,'통신비':12,'보험료':11,'문화·여가':6,'쇼핑':8,'기타 소비':11,'미분류':11};
  const cardCats = Object.keys(icons);
  const schoolCats = ['급식비(추정)','기타 학교 납부금'];
  const deposits = ['급여','부수입','N빵 정산금','카드 환급','비상금 인출','계좌 이동','이자','기타 입금'];
  const savingCats = ['저축','투자','비상금 저축','계 납입'];
  const debits = ['카드 대금',...savingCats,'계좌 이동','송금',...cardCats];
  const pad = n => String(n).padStart(2,'0');
  const ymd = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const today = () => ymd(new Date());
  const prevDay = day => {const d=new Date(day+'T12:00:00'); d.setDate(d.getDate()-1); return ymd(d)};
  const shift = (m,n) => ymd(new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1)).slice(0,7);
  const validDate = s => typeof s==='string' && /^20\d\d-(0[1-9]|1[012])(-[0-3]\d)?$/.test(s)
    && (s.length===7 || ymd(new Date(s+'T12:00:00'))===s);
  const amountOK = n => Number.isSafeInteger(n) && Math.abs(n)<1e12;
  const clean = name => name.replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/(?:\d[\s*\-]?){7,}/g,'•••').replace(/\s+/g,' ').trim().slice(0,60);
  const norm = n => n.toLowerCase().replace(/\(주\)|주식회사|㈜|[\s()·.-]/g,'');
  const sum = rows => rows.reduce((a,t)=>a+t.amount,0);
  const uid = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
  const blank = () => ({format:'hanoon-1',rows:[],months:{},rules:[],reference:{}});
  const key = (src,amt) => src!=='bank' ? '카드' : amt>0 ? '입금':'출금';
  const categories = (src,amt) => src!=='bank' ? cardCats : amt>0 ? deposits:debits;
  // Older collectors removed the parentheses from (주)카카오페이. Manual
  // imports can also spell out that this transfer is to the user's own account.
  const kakaoCredit=/^(?:안내|계좌|통장)?주?카카오페이(?:머니)?(?:이체|인출|출금|에서이?|본인계좌)?(?:주)?$/;
  // A club payment is a transfer in the shared schema. Keep its purpose in
  // the payee and summaries so older scripts can still open the same ledger.
  const duesName=name=>/회비/.test(norm(name))&&!/연회비/.test(norm(name));
  const ownAccount=name=>/(?:내|본인(?:명의)?)(?:계좌|통장)/.test(norm(name));
  const isDues=t=>t.source==='bank'&&t.amount<0&&t.cat==='송금'&&duesName(t.name);
  const categoryLabel=t=>isDues(t)?'회비':t.cat;
  function category(src,name,amt,rules=[]) {
    const n=norm(name), a=Math.abs(amt);
    if(src==='bank' && amt>0) {
      const known=rules.find(r=>r.name===n && r.type==='입금');
      if(known) return known.cat;
      if(/급여|월급|상여금|성과급/.test(n)) return '급여';
      if(/정산|n빵|엔빵|더치페이/.test(n)) return 'N빵 정산금';
      if(/비상금/.test(n)) return '비상금 인출';
      if(/비씨|bc카드|카드환[급불]|카드취소/.test(n)) return '카드 환급';
      if(/이자/.test(n)) return '이자';
      if(/학교|시험|jlpt|한국사/.test(n)) return '부수입';
      if(ownAccount(n)||kakaoCredit.test(n)) return '계좌 이동';
      return '기타 입금';
    }
    if(src==='bank' && /신한(?:은행|카드|체크)/.test(n) && /선결제|즉시결제|대금|카드결제/.test(n))return '계좌 이동';
    if(src==='bank' && /선결제|즉시결제|카드대금|카드결제|비씨카드|bc카드|^비씨$/.test(n)) return '카드 대금';
    if(/학교|급식비|스쿨뱅킹/.test(n)) return a>=100000 && a<200000 ? schoolCats[0]:schoolCats[1];
    const known=rules.find(r=>r.name===n && r.type===key(src,amt));
    if(known) return known.cat;
    if(src==='mom'&&/^(밥|밥값|빵|빵집|과일|간식비|외식|외식비|식료품)$/.test(n))return '음식 및 음료';
    if(src==='bank') {
      if(/비상금/.test(n)) return '비상금 저축';
      if(/적금|연금저축|청약|정기예금/.test(n)) return '저축';
      if(/증권|주식|isa|투자|달러|환전/.test(n)) return '투자';
      if(/계납입|계모임납부/.test(n)) return '계 납입';
      if(ownAccount(n)) return '계좌 이동';
      if(duesName(n)||/송금|카카오페이/.test(n)) return '송금';
    }
    if(/mybox|마이박스|넷플릭스|유튜브프리미엄|구독료|티빙|멜론|디즈니플러스|스포티파이/.test(n)
        || (/^(네이버페이|npay|네이버paye?ments)$/i.test(n) && a===3300)) return '구독료';
    const tests = [
      [/교보문고|영풍문고|도서구입|알라딘|예스24|yes24|서점|문고/,'도서 구입'],
      [/주유|기름값|^기름$|에너지충전소|s오일|soil|셀프오일/,'기름값'],
      [/티머니|교통카드|시설공단|고속도로|동서고속|통행료|주차|교통비|철도|코레일|기차|버스|지하철|택시|카카오t|ktx|srt/,'교통·시설'],
      [/플로르|꽃집|꽃다발|플라워|선물/,'선물'],
      [/지자체|지방세|세입금|위택스/,'지자체 납부금'],
      [/게임|상품권|^스팀$|steam(?:games|powered|purchase)|^(?:미국|usa?)?steam(?:미국|usa?)?$/,'게임·상품권'],
      [/다이소|와이퍼|생활용품|차량용품|세차장|정비소/,'생활·차량용품'],
      [/병원|의원|치과|약국|미용|헤어|이발|피부과|^머리$|안과/,'의료·미용'],
      [/보험|메리츠|손해보험|현대해상|삼성화재/,'보험료'],
      [/통신|휴대폰요금|텔레콤|^skt|^kt요금|유플러스/,'통신비'],
      [/커피|카페|coffee|투썸|스타벅스|이디야|컴포즈|빽다방|메가mgc|베이커리|파리바게|뚜레쥬르|식당|식비|식사|점심|저녁|아침|식재료|음식|음료|간식|식품|식자재|배달|쿠팡이츠|배민|요기요|치킨|통닭|감자|떡볶이|김밥|떡집|맥도날드|버거|아웃백|피자|스시|초밥|샤브|국밥|냉면|족발|파스타|분식|베이글|삼겹|횟집|갈비|돈까스|국수|반점|맛집|제과/,'음식 및 음료'],
      [/영화|cgv|메가박스|공연|전시관/,'문화·여가'],
      [/올리브영|무신사|백화점|쿠팡/,'쇼핑']
    ];
    const test=tests.find(([r])=>r.test(n));
    return test ? test[1]:'미분류';
  }
  function groupName(t) {return schoolCats.includes(t.cat)?'학교 납부금':categoryLabel(t)}
  function subName(t) {
    const n=norm(t.name);
    if(schoolCats.includes(t.cat)) return t.cat;
    if(t.cat==='교통·시설') {
      if(/코레일|철도|기차|ktx|srt/.test(n))return '철도';
      if(/시설공단/.test(n))return '시설공단';
      if(/주차/.test(n))return '주차';
    }
    if(t.cat==='게임·상품권')return /상품권/.test(n)?'상품권':/게임/.test(n)?'게임':t.name;
    if(t.cat==='의료·미용')return /미용|헤어|머리|이발/.test(n)?'미용':/병원|약국|의원|치과/.test(n)?'의료':t.name;
    if(t.cat==='구독료' && (/mybox|마이박스/.test(n) || (/^네이버페이$/.test(n)&&Math.abs(t.amount)===3300)))return '네이버 MYBOX';
    if(t.cat==='선물' && /플로르/.test(n))return '꽃 · '+t.name;
    return t.name;
  }
  function group(rows,fn=groupName) {
    const map=new Map();
    for(const t of rows){const k=fn(t); if(!map.has(k))map.set(k,[]); map.get(k).push(t)}
    return [...map].map(([label,list])=>({label,list,total:sum(list),...Object.fromEntries(cardKeys.map(k=>[k,sum(list.filter(t=>t.source===k))]))}))
      .sort((a,b)=>b.total-a.total);
  }
  const barSize=g=>cardKeys.reduce((n,k)=>n+Math.max(0,g[k]),0);
  const bcPayment=t=>t.source==='bank'&&t.amount<0&&t.cat==='카드 대금'&&!/신한(?:은행|카드|체크)/.test(norm(t.name));
  const affectsHold=t=>t.source==='bc'||bcPayment(t);
  const feeLabel='해외결제 수수료';
  const validID=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
  // A link settles whole authorizations. Verify the confirmed difference on
  // every write/restore rather than silently repricing a fee after an edit.
  function checkPayments(rows){
    const payments=rows.filter(t=>t.bcIds);
    if(!payments.length)return;
    const byID=new Map(rows.map(t=>[t.id,t])),used=new Set();
    for(const p of payments){
      let principal=0;
      for(const id of p.bcIds){
        const a=byID.get(id);
        if(!a||a.source!=='bc'||a.amount<=0)throw Error('카드 대금에 연결한 BC 승인이 없어요. 승인도 함께 선택하거나 출금에서 연결을 먼저 해제하세요.');
        if(used.has(id))throw Error('이미 카드 대금에 연결한 BC 승인이에요. 같은 승인은 한 번만 연결할 수 있어요.');
        if(a.date>p.date)throw Error('국민은행 출금일 이후의 승인은 연결할 수 없어요. 날짜를 확인해 주세요.');
        used.add(id);principal+=a.amount;
      }
      if(principal+p.fee!==-p.amount)throw Error('연결된 BC 승인 합계와 수수료가 출금액과 달라요. 카드 대금에서 연결을 확인하세요.');
    }
  }
  function summary(db,m) {
    const rows=db.rows.filter(t=>t.date.startsWith(m)), bank=rows.filter(t=>t.source==='bank');
    const cards=rows.filter(t=>t.source!=='bank'), bc=cards.filter(t=>t.source==='bc'), mom=cards.filter(t=>t.source==='mom');
    const shinhan=cards.filter(t=>t.source==='shinhan'),shinhanUsed=sum(shinhan);
    const shinhanLeft=Math.max(0,shinhanGoal-shinhanUsed);
    const ins=bank.filter(t=>t.amount>0), outs=bank.filter(t=>t.amount<0);
    const saves=outs.filter(t=>savingCats.includes(t.cat));
    const paid=outs.filter(t=>t.cat==='카드 대금');
    // A fee is a spending slice of the existing debit, never a second bank row.
    const fees=paid.filter(t=>t.fee).map(t=>({source:'bank',cat:feeLabel,amount:-t.fee}));
    const spend=outs.filter(t=>cardCats.includes(t.cat)||isDues(t)).concat(fees);
    const sends=outs.filter(t=>t.cat==='송금'&&!isDues(t));
    const months=Object.keys(db.months).filter(k=>k<=m).sort().reverse();
    const anchor=f=>months.find(k=>db.months[k][f]!==undefined);
    const first=anchor('open'), capKey=anchor('limit'), holdKey=anchor('hold');
    const opening=first?db.months[first].open+sum(db.rows.filter(t=>t.source==='bank' && t.date>=first && t.date.slice(0,7)<m)):null;
    const limit=capKey?db.months[capKey].limit:300000;
    // After a manual correction, only subsequent entries change the estimate.
    const fixed=holdKey?db.months[holdKey]:{hold:0};
    const included=new Set(fixed.included||[]);
    let hold=fixed.hold;
    const changes=db.rows.filter(t=>affectsHold(t) && t.date.slice(0,7)<=m &&
      (!holdKey || t.date>=holdKey) && !included.has(t.id));
    // A payment missing its clock must not be applied ahead of the same day's purchases.
    const daily=new Map();
    for(const t of changes)daily.set(t.date,(daily.get(t.date)||0)+t.amount+(t.fee||0));
    for(const day of [...daily.keys()].sort())hold=Math.max(0,hold+daily.get(day));
    const balance=opening===null?null:opening+sum(bank), own=balance===null?null:balance-hold;
    const remaining=Math.min(limit,Math.max(0,limit-sum(mom)));
    const prior=shift(m,-1), last=db.rows.filter(t=>t.source==='bc' && t.date.startsWith(prior));
    const previous=last.length?sum(last):db.reference[prior];
    // The budget is the recorded KB balance. Holds and card limits are separate indicators.
    return {rows,bank,ins,outs,cards,bc,shinhan,shinhanGoal,shinhanUsed,shinhanLeft,mom,paid,saves,spend,sends,opening,limit,hold,holdKey,balance,own,remaining,
      total:balance,fees:-sum(fees),previous,shared:sum(ins.filter(t=>t.cat==='N빵 정산금'))};
  }
  function validRow(t) {
    return t && validID(t.id) && validDate(t.date)
      && (!t.time || typeof t.time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))
      && Object.keys(sources).includes(t.source) && typeof t.name==='string' && !!t.name.trim() && t.name.length<=60
      && amountOK(t.amount) && t.amount!==0 && categories(t.source,t.amount).includes(t.cat)
      && (t.overseas===undefined || t.source==='bc'&&t.overseas===true)
      && (t.bcIds===undefined&&t.fee===undefined || bcPayment(t)&&t.date.length===10&&Array.isArray(t.bcIds)
        && t.bcIds.length>0&&t.bcIds.every(validID)&&amountOK(t.fee)&&t.fee>=0&&t.fee < -t.amount);
  }
  function checked(db) {
    const bad=()=>{throw new Error('한눈 가계부 백업 파일의 형식이나 금액을 확인해 주세요.')};
    // Older phone versions validate only the original sources in rows. They
    // preserve extra fields, including when exporting the shared local file.
    if(db && db.shinhanRows!==undefined){
      const {shinhanRows, ...base}=db;
      if(!Array.isArray(base.rows)||!Array.isArray(shinhanRows)||!shinhanRows.every(t=>t&&t.source==='shinhan'))bad();
      db={...base,rows:base.rows.concat(shinhanRows)};
    }
    if(!db || db.format!=='hanoon-1' || !Array.isArray(db.rows) || db.rows.length>100000 || !Array.isArray(db.rules) ||
      !db.months || !db.reference || typeof db.months!=='object' || typeof db.reference!=='object' || Array.isArray(db.months) || Array.isArray(db.reference)) bad();
    const ids=new Set();
    for(const t of db.rows) {if(!validRow(t) || ids.has(t.id))bad();ids.add(t.id)}
    if(db.rows.reduce((a,t)=>a+Math.abs(t.amount),0)>Number.MAX_SAFE_INTEGER-1e12)bad();
    checkPayments(db.rows);
    for(const [m,v] of Object.entries(db.months)) {
      if(!validDate(m)||m.length!==7||!v||typeof v!=='object'||Array.isArray(v))bad();
      for(const [k,n] of Object.entries(v)){
        if(k==='included' && Array.isArray(n) && n.every(id=>typeof id==='string'&&id.length<=100))continue;
        if(!['open','limit','hold'].includes(k)||!amountOK(n)||(k!=='open'&&n<0))bad();
      }
    }
    for(const [m,n] of Object.entries(db.reference))if(!validDate(m)||m.length!==7||!amountOK(n))bad();
    for(const r of db.rules)if(!r||!['카드','출금','입금'].includes(r.type)||typeof r.name!=='string'||r.name.length>60 ||
      !categories(r.type==='카드'?'bc':'bank',r.type==='출금'?-1:1).includes(r.cat))bad();
    return db;
  }
  function duplicate(rows,t) {
    return rows.some(r=>{
      if(r.source!==t.source || r.amount!==t.amount || r.date.slice(0,7)!==t.date.slice(0,7))return false;
      if(r.date.length===7||t.date.length===7)return true;
      if(r.date!==t.date)return false;
      if(r.time && t.time && r.time!==t.time){
        // A delayed KB push can carry its receipt time instead of the transfer time.
        const a=norm(r.name),b=norm(t.name);
        if(a===b)return true;
        if(t.source!=='bank')return false;
        if([a,b].some(n=>/^국민은행(?:입금|출금)$/.test(n)))return true;
        // A manually recorded prepayment can have a different label and time in the bank push.
        if(t.amount<0 && r.cat==='카드 대금' && t.cat==='카드 대금')return true;
        if(t.amount<0&&[r,t].some(x=>x.cat==='계좌 이동')&&[r,t].every(x=>['계좌 이동','미분류','송금'].includes(x.cat)))return true;
        if(t.amount<0&&(isDues(r)||isDues(t)))return [a,b].every(n=>duesName(n)||/카카오뱅크/.test(n));
        return t.amount>0&&kakaoCredit.test(a)&&kakaoCredit.test(b);
      }
      return true; // same amount/day with uncertain merchant text: offer review, never silently discard
    });
  }
  // A typed memo is one explicit mom-card transaction. Keep this shorthand
  // separate from push/OCR parsing: a bare number there can be a balance.
  function momMemo(input,date,rules=[]){
    const line=input.normalize('NFKC').trim().replace(/[−–]/g,'-');
    if(!validDate(date)||!line||line.length>100||/[\r\n\u2028\u2029]/.test(line))return null;
    const text=line.replace(/^(?:취소|환불)\s+|\s+(?:취소|환불)$/g,'').trim();
    // Separate a single trailing amount. Require a space for names ending in
    // a digit (GS25 2100), but also accept short notes like 커피4500.
    const money=text.match(/(^|\s+|[가-힣])(-?)(?:₩\s*)?((?:\d{1,8}만\s*)?(?:\d{1,9}천\s*)?(?:\d{1,10}백\s*)?(?:\d{1,3}(?:,\d{3})+|\d{1,12})?)\s*원?$/);
    if(!money||!money[3])return null;
    const [,boundary,minus,digits]=money;
    const place=text.slice(0,money.index+boundary.length).trim();
    // A store name alone (이마트24) is not a purchase. Don't read the tail of
    // a malformed amount or a second purchase as the amount of the whole note.
    if(boundary.trim()&&(minus||/^\d{1,2}$/.test(digits)))return null;
    if(!place||place.length>60||!/[가-힣a-z]/i.test(place)||/[.,+\-₩:/]$|취소|환불/.test(place))return null;
    if(/\d{3}|\d[,.]\d|\d\s*[원만천백+/:]|(?:^|\s)[-₩]?\d+(?:\s|$)/.test(place))return null;
    let value=0,upper=1e12;
    for(const part of digits.replace(/,/g,'').match(/\d+[만천백]?/g)){
      const unit=({만:10000,천:1000,백:100})[part.slice(-1)]||1;
      const n=parseInt(part,10)*unit;
      if(!n||n>=upper)return null;
      value+=n;upper=unit;
    }
    const amount=(text!==line||minus?-1:1)*value;
    const name=clean(place),cat=category('mom',name,amount,rules);
    const t={id:uid(),source:'mom',date,time:'',name,amount,cat};
    return validRow(t)?t:null;
  }
  function detect(s){
    if(/(?:^|[,;\t])\s*"?(?:입금|출금)(?:액|금액)?(?:\(원\))?"?\s*(?=[,;\t]|$)/m.test(s)&&/거래일|거래시각|거래내용/.test(s))return 'bank';
    if(/엄마\s*카드/.test(s))return 'mom';
    if(/신한\s*(?:카드|체크|SOL\s*(?:페이|Pay)|쏠페이|\(?[\d*]{4}\)?\s*(?:승인|취소))/i.test(s)&&!/KB스타뱅킹|국민은행|입금|출금|선결제|즉시결제|카드\s*대금/.test(s))return 'shinhan';
    return /KB스타뱅킹|KB\s*\d{1,2}\/\d{1,2}\s+\d{1,2}:\d\d|입출금|거래후잔액|국민은행|계좌잔액|(?:입금|출금)\s*[:₩+-]?\s*[\d,]+\s*원|[\d,]+\s*원\s*(?:입금|출금)|(?:선결제|카드대금)\s|[+-]\s*[\d,]+\s*원\s*(?:\d{1,2}:\d\d\s*)?잔액/i.test(s)?'bank':'bc';
  }
  const blocked=/광고|인증|비밀\s*번호|로그인|승인\s*번호|OTP|거절|실패|미승인|예정|이벤트|차단|지급정지|미납|권유|보안카드|해외(?!주식)|USD|EUR|JPY|CNY|달러결제|https?:|참여하기|포인트적립|단기카드대출|잔액부족|신청완료|대출한도/i;
  const skip=/^(?:합계|누적|이용합계|사용합계|승인합계|총\s*(?:\d+\s*건|금액|이용|사용|결제|입금|출금)|이번\s*달|결제예정|이용한도|가용한도|잔[액고]|출금가능|이용가능|이용내역|거래내역|조회기간|청구금액|이용금액\s*합계|상세보기|매출전표|전체내역|입출금내역|최근\s*\d+개월|최근거래|카드이용내역|내역조회|스크롤|조회결과)/;
  const dateRE=/(?:^|\s|\[|\()(?:(20\d\d|\d\d)\s*[./년-]\s*)?(1[0-2]|0?[1-9])\s*[./월-]\s*(3[01]|[12]\d|0?[1-9])(?:\s*일|\.)?(?!\d)(?:\s*\([월화수목금토일]요일?\)|\s*\([월화수목금토일]\))?/;
  const timeRE=/(오[전후]\s*)?([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?/;
  function invalidClock(s){
    if(/\d+\s*시(?:\s|\d|$)/.test(s))return true;
    return Array.from(s.matchAll(/(오[전후]\s*)?(\d+)\s*:(\d+)(?::(\d+))?/g)).some(([,period,h,m,sec])=>
      h.length>2||Number(h)>23||period&&(Number(h)<1||Number(h)>12)||!/^[0-5]\d$/.test(m)||sec!==undefined&&!/^[0-5]\d$/.test(sec));
  }
  const normalizeClock=s=>s.replace(/(\d{1,2})\s*시\s*([0-5]?\d)\s*분/g,(_,h,m)=>h+':'+pad(m));
  const moneyRE=/(?:[+−-]\s*)?[₩￦]?\s*(?:\d{1,3}(?:,\d{3})+|\d{1,12})\s*원/g;
  const signed = s=>Number(s.replace(/[\s,₩￦원]/g,'').replace(/−/g,'-'));
  function datePart(text,base,notice=false){
    const r=text.match(dateRE);
    if(r){
      const month=+r[2], b=+base.slice(5,7);
      const year=r[1]?2000+(+r[1]%100):+base.slice(0,4)+(b===1&&month===12?-1:b===12&&month===1?1:0);
      return {date:`${year}-${pad(month)}-${pad(r[3])}`,match:r[0]};
    }
    const relative=text.match(notice?/(?:^|\s)(오늘|어제)(?=\s|$)/:/^(오늘|어제)(?=\s|$)/);
    if(relative){
      const day=notice?base:today();
      return {date:relative[1]==='오늘'?day:prevDay(day),match:relative[0]};
    }
    return null;
  }
  function timePart(text){
    const r=text.match(timeRE);if(!r)return '';
    const h=r[1]?(+r[2]%12+(r[1].includes('후')?12:0)):+r[2];
    return pad(h)+':'+r[3];
  }
  function merchant(text){
    return clean(text.trim().replace(/\[Web발신\]|\[(?:비씨|BC|KB|KB국민|국민)(?:은행|카드)?\]/gi,' ')
      .replace(/^(?:비씨카드|BC카드)\s*(?=(?:선결제|즉시결제|대금|환급|결제대금))/i,'BC카드·')
      .replace(/^(?:(?:KB)?국민은행|KB스타뱅킹|KB스타알림|페이북(?:\/ISP)?|BC\s*바로(?:카드)?|비씨카드|BC카드|BC|신한\s*(?:카드|체크(?:카드)?|SOL\s*페이|쏠페이)|엄마\s*카드|KB\s*Pay)(?:\s*\(?[\d*]{4}\)?)?(?=\s|$|승인|사용|취소|입금|출금|결제)/i,' ')
      .replace(/(?:\d{2,}[\s*-]){2,}[\d*]+|[\d*]*\*{2,}[\d*]+|[가-힣]{1,3}\*[가-힣]*님?|[가-힣]{2,4}님\s/g,' ')
      .replace(/(?:결제|사용|승인)\s*취소|일시불|일시\s*접수|전체취소|승인완료|결제완료|이용내역|이체완료|거래시각|거래일시|거래금액|거래내용|이용금액|가맹점명?|이용일시|이용처|카드승인|\d+개월\s*할부/g,' ')
      .replace(/(?:^|\s)(?:승인|결제|사용|입금|출금|이체|취소|환불|일시|접수|완료|카드|자동이체|인터넷|모바일|오픈뱅킹|체크|정상)(?=\s|$|:)/g,' ')
      .replace(/^[|:·\s,;\-+\]()\[]+|[|:·\s,;\-+()[\]]+$/g,'').replace(/에서$/,'').replace(/\s+\d{4}$/,'').replace(/^BC카드·/,'BC카드 ').trim());
  }
  function csvCells(line,sep){
    const cells=[''];let quote=false;
    for(let i=0;i<line.length;i++){
      if(line[i]==='"'){
        if(quote && line[i+1]==='"'){cells[cells.length-1]+='"';i++}else quote=!quote;
      }else if(line[i]===sep && !quote)cells.push('');else cells[cells.length-1]+=line[i];
    }
    return cells.map(s=>s.trim());
  }
  // A KB push can put the direction and amount in the title, and the name in
  // the body. A KB SMS can omit 원 altogether. Never infer a transaction from
  // the last number: it may be a balance, a phone number or an account suffix.
  const balanceTag=/((?:거래|입금|출금|이체)\s*[전후]|출금\s*가능|현재|예금|기존|이전)?\s*잔\s*[액고]\s*[:：]?\s*([+\-₩]?\s*[\d,*•]+\s*원?|미표시|비공개|표시\s*안\s*함|숨김|[-—]+(?=\s|$))/g;
  const bankLabels=/(?:(?:출금|입금|상대|거래)[ \t]*(?:은행(?:명)?|계좌(?:번호)?|통장)|(?:입금|출금)자(?:명)?)[ \t]*[:：]?/g;
  const bankChannel=/(?:전자금융|인터넷(?:뱅킹)?|텔레뱅킹|오픈뱅킹|폰뱅킹|모바일|스마트뱅킹|자동이체|이체|타행|자동|기일|현금|대체|ATM|CD|CMS)[ \t]*(?=입금|출금)/gi;
  // Available funds are neither a withdrawal nor the closing balance. Only
  // remove a complete labeled field, never an unqualified '출금 가능' offer.
  const availableFunds=/출금[ \t]*가능[ \t]*금액[ \t]*:?[ \t]*(?:\d{1,3}(?:,\d{3})+|\d{1,12}|[*•]+)[ \t]*원(?=\s|$)/g;
  const pendingText=/정정|대기|보류|예약|예고|미\s*(?:처리|결제|완료|반영|확정|승인|출금|입금)|요청|부탁|(?:처리|진행|확인)\s*중|(?:처리|완료|승인|진행|실행|결제|이체|입금|출금)\s*(?:되지|안\s*됐|전(?!\s*잔))|실\s*패|오류|거부|불가|신청|잠시\s*후/;
  const bankSummary=/총\s*(?:입금|출금|금액|누계|액|\d[\d,]*\s*(?:건|원))|(?:월간|주간|일간|월별|이번\s*달|금일|오늘)\s*(?:입금|출금)\s*액|합산|누계|(?:입금|출금)\s*(?:한도|건수)|입금\s*가능|예\s*정|(?:입금|출금|이체)\s*(?:(?:하지|되지)\s*않|(?:한|된)\s*(?:돈|내역|금액|거래)(?:은|는|이|가)?\s*없)/;
  const bankBlocked=/출금\s*가능(?!\s*잔액)|거래정지|부족|환율|유효기간|가상계좌\s*발급|미입금|입금\s*(?:필요|하세요|전용)|입금하실|납부하실|한도|예상|사전\s*안내|제한|혜택|증정|이상\s*(?:입금|출금)|받으세요|받기|보내세요|입금해|\d\s*원\s*(?:이상|이하|초과|미만|부터|까지|당|마다)/;
  // Detect obscured prices before removing masked accounts or card numbers.
  const hiddenPrice=/[*xX●○◯∙•][\d,*xX●○◯∙•]*\s*원|(?:입금|출금|금액|승인|취소)\s*:?\s*[+\-₩]?\s*[\d,]*[*xX●○◯∙•]+[\d,*xX●○◯∙•]*\s+\d[\d,]*(?:\s*원|(?=\s|$))|금액\s*:?\s*(?:비공개|숨김|미표시)/;
  const brokenPrice=/\d\s*[억만천백]\s*(?:\d|원)|\d\s*[,\.]\s+\d[\d,]*\s*원|\d\s*\.\s*\d+\s*원|(?:^|\s|:)[+\-₩]?\s*[,\.]\s*\d[\d,]*\s*원/;
  function bankFields(text){
    return text.normalize('NFKC').replace(/[●○◯∙•]/g,'*').replace(/[\[\]()|]/g,' ')
      .replace(/(?:통합\s*)?입\s*[·\/\-]?\s*출금\s*(?:통장|알림|내역|통지|거래)?/g,' ').replace(balanceTag,' ').replace(bankLabels,' ');
  }
  // Only fixed labels reach diagnostics, even for a hidden or blocked push.
  function bankHint(text){
    const body=text.normalize('NFKC').replace(/[●○◯∙•]/g,'*').replace(availableFunds,' ');
    if(body.length>650)return '알림이 너무 김';
    if(blocked.test(body)||pendingText.test(body)||bankBlocked.test(body)||bankSummary.test(body))return '입출금 외 문구 포함';
    const rest=bankFields(body);
    if(!/입금|출금/.test(rest))return '입금·출금 표시 확인';
    if(rest.includes('입금')&&rest.includes('출금'))return '입금·출금 동시 표시';
    if(hiddenPrice.test(rest))return '거래 금액 가림';
    if(!/\d\s*원|(?:입금|출금)\s*[:₩+\-]?\s*\d|\d\s*(?:입금|출금)/.test(rest))return '거래 금액 없음';
    if((rest.match(/\d\s*원/g)||[]).length>1)return '여러 금액 확인';
    return '금액·날짜 형식 확인';
  }
  // Only suggest a self-transfer for this specific KB open-banking layout.
  // A name, a Toss payment, a matching amount or a nearby card swipe is not enough.
  function ownTossTransfer(body,name,dir){
    const line=body.replace(/[●○◯∙•]/g,'*').match(/^[ \t]*([가-힣])(\*{1,2})([가-힣])님[ \t]+\d{1,2}\/\d{1,2}[ \t]+\d{1,2}:\d\d[ \t]+\d{4,6}-\*{2,3}-\*{2,6}\d{2,4}[ \t]+(토스[ \t]*([가-힣]{3,4}))[ \t]+오픈뱅킹[ \t]*(입금|출금)[ \t]*\d/m);
    if(!line)return false;
    const [,first,mask,last,payee,recipient,side]=line;
    return dir===side && norm(name)===norm(payee) && recipient.length===mask.length+2 && recipient.startsWith(first) && recipient.endsWith(last);
  }
  function bankNotice(body,base){
    body=body.replace(availableFunds,' ');
    if(!validDate(base)||base.length!==10||blocked.test(body)||body.length>650||pendingText.test(body)||bankBlocked.test(body)||bankSummary.test(body))return null;
    // 체크카드취소 can be the description of a posted KB credit. Allow that
    // label once, never a cancelled transfer or an unposted card message.
    const refund=/취\s*소/.test(body);
    if(refund){
      const label=/체크\s*카드\s*(?:(?:승인|결제|사용)\s*)?취\s*소/;
      if(/취\s*소/.test(body.replace(label,'')))return null;
      body=body.replace(label,'체크카드취소');
    }
    if(/(?:입금|출금)\s*[을이가]?\s*(?:하면|하시면|하시기|바랍니다|해\s*주|부탁|유도|예상|필요|동의|할\s*경우|시\s*(?:혜택|지급)|되지|안\s*됨|불가)|드립니다|드려요/.test(body))return null;
    // Do not treat the tail of a written-out sum or a separate fee as a transfer.
    body=body.replace(/(?:이체\s*)?수수료\s*[:：]?\s*0\s*원/g,' ');
    if(brokenPrice.test(body)||/수수료|이자율|적립|\d\s*%/.test(body))return null;
    let after,balances=0;
    let s=body.replace(/\[?Web발신\]?|\[?(?:KB\s*)?(?:스타뱅킹|국민은행|스타알림)\]?|\[(?:KB|국민)\]|\bKB(?=\s*\d{1,2}\/)/gi,' ')
      .replace(/(?:\(주\)\s*)?카카오페이(?:\s*\(주\))?/g,'카카오페이')
      .replace(/[●○◯∙•]/g,'*').replace(/(\d\s*일?\.?)[ \t]*\([월화수목금토일](?:요일)?\)/g,'$1 ')
      // KB addresses the account holder before the timestamp, not the payee.
      .replace(/^[ \t]*[가-힣]\*{1,3}[가-힣]{0,2}님[ \t]+(?=\d{1,2}\/\d{1,2}\s+\d{1,2}:\d\d)/gm,'')
      .replace(/[\[\]()|]/g,' ')
      .replace(/^\s*(?:KB|국민|알림|제목|부제|본문)\s*$/gim,' ').replace(/^[ \t]*KB[ \t]+(?=[\d입출])/gim,' ')
      .replace(/(?:통합\s*)?입\s*[·\/\-]?\s*출금\s*(?:통장|알림|내역|통지|거래)?/g,' ')
      .replace(/(?:1588|1599|1644)\s*-?\s*9999\b/g,' ')
      // Preserve the payee in “(내 계좌)\n잔액 …”. A balance heading may
      // include 계좌, but it must not eat the end of the previous field.
      .replace(/((?:내|본인(?:[ \t]*명의)?)[ \t]*)?(?:통장|계좌)(?=[ \t]*잔\s*[액고])/g,(field,owner)=>owner?field:' ')
      .replace(balanceTag,(_,kind='',raw)=>{
        // An available balance or a masked balance is not a closing balance.
        if(/가능|기존|이전|전/.test(kind))return ' ';
        balances++;
        if(/^[+\-₩]?\s*(?:\d{1,3}(?:,\d{3})+|\d{1,12})\s*원?$/.test(raw.trim()))after=signed(raw);
        return ' ';
      });
    if(balances>1||hiddenPrice.test(s)||/\d[*xX]+\s+\d[\d,]*\s*(?:입금|출금)/.test(s))return null;
    // An own-account label on the sending account does not identify the
    // recipient. Keep it when it is the payee, not when it is the origin.
    const ownSide=/출금/.test(s.replace(bankLabels,' '))?'출금':'입금';
    s=s.replace(/(입금|출금)[ \t]*(?:계좌(?:번호)?|통장)\s*:?\s*(?:내|본인(?:[ \t]*명의)?)[ \t]*(?:계좌|통장)/g,(m,side)=>side===ownSide?' ':m)
      .replace(/(보낸|받는|받으신|받으시는)\s*(?:분|사람)\s*:?\s*(?:내|본인(?:[ \t]*명의)?)[ \t]*(?:계좌|통장)/g,(m,who)=>(who==='보낸')===(ownSide==='출금')?' ':m)
      .replace(/(?:내|본인(?:\s*명의)?)\s*(?:계좌|통장)에서(?=\s|\d)/g,' ')
      .replace(bankLabels,' ').replace(bankChannel,' ')
      .replace(/(?:계좌(?:번호)?|통장)\s*[:：]?\s*\d{3,6}-\d{2,3}-\d{4,8}\b/g,' ')
      .replace(/(?:(?:계좌(?:번호)?|통장)\s*[:：]?\s*)?(?:[\d*•xX-]*[*•xX]{2,}[\d*•xX-]*|\b\d{3,6}-\d{2,3}-\d{4,8}\b)/g,' ')
      .replace(/^[ \t]*(?:계좌(?:번호)?|통장)[ \t]*:[ \t]*$/gm,' ')
      .replace(/카카오페이(머니)?에서\s*(?=[+₩\d])/g,'카카오페이$1 ')
      .replace(/(\d\s*원)(?:입니다|이에요|예요|[이을](?=\s*(?:입금|출금)))/g,'$1 ')
      .trim();
    // Discard only a simple heading paired with exactly one valid matching
    // price. Reject conflicting signs, directions, and multiple actual details.
    const [headline,...rest]=s.split('\n').map(v=>v.trim()).filter(Boolean);
    const heading=(headline||'').replace(/^(\d[\d,]*\s*원?)\s*(입금|출금)(?:\s*알림)?$/,'$2 $1').match(/^(입금|출금)\s*(?:알림|안내|금액)?\s*[:：]?\s*(\d{1,3}(?:,\d{3})+|\d{1,12})\s*(원?)$/);
    if(heading&&rest.length){
      let detail=rest.join(' ');
      if(heading[3]&&!/\d\s*원/.test(detail)){
        // Some KB titles include 원 and repeat the price as an SMS-style bare
        // number next to the direction. Check the entire amount, not a suffix.
        const bare=detail.match(/(?:^|\s)(?:(입금|출금)\s*:?\s*(\d[\d,]*)|(\d[\d,]*)\s*(입금|출금))(?=\s|$)/);
        if(bare){
          if((bare[1]||bare[4])!==heading[1]||signed(bare[2]||bare[3])!==signed(heading[2]))return null;
          detail=detail.replace(bare[0],' '+heading[1]+' '+(bare[2]||bare[3])+'원 ');
        }
        const amountField=detail.match(/(?:거래\s*)?금액\s*:?\s*(\d[\d,]*)(?=\s|$)/);
        if(amountField&&signed(amountField[1])===signed(heading[2]))detail=detail.replace(amountField[0],amountField[1]+'원 ');
      }
      const prices=detail.match(/\d[\d,]*\s*원/g)||[];
      if(prices.length===1&&signed(prices[0])===signed(heading[2])){
        if(detail.includes(heading[1]==='입금'?'출금':'입금'))return null;
        s=(detail.includes(heading[1])?'':heading[1]+' ')+detail;
      }
    }
    s=s.replace(/\s+/g,' ').trim();
    s=normalizeClock(s);
    if(invalidClock(s))return null;
    const stamp=datePart(s,base,true),clock=timePart(s);
    if(stamp)s=s.replace(stamp.match,' ');
    if(clock)s=s.replace(timeRE,' ');
    if(timeRE.test(s)||datePart(s,base,true)||/잔액|잔고|거래후|누적|합계|\d\s*[:/.-]\s*\d|\d\s*월\s*\d+\s*일|금액\s*(?:비공개|숨김|미표시)|\*\s*원/.test(s))return null;
    // Check a second labeled price before stripping long account-like numbers.
    if(/\d\s*원/.test(s)&&/(?:금액|입금|출금)\s*:?\s*[+\-₩]?\s*\d[\d,]*(?=\s+(?!\s*원)\S|\s*$)/.test(s))return null;
    // KB's SMS header puts an unhyphenated, partial account number after the time.
    if(stamp&&clock)s=s.replace(/^\s*\d{7,16}(?=\s|$)/,' ');
    if(/\d\s*원/.test(s))s=s.replace(/(?:^|\s)(?:(?:계좌(?:번호)?|통장)\s*:?\s*)?\d{7,16}(?=\s(?!\s*원)|$)/g,' ');
    s=s.replace(/(?:계좌(?:번호)?|통장)\s*[:：]?\s*\d{3,16}(?![\d,]|\s*원)/g,' ')
      .replace(/(?:거래처|거래\s*내용|거래\s*구분|(?:보낸|받는|받으신|받으시는)\s*(?:분|사람)|적요|메모)\s*[:：]?/g,' ')
      .replace(/(입금|출금)\s*(?:금액|액|알림|통지|안내|내역(?:\s*안내)?|완료|되었습니다|됐습니다|되었어요|됐어요|했어요|했습니다|하셨습니다|하셨어요)?/g,' $1 ')
      .replace(/\s+/g,' ').trim();
    // A signed KB amount without a direction is only a review candidate.
    // Never use the balance or a bare number to infer an extra deposit.
    const dirs=s.match(/입금|출금/g)||[];
    const signedOnly=!dirs.length&&/잔\s*[액고]/.test(body)&&/[+\-]\s*₩?\s*\d[\d,]*\s*원/.test(s);
    if(signedOnly)dirs.push(/-\s*₩?\s*\d[\d,]*\s*원/.test(s)?'출금':'입금');
    if(!dirs.length||new Set(dirs).size!==1)return null;
    const dir=dirs[0],debit=dir==='출금';
    if(refund&&(debit||signedOnly))return null;
    // Require a currency marker or a single bare amount next to the direction.
    // Do not accept a bare long digit string (ambiguous with the KB account ID).
    if(/(?:^|\s)\d[\d,]*\s+\d[\d,]*\s*원|(?:입금|출금)\s*[:：]?\s*[+\-₩]?\d[\d,]*\s+\d|(?:^|\s)\d[\d,]*\s+\d[\d,]*\s*(?:입금|출금)/.test(s))return null;
    const tokens=s.match(/[+\-]?\s*[₩￦]?\s*\d[\d,]*\s*원/g)||[];
    let value=tokens[0];
    if(tokens.length>1)return null;
    if(!value){
      const before=s.match(/(?:^|\s)([+\-₩￦]?[\d,]+)\s*(?:입금|출금)(?=\s|$)/);
      const after=s.match(/(?:입금|출금)\s*[:：]?\s*([+\-₩￦]?[\d,]+)(?=\s|$)/);
      if(before&&after)return null;
      if(before||after)value=(before||after)[1];
      else if(/^(?:입금|출금)(?:\s*(?:알림|금액))?$/.test(headline)&&rest.length===2){
        // Some title/subtitle/body triples omit 원 and put the payee between
        // the direction and the amount. Only a single grouped price qualifies.
        const prices=rest.filter(v=>/^\d{1,3}(?:,\d{3})+$/.test(v));
        if(prices.length===1&&s.endsWith(' '+prices[0]))value=prices[0];
      }
      if(!value)return null;
      if(/^\d{7,}$/.test(value))return null;
    }
    const digits=value.replace(/\s/g,'');
    if(!/^[+\-]?[₩￦]?(?:\d{1,3}(?:,\d{3})+|\d{1,12})원?$/.test(digits)||
       (debit?digits.startsWith('+'):digits.startsWith('-')))return null;
    const amount=(debit?-1:1)*Math.abs(signed(value));
    // A price in the title and a confirmation sentence in the body are one
    // event. A second numeric field must not be mistaken for a confirmation.
    const repeatedTitle=dirs.length===2&&tokens.length===1&&(
      s.startsWith(dir+' ')&&(s.slice(dir.length).trim().startsWith(dir+' ')||/^(?:입금|출금)\s*(?:알림|통지|안내|내역(?:\s*안내)?|완료)?$/.test(headline))||
      heading&&heading[1]===dir&&!/[\d*]/.test(s.replace(value,''))&&rest.some(line=>line.includes(dir)));
    s=s.replace(value,' ').replace(/입금|출금/g,' ');
    if(/\d[\d,]*,\d|\d{5,}|\d\s*원|\d+\s*\.\s*\d+|금액\s*:?\s*[+\-₩]?\s*\d/.test(s))return null;
    const name=clean(s.replace(/\b\d{3,4}\b|\d*[*•]+\d*|(?:거래|입출금)?\s*알림|거래일시|(?:거래)?금액\s*:?|거래구분|거래시간|이체완료|완료|자동이체|(?:^|\s)KB(?=\s|$)/gi,' ')
      .replace(/\s*(?:님(?:이|께서|께|에게서|에게)?|으로부터)(?=\s|$)/g,' ').replace(/(?:^|\s)을?\s*(?:(?:이체|송금)(?:했어요|했습니다|하셨어요|하셨습니다)|보냈어요|보냈습니다)(?=\s|\.|$)/g,' ')
      .replace(/(?:^|\s)\.(?=\s|$)/g,' ').replace(/^[\s·:;,\.→>\-]+|[\s·:;,\.→>\-]+$/g,''));
    if(refund&&!/^(?:kb)?(?:국민)?체크카드취소$/.test(norm(name)))return null;
    // A grouped price beside the direction also identifies the amount. Plain
    // digits without a payee or currency marker can be an account suffix.
    const reason=signedOnly||dirs.length>1&&!repeatedTitle?'거래 유형 확인':!name&&!tokens.length&&!digits.includes(',')?'거래처 확인':'';
    const transfer=!reason&&heading&&stamp&&clock&&ownTossTransfer(body,name,dir);
    return {date:stamp?stamp.date:base,time:clock,transfer,
      name:name||('국민은행 '+dir),amount,reason,after:balances===1&&amountOK(after)?after:undefined};
  }
  // BC can label a won authorization as overseas. Accept one explicit whole
  // KRW price only, then apply the ordinary card checks, including reversals.
  const foreignStatus=/해외\s*(?:원화\s*)?(?:결제\s*)?(?=승인|취소)/g;
  const otherCurrency=/[$€£¥]|달러|엔화|위안|유로|외화|환산|한화|현지금액|\b(?:CAD|AUD|GBP|HKD|SGD|THB|TWD|VND|CHF|INR)\b/i;
  // Match the full advisory only. Unknown fees, additional amounts, denials
  // and other follow-up instructions still need manual review.
  const dccAdvice=/\s+[※*]?\s*해외\s*원화\s*결제\s*시\s*(?:추가\s*)?수수료가\s*(?:발생할|부과될)\s*수\s*(?:있습니다|있(?:으니|으므로),?\s*현지\s*통화로\s*결\s*제(?:하세요|하시기\s*바랍니다))\.?\s*$/;
  function bcWonNotice(body){
    if(body.length>650 || (body.match(/KRW/gi)||[]).length!==1 || !/승인|취소/.test(body) || otherCurrency.test(body) ||
       /예상|추정|미사용|아님|아니|신고|문의|연락|예시|샘플|매입|정지|(?:누적|한도|잔액|합계|누계)[^\d]*KRW/i.test(body))return '';
    const price=/(^|[\s:(\[|]|승인|취소)KRW\s*([+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,12}))(?:\.00)?원?(?=\s|$|[\])|])/i;
    if(!price.test(body))return '';
    const won=body.replace(price,'$1 $2원 ').replace(dccAdvice,'').replace(foreignStatus,' ');
    // Long messages can break a word across lines, including a denial.
    const compact=won.replace(/\s/g,'');
    if(blocked.test(compact)||pendingText.test(compact)||/취소(?:되지|하지|불가|가능)|부분취소/.test(compact))return '';
    return won.replace(/(승인(?:취소)?|취소|님|(?:비씨|BC)\s*(?:바로)?(?:카드)?)\s*[\d*•●xX]{4}(?=\s|승인|취소|$)/i,'$1 ');
  }
  // SMS and SOL Pay pushes are single authorizations, unlike bulk OCR input.
  // Validate the price before removing card suffixes or extracting the store.
  function cardNotice(body,base,bc,overseas){
    if(overseas)body=bcWonNotice(body);
    if(!body||!validDate(base)||base.length!==10||body.length>650||blocked.test(body)||
       pendingText.test(body)||/부분|보류|접수|카드론|대출|현금서비스|입금|출금|선결제|즉시결제|결제일|대금|청구|납부|포인트|적립|할인|캐시백|혜택|충전|수수료|결제정보|카드번호|환율|잔여|국민은행/i.test(body))return null;
    if((bc?/신한\s*(?:카드|SOL|체크)/i:/(?:BC|비씨)\s*(?:카드|바로)|페이북/i).test(body))return null;
    if(/총\s*(?:사용|이용|승인|금액|결제|[\d,]+\s*원)|이번\s*달|전월|월간|당월|월별|합산|취소\s*가능|예상|미\s*승인|승인\s*(?:불가|오류)|체크\s*잔고/.test(body))return null;
    const issuer=bc?/(?:BC|비씨)\s*(?:바로\s*)?(?:카드)?(?=[\s\d*(\[\]]|승인|취소|일시불|$)|페이북(?:\/ISP)?/gi:
      /신한\s*(?:SOL\s*(?:페이|Pay)|쏠페이)|신한\s*(?:신용|체크)?\s*카드|신한\s*체크|신한(?=\s*[\d*(])/gi;
    let s=body.replace(/\[?Web발신\]?/gi,' ').replace(issuer,' ')
      // SOL Pay puts a literal (금액) before the price, even without a title.
      .replace(/\(\s*금액\s*\)\s*:?\s*(?=[+\-₩]?\s*\d[\d,]*\s*원)/g,' ')
      .replace(/(?:누적(?:\s*(?:이용|사용|결제|승인))?|이용\s*누계|(?:거래\s*후\s*)?잔액|이용가능|가용한도|남은한도|합계)\s*(?:액|금액)?\s*[:：]?\s*₩?\s*[\d,]+(?:\s*원|(?=\s|$))/g,' ')
      .replace(/[\[(]\s*[\d*•●xX]{4}\s*[\])]/g,' ').replace(/[\[\]()|]/g,' ').trim();
    if(overseas&&(s.match(/\d\s*원/g)||[]).length!==1)return null;
    s=normalizeClock(s);
    if(hiddenPrice.test(s)||brokenPrice.test(s)||invalidClock(s))return null;
    const [head,...lines]=s.split('\n').map(v=>v.trim()).filter(Boolean);
    // A positive headline and a cancellation in a different field must not
    // turn into one 승인취소 merely because whitespace is collapsed below.
    if(/^(?:승인|결제\s*완료|사용\s*완료)(?:\s*알림)?$/.test(head)&&/취소|환불/.test(lines.join(' ')))return null;
    if(/^(?:(?:승인|결제|사용)\s*)?(?:취소|환불)(?:\s*알림)?$/.test(head)&&
      /승인|결제\s*완료|사용\s*완료/.test(lines.join(' ').replace(/승인\s*취소|취소\s*승인/g,'')))return null;
    const repeated=(head||'').match(/^(승인\s*취소|결제\s*취소|승인|취소)\s*:?\s*(\d{1,3}(?:,\d{3})+|\d{1,12})\s*원$/);
    if(repeated&&lines.length){
      const detail=lines.join(' '),prices=detail.match(/\d[\d,]*\s*원/g)||[];
      if(prices.length===1&&signed(prices[0])===signed(repeated[2])){
        const hasStatus=/승인|취소|환불|결제완료|사용완료/.test(detail);
        if(hasStatus&&/취소/.test(repeated[1])!==/취소|환불/.test(detail))return null;
        s=(hasStatus?'':repeated[1]+' ')+detail;
      }
    }
    s=s.replace(/\s+/g,' ').trim();
    if(/누적|합계|잔액|잔고|한도|누계|이용가능|총액|결제가능|일부|유효기간|실적|남은|카드발급/.test(s))return null;
    const stamp=datePart(s,base,true),clock=timePart(s);
    if(stamp)s=s.replace(stamp.match,' ');
    if(clock)s=s.replace(timeRE,' ');
    if(overseas){
      // Steam's descriptor can include a truncated phone number. Strip it
      // after locating the timestamp, not from the amount or date field.
      s=s.replace(/\b(STEAM(?:GAMES\.COM|POWERED\.COM|\s+PURCHASE)?)\s*(?:\d{3}-\d{0,3}-?\d{0,4}|\d{7,10})(?=\s|$)/i,'$1');
      if(/원\s*[.,]?\s*\d/.test(s))return null;
    }
    // An invalid timestamp or a broken price must not turn into today's
    // transaction for just the trailing digits (e.g. 12 500원 or 0.50원).
    if(datePart(s,base,true)||timeRE.test(s)||/\d\s*[:/.-]\s*\d|\d\s*월\s*\d+\s*일|(?:^|\s)\d[\d,]*\s+\d[\d,]*\s*원|\d\s*(?:만|천|백)\s*원/.test(s))return null;
    const values=s.match(/[+-]?\s*₩?\s*\d[\d,]*\s*원/g)||[];
    if(values.length!==1||!/^[-+]?₩?(?:\d{1,3}(?:,\d{3})+|\d{1,12})원$/.test(values[0].replace(/\s/g,'')))return null;
    const value=signed(values[0]);
    // Keep the status in labels like 승인금액 and 승인취소금액 until the
    // direction is decided. Stripping 취소금액 first would flip a refund.
    s=s.replace(values[0],' ').replace(/(승인|결제|사용|이용|취소|환불)\s*금액\s*:?/g,'$1 ');
    const refund=/취소|환불/.test(s);
    if(!refund&&(!/승인|결제\s*완료|사용\s*완료/.test(s)&&!(bc&&/사용(?:\s|$)/.test(s))||value<0))return null;
    const positive=/승인|결제완료|사용완료/.test(s.replace(/(?:승인|결제|사용)\s*취소|취소\s*승인/g,' '));
    // In a KRW message only remove masked suffixes here. Bare card digits
    // were handled beside the issuer/status above; a second price is unsafe.
    const suffix=overseas?/(?:^|\s)(?!\d{4})[\d*•●xX]{4}(?=\s|$|승인|취소|일시불|체크)/g:
      /(?:^|\s)[\d*•●xX]{4}(?=\s|$|승인|취소|일시불|체크)/g;
    s=s.replace(/[가-힣]{1,3}[*•●○]+[가-힣]{0,2}님?|[가-힣]{2,4}님(?=\s|$)/g,' ')
      .replace(suffix,' ')
      .replace(/(?:국내|신용|체크|정상|일시불|무이자|\d+개월\s*할부|할부\s*\d+개월|가맹점명?|이용처|이용일시|승인일시|거래일시|카드|승인|결제|취소|환불|사용|이용|완료|알림|내역|일시)\s*:?/g,' ');
    if((overseas&&/\d/.test(s)) || /\d{4}|\d[,.]\d|[*•●]|\d\s*원|^\s*\d+\s*$|(?:^|\s)\d+\s+\d+(?:\s|$)|금액\s*:?\s*\d/.test(s))return null;
    let name=merchant(s);
    if(overseas&&/^(?:미국|한국|일본|중국|영국|싱가포르|usa?|kr|jp|cn|gb|sg)$/i.test(name))name='';
    const reason=!name?'가맹점 확인':refund&&positive?'취소 여부 확인':'';
    return {date:stamp?stamp.date:base,dated:!!stamp,time:clock,name:name||(bc?'BC카드 거래':'신한카드 거래'),amount:(refund?-1:1)*Math.abs(value),reason};
  }
  const repairMarker='[가계부 복구]';
  function validRepair(rows){
    if(!Array.isArray(rows)||![5,6].includes(rows.length)||!rows.every(t=>validRow(t)&&!t.warn&&t.source==='bank'&&t.date.length===10&&t.date<=today()))return false;
    const credits=rows.slice(0,4),fee=rows[4],transfer=rows[5],day=credits[0].date;
    // Keep the original five-entry file and already staged drafts usable.
    // The sixth row, when present, is the debit matching a prior card refund.
    if(transfer&&!(transfer.date===fee.date&&transfer.time===''&&transfer.cat==='계좌 이동'&&ownAccount(transfer.name)&&
      transfer.amount!==fee.amount&&credits.some(t=>t.cat==='카드 환급'&&t.amount===-transfer.amount)))return false;
    return new Set(rows.map(t=>t.id)).size===rows.length&&new Set(credits.map(t=>t.amount)).size===4&&credits.every(t=>t.date===day&&t.time&&t.amount>0)&&
      isDues(fee)&&fee.time===''&&fee.date.endsWith('-01')&&prevDay(fee.date)===day;
  }
  // Both clients reconcile the same bank entries. A match in the pending
  // inbox keeps its receipt ID; a possible debit link is NEVER automatic.
  function planRepair(db,rows,waiting=[]){
    const day=rows[0].date,month=day.slice(0,7),following=shift(month,1);
    const bank=db.rows.filter(t=>t.source==='bank'),ids=new Set(db.rows.map(t=>t.id));
    const sameName=t=>norm(t.name).replace(/^주?카카오페이(?:본인계좌)?$/,'카카오페이');
    const additions=[],matched=[],conflicts=[],links=[];
    for(const t of rows.filter(t=>t.amount>0)){
      const same=r=>r.source==='bank'&&r.amount===t.amount;
      const posted=bank.filter(r=>same(r)&&r.date===day);
      if(posted.length===1&&(posted[0].time===t.time||sameName(posted[0])===sameName(t)))continue;
      const ambiguous=r=>same(r)&&(r.date===month||r.date===following+'-01'&&(sameName(r)===sameName(t)||sameName(r)==='국민은행입금'));
      if(ids.has(t.id)||posted.length||bank.some(ambiguous)||waiting.some(ambiguous)){
        conflicts.push(t);continue;
      }
      const holds=waiting.filter(r=>same(r)&&r.date===day);
      if(holds.length===1&&!ids.has(holds[0].id)&&holds[0].time===t.time&&[sameName(t),'국민은행입금'].includes(sameName(holds[0]))){
        matched.push(holds[0].id);additions.push({...t,id:holds[0].id});
      }else if(holds.length)conflicts.push(t);
      else additions.push(t);
    }
    for(const debit of rows.filter(t=>t.amount<0)){
      const dues=isDues(debit),label=dues?'회비':'계좌 이동';
      const same=r=>r.source==='bank'&&r.amount===debit.amount&&(r.date===debit.date||r.date===following);
      const posted=bank.filter(same),queued=waiting.filter(same),candidate=posted[0]||queued[0];
      if(!candidate){(ids.has(debit.id)?conflicts:additions).push(debit);continue}
      // An already classified entry is complete. A second waiting notification
      // remains visible. Never match the equal, opposite-signed December credit.
      if(posted.length===1&&candidate.date===debit.date&&categoryLabel(candidate)===label)continue;
      const compatible=dues?/^(국민은행출금|카카오뱅크(?:송금|이체)?|송금|출금)$/.test(sameName(candidate))||duesName(candidate.name):
        ['미분류','송금','계좌 이동'].includes(candidate.cat)&&!duesName(candidate.name);
      if(!compatible||posted.length+queued.length!==1||candidate.date!==debit.date||(!posted.length&&ids.has(candidate.id))){
        conflicts.push(debit);continue;
      }
      // Personal names alone cannot identify a transfer. Preserve the actual
      // time, ID and any real payee on a transfer the user explicitly links.
      const name=dues||/^(국민은행출금|출금)$/.test(sameName(candidate))?debit.name:candidate.name;
      const linked={...candidate,name,cat:debit.cat};delete linked.warn;
      links.push({candidate,linked,posted:!!posted.length,debit,label});
    }
    return {day,month,following,additions,matched,conflicts,links};
  }
  // The private package's readme ends in a complete directional bank table.
  // Never let examples or numbers in the instructions become transactions.
  function repairTable(text){
    if(typeof text!=='string'||text.length>250000)return;
    const parts=text.replace(/\r\n?/g,'\n').trim().split(repairMarker+'\n');
    if(parts.length!==2||parts[0]&&!parts[0].endsWith('\n')||parts[0].includes(repairMarker))return;
    const lines=parts[1].split('\n');
    if(lines.shift()!=='거래일시,거래내용,입금액,출금액'||![5,6].includes(lines.length))return;
    const rows=lines.map(line=>{
      const [stamp,name,inc,out]=line.split(','),[date,time='']=stamp.split(' ');
      if(!name||clean(name)!==name||!/[가-힣a-z]/i.test(name)||blocked.test(name)||skip.test(name))return;
      const amount=Number(inc)-Number(out);
      if(line!==`${date}${time?' '+time:''},${name},${Math.max(0,amount)},${Math.max(0,-amount)}`)return;
      return {id:uid(),date,time,source:'bank',name,amount,cat:category('bank',name,amount)};
    });
    if(!validRepair(rows))return;
    // New readmes include human-readable totals. A damaged digit must not
    // silently change the amount offered in the recovery screen.
    const totals=`복구표 합계: 입금 ${sum(rows.slice(0,4))}원 / 출금 ${-sum(rows.slice(4))}원`;
    if((rows.length===6||parts[0].includes('복구표 합계:'))&&!parts[0].trimEnd().endsWith(totals))return;
    return {rows,skipped:0};
  }
  function parse(text,source='bc',base=today(),rules=[],alert=false){
    const result={rows:[],skipped:0};
    if(!alert&&(String(text).includes(repairMarker)||String(text).includes('복구표 합계:')))return repairTable(String(text))||{rows:[],skipped:1};
    const body=String(text).normalize('NFKC').replace(/\r\n?|\u2028|\u2029/g,'\n').replace(/[\u200b-\u200f\u2060\u2066-\u2069\ufeff]/g,'').replace(/[−–]/g,'-').replace(/^[ \n]+|[ \n]+$/g,'');
    if(!body||body.length>250000||!Object.keys(sources).includes(source) || (alert && body.length>650))return {rows:[],skipped:1};
    const lines=body.split('\n').map(s=>s.replace(/^ +| +$/g,'')).filter(s=>s.trim());
    const header=alert?-1:lines.findIndex(x=>/[\t,;]/.test(x)&&/거래일|이용일|승인일|일자|날짜|거래시각/.test(x)&&/금액|입금|출금|찾으신|맡기신/.test(x));
    // A rejected foreign SMS pasted into 가져오기 must not fall back to the
    // loose OCR reader, which would accept unlabelled digits as a price.
    const overseas=source==='bc'&&header<0&&(body.search(foreignStatus)>=0||/KRW/i.test(body));
    if(overseas)result.overseas=true;
    else if(alert&&blocked.test(body))return {rows:[],skipped:1};
    function add(src,date,time,name,amount,reason='',forced=''){
      name=clean(name);
      if(!validDate(date)||!amountOK(amount)||!amount||!name||!/[a-z가-힣]/i.test(name)||blocked.test(name)||skip.test(name)||/누적|잔액|거래후|•••|[0-9]{5}|\d\s*원/.test(name)){
        result.skipped++;return;
      }
      const cat=forced||category(src,name,amount,rules);
      const t={id:uid(),source:src,date,time,name,amount,cat};
      if(reason)t.warn=reason;
      if(!validRow(t)){result.skipped++;return}
      result.rows.push(t);
    }
    if(overseas || alert&&(source==='shinhan'||source==='bc') || source==='bank'&&(alert||/\bKB\s*\d{1,2}\/\d{1,2}\s+\d{1,2}:\d\d/i.test(body))){
      const notice=source==='bank'?bankNotice(body,base):cardNotice(body,base,source==='bc',overseas);
      if(notice){
        const transfer=notice.transfer&&!rules.some(r=>r.type===key(source,notice.amount)&&r.name===norm(notice.name));
        add(source,notice.date,notice.time,notice.name,notice.amount,notice.reason,transfer?'계좌 이동':'');
        if(transfer&&result.rows.length)result.inferredTransfer=true;
        if(overseas&&result.rows.length)result.rows[0].overseas=true;
        if(source!=='bank'&&!notice.dated)result.undated=true;
        if(result.rows.length&&notice.after!==undefined)result.after=notice.after;
      }
      else result.skipped=1;
      return result;
    }
    // Spreadsheet exports with named columns. A balance is never treated as an amount.
    if(header>=0){
      const sep=lines[header].includes('\t')?'\t':lines[header].includes(';')?';':',';
      const fields=csvCells(lines[header],sep).map(s=>s.replace(/\s|\(원\)/g,''));
      for(const line of lines.slice(header+1)){
        const r=csvCells(line,sep), get=pattern=>r[fields.findIndex(x=>pattern.test(x))]||'';
        const date=get(/거래일|승인일|이용일|일자|날짜|거래시각/), clock=get(/시간|시각|시분/);
        const name=get(/가맹점명|가맹점$|사용처|기재내용|보낸분|받는분|받으신분|상대방|상호명|이용처/)||get(/거래내용|적요|메모|내용/);
        const out=get(/^출금|찾으신/),inc=get(/^입금|맡기신/), value=get(/^(?:거래|이용|사용|승인|결제)?금액$/);
        const type=fields.map((x,i)=>/구분|상태|취소여부/.test(x)?r[i]:'').join(' '), src=fields.some(x=>/^(?:출금|입금|찾으신|맡기신)/.test(x))?'bank':source;
        const dr=datePart(date,base);
        if(!dr || r.length!==fields.length || (signed(inc) && signed(out)) || /부분|거절|실패|예정|미승인/.test(type)){result.skipped++;continue}
        let amt=signed(value),warn='';
        if(src==='bank'){
          if(signed(inc))amt=Math.abs(signed(inc));
          else if(signed(out))amt=-Math.abs(signed(out));
          else if(/출금/.test(type))amt=-Math.abs(amt);
          else if(!/입금/.test(type)&&!/[+-]/.test(value))warn='입출금 확인';
        }else if(/취소|환불/.test(type)||/^y$/i.test(get(/취소여부/)))amt=-Math.abs(amt);
        add(src,dr.date,timePart(date+' '+clock),name,amt,warn);
      }
      return result;
    }
    let date='',time='',pending=[],money=null,tainted=false,calendar=base.slice(0,7),uncertain='';
    const flush=()=>{
      if(money){
        let raw=pending.join(' ').trim();
        if(source==='bank')raw=raw.replace(/^신한\s*카드\s*(?=선결제|즉시결제|대금|결제대금)/,'신한카드·');
        const transfer=/선\s*결제|즉시\s*결제|카드\s*대금|카드결제대금/.test(raw);
        const bank=source==='bank';
        let amt=Math.abs(money.value),reason=uncertain;
        const debit=/출금|찾으신/.test(raw),credit=/입금|맡기신/.test(raw);
        const refund=/취소|환불/.test(raw);
        if(tainted||!date && !validDate(base)||!bank && transfer||/부분\s*취소|정정|취소예정|승인대기|할부잔액|(?:달러|엔화)\s*환율/.test(raw)){
          result.skipped++;
        }else{
          if(bank){
            if(debit||money.value<0||transfer&&!credit)amt=-amt;
            if((!credit&&!debit&&!money.sign&&!transfer)||credit&&debit||credit&&money.value<0||debit&&money.sign==='+')reason='입출금 확인';
            if(refund&&!credit)reason='환불 방향 확인';
          }else{
            if(refund||money.value<0)amt=-amt;
            if(credit||debit)reason='통장 내역인지 확인';
          }
          if(!date&&!alert)reason=reason||'날짜 확인';
          if(!bank&&alert&&/선결제|취소요청|취소신청|결제대금|수수료|충전|청구|적립|한도|캐시백|할인|부분|보류/.test(raw))reason='승인 상태 확인';
          if(alert && (!bank && !/승인|결제|사용|환불|취소/.test(raw) || bank && !debit && !credit))reason=reason||'거래 유형 확인';
          let name=merchant(raw).replace(/^신한카드·/,'신한카드 ');
          if(bank && /(?:비씨|BC)\s*카드/i.test(raw) && !name)name=amt<0?'BC카드 대금':'BC카드 환급';
          if(transfer && bank && !name)name='카드 대금';
          add(source,date||(alert?base:calendar),time,name,amt,reason);
        }
      }
      pending=[];money=null;time='';tainted=false;uncertain='';
    };
    // The timestamp may be below the price in a compact card or banking statement.
    const footerDates=lines.some((s,i)=>i && /원\s*$/.test(lines[i-1]) && datePart(s,base) && timePart(s) && !/원/.test(s) && /일시불|체크|가맹|국내|[|·]/.test(s));
    for(let line of lines){
      line=line.trim();
      if(line.length>1500){flush();result.skipped++;continue}
      if(source==='bank' && /^(비씨|BC)\s*카드$/i.test(line))line='BC카드·';
      if(source==='bank' && /^신한\s*카드$/.test(line))line='신한카드·';
      const headerMonth=line.match(/^(20\d\d)\s*년\s*(\d{1,2})\s*월$/);
      if(headerMonth){flush();calendar=headerMonth[1]+'-'+pad(headerMonth[2]);date='';continue}
      if(/^\d{1,2}일(?:\s*\([월화수목금토일]\))?(?:\s|$)/.test(line))line=calendar+'-'+line.replace(/^(\d{1,2})일/,'$1');
      const legacy=line.match(/^(20\d\d-\d\d-\d\d) (\d\d:\d\d) · (BC|KB|은행|페이|직접) · (-?[\d,]+)원 · (\S+) · (.+)$/);
      if(legacy){
        flush();
        const [,d,h,k,v,c,n]=legacy;
        if(c==='제외'){result.skipped++;continue}
        const src=k==='은행'?'bank':k==='BC'?'bc':source;
        const forced=src==='bank'?({'이동':'계좌 이동','저축':'저축','투자':'투자'})[c]:'';
        add(src,d,h,n,src==='bank'?-signed(v):signed(v),c==='보류'?'분류 확인':'',forced);continue;
      }
      if(blocked.test(line) || /\d{1,2}[.\/-]\d{1,2}\s*[~～]|조회\s*기간/.test(line)){
        if(money&&/거절|실패|미승인|승인대기/.test(line)&&!datePart(line,calendar)&&!line.match(moneyRE))tainted=true;
        if(money)flush();pending=[]; if(/\d\s*원/.test(line))result.skipped++;continue;
      }
      // '내 계좌' can be an OCR screen heading, but is also a real payee on
      // single KB notifications and in named CSV columns.
      if(/^내\s*계좌(?:\s*(?:조회|목록|관리|전체|보기|잔액).*)?$/.test(line))continue;
      if(skip.test(line) || /^\[Web발신\]$|^(?:페이북|KB스타뱅킹|KB국민은행|BC 바로|비씨카드|BC카드|신한카드|신한\s*SOL페이|KB Pay|전체|조회|검색|일시불|카드이용|카드 사용 내역|입금\s*출금|거래내역조회|상세내역|보낸분\/받는분|내역 더보기|자동이체|모바일|오픈뱅킹|인터넷뱅킹)$/i.test(line))continue;
      const hasBalance=/잔액|거래후|잔고/.test(line);
      line=line.replace(/\s*(?:누적(?:금액)?|잔[액고]|거래후잔액|이용가능(?:금액)?|가용한도|남은한도|결제후잔액|사용가능금액|합계)\s*[:：]?[\s\d,원-]*.*$/,'').trim();
      if(!line)continue;
      const stamp=datePart(line,calendar), clock=timePart(line);
      const endStamp=money && clock && (!stamp||footerDates) && (hasBalance||/일시불|체크카드/.test(line)||footerDates||(!time&&!line.replace(timeRE,'').trim()));
      if(endStamp && !/\d\s*원/.test(line)){
        time=clock;if(stamp)date=stamp.date;
        if(/취소|환불/.test(line))pending.push('취소');
        if(merchant(pending.join(' ')))flush();
        continue;
      }
      if(money&&source==='bank'&&clock&&!stamp&&/^\s*[\d,]+\s*원$/.test(line.replace(timeRE,''))){
        if(!time)time=clock;flush();continue;
      }
      // Some card messages put the transaction date between the price and the merchant.
      const waitingName=money && !merchant(pending.join(' '));
      if((stamp || clock && (time||money)) && !waitingName && (money || stamp && pending.length && merchant(pending.join(' '))))flush();
      if(stamp){date=stamp.date;line=line.replace(stamp.match,' ').replace(/^\s*[)\]]/,'')}
      if(clock){time=clock;line=line.replace(timeRE,' ')}
      line=line.replace(/(?:^|\s)[\d*]{2,}[-*][\d*-]{3,}[-*][\d*-]+(?=\s|$)/g,' ')
        .replace(/(선\s*결제|즉시\s*결제|입금|출금|승인|취소|환불|결제|사용)\s*[:：]?\s*(?=[₩￦+\d-])/g,' $1 ').trim();
      if(!line)continue;
      let prices=line.match(moneyRE)||[];
      if(!prices.length && !alert){
        const p=line.match(/(?:^|\s)([+\-₩￦]?(?:\d{1,3}(?:,\d{3})+|\d{2,10}))\s*$/);
        if(p && (/[,+₩￦-]/.test(p[1]) || /[가-힣a-z]/i.test(line) && !/카드\s*\d{4}$/.test(line)))prices=[p[1]];
      }
      let checkBalance=false;
      if(prices.length===2 && source==='bank' && !alert && (/[+-]/.test(prices[0])||/입금|출금/.test(line)) && !/[+-]/.test(prices[1])){
        line=line.slice(0,line.lastIndexOf(prices[1])).trim();prices=prices.slice(0,1);checkBalance=true;
      }
      if(prices.length>1){flush();result.skipped++;continue}
      if(prices.length){
        if(money)flush();
        if(checkBalance)uncertain='잔액 제외 확인';
        const p=prices[0];money={value:signed(p),sign:(p.match(/[+-]/)||[''])[0]||''};line=line.replace(p,' ').trim();
      }else if(money && merchant(pending.join(' ')) && merchant(line) && !/^(취소|사용취소|승인취소|결제취소|환불|입금|출금|사용|승인|정상|결제|일시불|접수)$/.test(line))flush();
      if(line)pending.push(line);
      if(pending.length>5)tainted=true;
    }
    flush();
    if(alert && result.rows.length!==1)return {rows:[],skipped:1};
    return result;
  }
  function preview(db,rows){
    const seen=db.rows.slice();
    return rows.map(row=>{
      const {warn,...t}=row;
      const dupe=duplicate(seen,t);
      seen.push(t);
      return {t,dupe,warn:warn||'',selected:!dupe && !warn};
    });
  }
  return {sources,cardKeys,barSize,affectsHold,bcPayment,feeLabel,cardCats,deposits,savingCats,schoolCats,icons,pad,today,shift,validDate,amountOK,clean,norm,sum,uid,blank,key,
    categories,category,categoryLabel,groupName,subName,group,summary,validRow,checked,duplicate,momMemo,detect,parse,preview,bankHint,isDues,repairMarker,repairTable,validRepair,planRepair};
}
