const $ = (s) => document.querySelector(s);
const specialties = ["全部","不分科","牙科","中醫科","耳鼻喉科","小兒科","婦產科","眼科","皮膚科","內科"];
const filterDefs = [["open_now","🟢 現在營業中"],["night","🟡 有看晚診"],["saturday","🗓️ 週六有看診"],["sunday","🗓️ 週日有看診"],["subsidy","🏥 65歲長者/55歲原住民掛號費補助"]];
const state = {specialty:"全部", filters:{}, clinics:[]};
const safe = (s="") => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function initControls(){
  $("#specialties").innerHTML=specialties.map(s=>`<button class="pill shrink-0 rounded-full px-4 py-2 text-sm font-bold ${state.specialty===s?'bg-[#176b58] text-white':'bg-[#e5eee8]'}" data-specialty="${s}">${s}</button>`).join("");
  $("#specialties").onclick=e=>{const s=e.target.dataset.specialty;if(s){state.specialty=s;initControls();refresh()}};
  $("#filters").innerHTML=filterDefs.map(([id,label])=>`<label class="flex items-center gap-2 bg-[#f2f6f2] rounded-xl p-3 font-medium"><input type="checkbox" data-filter="${id}" class="w-5 h-5 accent-[#176b58]">${label}</label>`).join("");
  $("#filters").onchange=e=>{const id=e.target.dataset.filter;if(id){state.filters[id]=e.target.checked;$("#subsidyInfo").classList.toggle("hidden",!state.filters.subsidy);refresh()}};
}
async function refresh(){
  const p=new URLSearchParams({specialty:state.specialty,sort:$("#sort").value});const keyword=$("#search").value.trim();if(keyword)p.set("keyword",keyword);Object.entries(state.filters).forEach(([k,v])=>v&&p.set(k,"true"));
  try{const r=await fetch(`/api/clinics?${p}`);const data=await r.json();state.clinics=data.clinics;renderClinics()}catch{$("#clinicList").innerHTML='<p class="p-5">資料載入失敗，請稍後再試。</p>'}
}
function renderClinics(){
  $("#resultCount").textContent=`找到 ${state.clinics.length} 間診所`;
  $("#clinicList").innerHTML=state.clinics.map(c=>{const status={open:"🟢 營業中",break:"🟡 目前休息，稍後看診",closed:"⚪ 今日休診"}[c.current_status];
    const days=Object.entries(c.weekly_hours).map(([d,slots])=>`<div class="flex justify-between gap-2 border-b py-1"><b>${d}</b><span>${slots.length?slots.map(s=>`${s.start}–${s.end}`).join("、"):"休息"}</span></div>`).join("");
    return `<article class="card bg-white rounded-2xl p-4"><div class="flex justify-between gap-2"><h2 class="font-black text-lg">${safe(c.name)}</h2><span class="text-sm font-bold whitespace-nowrap">${status}</span></div><div class="flex flex-wrap gap-2 my-2"><span class="bg-emerald-50 text-emerald-900 rounded-full px-3 py-1 text-sm">${safe(c.specialty)}</span>${c.has_senior_subsidy?'<span class="bg-amber-100 rounded-full px-3 py-1 text-sm">掛號費補助特約</span>':''}<span class="text-sm px-1 py-1">${c.rating==null?'尚無評分':`⭐ ${c.rating.toFixed(1)}`}</span></div><p class="text-sm">${safe(c.display_address)}</p>${c.map_corrected?'<p class="text-sm text-emerald-800 font-bold mt-1">✓ 已校正 Google 地圖定位</p>':''}<details class="mt-3"><summary class="font-bold cursor-pointer py-2">查看一週營業時間</summary><div class="text-sm">${days}</div></details><div class="grid grid-cols-2 gap-2 mt-4"><a class="text-center bg-[#e5eee8] rounded-xl p-3 font-bold" href="tel:${safe(c.phone)}">☎️ 撥打電話</a><a class="text-center bg-[#176b58] text-white rounded-xl p-3 font-bold" target="_blank" rel="noopener" href="${safe(c.google_maps_url)}">📍 Google 地圖導航</a></div></article>`}).join("")||'<p class="bg-white rounded-xl p-5">沒有符合條件的診所。</p>';
}
async function loadVaccines(){
  try {
    const response=await fetch('/api/vaccines');
    const d=await response.json();
    const phases=d.public_vaccine.phases.map(x=>`<li><b>${safe(x.phase)}${x.start_date?`（${safe(x.start_date)}）`:''}：</b>${x.groups.map(safe).join("、")}</li>`).join("");
    $("#vaccineContent").innerHTML=`<article class="bg-white rounded-2xl p-5 card"><h2 class="font-black text-xl">${safe(d.public_vaccine.name)}提醒</h2><ul class="list-disc pl-5 my-3 space-y-2">${phases}</ul><div class="bg-amber-100 rounded-xl p-3">${d.public_vaccine.reminders.map(s=>`<p>• ${safe(s)}</p>`).join("")}</div></article><article class="bg-white rounded-2xl p-5 card"><div class="flex flex-col sm:flex-row sm:justify-between gap-3 sm:items-center"><h2 class="font-black text-xl">公費疫苗合約院所</h2><label class="text-sm"><input id="excludeSenior" type="checkbox" class="accent-[#176b58]"> 排除掛號費減免限高齡院所</label></div><p class="text-sm text-slate-600 mt-2">表中列出院所承作的公費疫苗類別與對象。紅字年齡條件只限制掛號費減免，不代表不能接種；實際資格與費用請先向院所確認。</p><div id="providers" class="grid gap-2 mt-3 sm:grid-cols-2"></div></article><article class="bg-white rounded-2xl p-5 card"><h2 class="font-black text-xl mb-1">依自費疫苗搜尋院所</h2><p class="text-sm text-slate-600 mb-3">輸入疫苗名稱或價型，結果會列出有登錄該項目的苗栗市院所與電話。</p><label class="sr-only" for="vaccineSearch">搜尋自費疫苗或院所</label><input id="vaccineSearch" class="border rounded-xl p-3 w-full mb-3" placeholder="例如：20價、HPV、帶狀疱疹或診所名稱"><div class="flex flex-wrap gap-2 mb-3" id="vaccineSuggestions"></div><div id="selfPaidResults" class="grid gap-2 sm:grid-cols-2" aria-live="polite"></div></article>`;
    const renderContracts=()=>{
      const list=d.contract_providers.filter(p=>!$("#excludeSenior").checked||!p.fee_exemption_restriction);
      $("#providers").innerHTML=list.map(p=>`<article class="bg-[#f4f7f2] rounded-xl p-3"><div class="flex justify-between gap-2"><b>${safe(p.name)}</b><a class="underline font-bold whitespace-nowrap" href="tel:${safe(p.phone)}">☎ ${safe(p.phone)}</a></div><div class="grid gap-2 mt-2">${p.contracts.map(c=>`<div class="rounded-lg bg-white p-2 text-sm"><b>${safe(c.vaccine)}</b><p>接種對象：${c.groups.map(safe).join("、")}</p><p>掛號費：${c.fee_waiver?`減免（${safe(c.fee_waiver)}）`:'名冊未標示免收，請依院所規定確認'}</p></div>`).join("")}</div>${p.fee_exemption_restriction?`<p class="text-sm text-amber-900 font-bold mt-2">${safe(p.fee_exemption_restriction)}</p>`:''}</article>`).join("")||'<p>沒有符合條件的院所。</p>';
    };
    $("#excludeSenior").onchange=renderContracts;renderContracts();
    const suggestions=["肺炎鏈球菌","帶狀疱疹","HPV","腸病毒71型","輪狀病毒","RSV","B型肝炎","流感"];
    $("#vaccineSuggestions").innerHTML=suggestions.map(s=>`<button type="button" class="rounded-full bg-[#e5eee8] px-3 py-2 text-sm font-bold" data-query="${safe(s)}">${safe(s)}</button>`).join("");
    const compact=s=>String(s).toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
    const matchesVaccine=(label,q)=>{
      const item=compact(label), query=compact(q);
      if(!query)return true;
      if(item.includes(query)||query.includes(item))return true;
      if((query.includes("肺炎鏈球菌")||query.includes("肺鏈")||query.includes("pcv"))&&item.includes("肺炎鏈球菌")){
        const values=["13","15","20","21"].filter(n=>query.includes(n+"價"));
        return !values.length||values.some(n=>item.includes(n+"價"));
      }
      if((query.includes("hpv")||query.includes("人類乳突")||query.includes("子宮頸"))&&(item.includes("hpv")||item.includes("人類乳突")))return true;
      if((query.includes("b肝")&&item.includes("b型肝炎"))||(query.includes("a肝")&&item.includes("a型肝炎")))return true;
      if(query.includes("rsv")&&item.includes("rsv"))return true;
      if((query.includes("ev71")||query.includes("腸病毒"))&&item.includes("腸病毒"))return true;
      if(query.includes("輪狀")&&item.includes("輪狀"))return true;
      if(query.includes("流感")&&item.includes("流感"))return true;
      if(query.includes("shingrix")&&item.includes("帶狀疱疹"))return true;
      return false;
    };
    const renderSelfPaid=()=>{
      const q=$("#vaccineSearch").value.trim();
      const result=d.self_paid_providers.map(p=>({...p,matched_vaccines:p.vaccines.filter(v=>matchesVaccine(v,q))})).filter(p=>p.matched_vaccines.length||(q&&compact(p.name).includes(compact(q))));
      $("#selfPaidResults").innerHTML=result.map(p=>`<article class="bg-[#f4f7f2] rounded-xl p-3"><div class="flex justify-between gap-2"><b>${safe(p.name)}</b><a class="underline font-bold whitespace-nowrap" href="tel:${safe(p.phone)}">☎ ${safe(p.phone)}</a></div><p class="text-xs text-slate-600 mt-1">${safe(p.district)} · 施打前請電話確認庫存</p><div class="flex flex-wrap gap-1 mt-2">${p.matched_vaccines.map(v=>`<span class="rounded-full bg-white px-2 py-1 text-xs">${safe(v)}</span>`).join("")}</div></article>`).join("")||(q?'<p class="text-slate-600">苗栗市名冊沒有符合的自費疫苗項目，請嘗試簡短名稱或價型。</p>':'<p class="text-slate-600">輸入疫苗名稱即可查看登錄院所與諮詢電話。</p>');
    };
    $("#vaccineSearch").oninput=renderSelfPaid;
    $("#vaccineSuggestions").onclick=e=>{const q=e.target.closest("[data-query]")?.dataset.query;if(q){$("#vaccineSearch").value=q;renderSelfPaid()}};
    renderSelfPaid();
  } catch (error) { $("#vaccineContent").innerHTML='<p class="bg-white rounded-xl p-5">疫苗資料載入失敗，請稍後再試。</p>'; }
}
function setTab(which){const clinic=which==='clinic';$("#clinicPanel").classList.toggle("hidden",!clinic);$("#vaccinePanel").classList.toggle("hidden",clinic);$("#clinicTab").setAttribute("aria-selected",clinic);$("#vaccineTab").setAttribute("aria-selected",!clinic);$("#clinicTab").className=`rounded-xl ${clinic?'bg-white':'bg-white/70'} text-[#176b58] font-bold p-3 shadow`;$("#vaccineTab").className=`rounded-xl ${!clinic?'bg-white':'bg-white/70'} text-[#176b58] font-bold p-3 shadow`}
$("#clinicTab").onclick=()=>setTab('clinic');$("#vaccineTab").onclick=()=>setTab('vaccine');$("#search").oninput=refresh;$("#sort").onchange=refresh;initControls();refresh();loadVaccines();
