'use strict';
// SVG presentation attributes work offline without allowing inline styles.
// Both editions use the same summary; no transaction text enters the graph.
function spendingChart(s,won,esc){
  const color=g=>'#'+g.tint.toString(16).padStart(6,'0');
  const parts=s.groups.filter(g=>g.total>0);
  const r=89;
  const point=value=>{
    const a=2*Math.PI*value/s.chartTotal;
    return [112+r*Math.sin(a),112-r*Math.cos(a)];
  };
  let offset=0;
  const arcs=parts.map((g,i)=>{
    const from=offset,to=offset+=g.total,frac=g.total/s.chartTotal;
    // Keep a small white separator without swallowing tiny purchases.
    const gap=Math.min(s.chartTotal/520,g.total/12);
    const path=parts.length===1?`<circle cx="112" cy="112" r="${r}"/>`:
      `<path d="M${point(from+gap)} A${r} ${r} 0 ${to-from-2*gap>s.chartTotal/2?1:0} 1 ${point(to-gap)}"/>`;
    const [x,y]=point((from+to)/2);
    return `<g data-part="${i}" stroke="${color(g)}"><title>${esc(g.name)} · ${won(g.total)} · ${esc(g.share)}</title>${path}${frac>=0.14?`<text x="${x}" y="${y}" dy=".35em">${esc(g.share)}</text>`:''}</g>`;
  }).join('');
  const net=won(s.spend);
  const ring=arcs?`<div class="spend-ring"><svg viewBox="0 0 224 224" aria-hidden="true">${arcs}</svg>
    <div class="spend-center"><small>이달의 소비</small><strong class="${net.length>9?'compact':''}">${net}</strong></div></div>`:
    `<div class="spend-empty"><small>이달의 소비</small><strong>${net}</strong>
      <small>${s.groups.length?'취소를 뺀 뒤 소비가 남은 항목이 없어요.':'소비를 기록하면 원그래프가 보여요.'}</small></div>`;
  const note=arcs&&s.chartTotal!==s.spend?`<p class="note">비율은 소비가 남은 항목 ${won(s.chartTotal)} 기준이에요. 취소가 더 큰 항목은 총액에서만 뺐어요.</p>`:'';
  const legend=s.groups.map((g,i)=>`<details class="group" data-index="${i}"><summary>
    <svg class="swatch" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="${g.total>0?color(g):'#d4dedb'}"/></svg>
    <b class="purpose">${esc(g.name)}</b><span class="share">${esc(g.share)}</span><b class="group-amount">${won(g.total)}</b>
    <svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6L8 11L13 6"/></svg></summary><div class="group-list"></div></details>`).join('');
  return `<div class="spend-chart" data-month="${s.month}"><div>${ring}${note}</div>${legend?`<div class="spend-legend">${legend}</div>`:''}</div>`;
}

// Each sector is a shortcut to its keyboard- and screen reader-accessible row.
document.addEventListener('click',e=>{
  const part=e.target.closest('.spend-ring [data-part]');
  if(!part)return;
  const row=part.closest('.spend-chart').querySelectorAll('.group')[+part.dataset.part];
  row.open=true;
  const summary=row.querySelector('summary');
  summary.focus({preventScroll:true});
  summary.scrollIntoView({block:'nearest'});
});
