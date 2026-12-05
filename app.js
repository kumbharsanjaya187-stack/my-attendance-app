const KEY="my-attendance-complete-v1";
const $=id=>document.getElementById(id);
const today=()=>{const d=new Date();return keyOf(d)};
const keyOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parse=k=>new Date(k+"T12:00:00");
const fmt=k=>parse(k).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
const monthName=(y,m)=>new Date(y,m,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"});
const defaultData={entries:{},settings:{shifts:{A:["06:00","14:00"],B:["14:00","22:00"],C:["22:00","06:00"],G:["09:00","18:00"]},weeklyOff:"none",salary:30000,paidDays:26,otRate:100,cycle:"calendar",leaves:{CL:1,PL:0,SL:0,Other:0}},payments:[]};
let data=load(),viewDate=new Date(),yearView=new Date().getFullYear(),selectedDate=today();
function load(){try{return {...structuredClone(defaultData),...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return structuredClone(defaultData)}}
function save(){localStorage.setItem(KEY,JSON.stringify(data));render()}
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),1900)}
function entry(k){return data.entries[k]||null}
function statusLabel(s){return ({present:"P",absent:"A",half:"HD",weeklyoff:"WO",holiday:"H",CL:"CL",PL:"PL",SL:"SL",otherleave:"L"})[s]||""}
function statusClass(s){return ["CL","PL","SL","otherleave"].includes(s)?"leave":s||""}
function shiftName(s){return ({A:"A/M",B:"B/A",C:"C/N",G:"G"})[s]||""}
function mins(t){if(!t)return 0;let [h,m]=t.split(":").map(Number);return h*60+m}
function calcWorked(e){if(!e?.in||!e?.out)return 0;let a=mins(e.in),b=mins(e.out);if(b<a)b+=1440;return b-a}
function duration(m){let n=Math.max(0,Math.round(m));return `${Math.floor(n/60)}h ${n%60}m`}
function renderCalendar(){
 const y=viewDate.getFullYear(),m=viewDate.getMonth();$("monthLabel").textContent=monthName(y,m);
 const first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate(),grid=$("calendarGrid");grid.innerHTML="";
 for(let i=0;i<first;i++){let x=document.createElement("div");x.className="day blank";grid.append(x)}
 for(let d=1;d<=days;d++){
  const k=keyOf(new Date(y,m,d)),e=entry(k),status=e?.status||((data.settings.weeklyOff!=="none"&&parse(k).getDay()===Number(data.settings.weeklyOff))?"weeklyoff":"");
  const cell=document.createElement("button");cell.className=`day ${statusClass(status)} ${k===today()?"today":""} ${k===selectedDate?"selected":""}`;
  cell.innerHTML=`<span class="num">${d}</span><span class="mark">${e?statusLabel(e.status)+(e.shift?" · "+shiftName(e.shift):""):statusLabel(status)}</span>`;
  cell.addEventListener("click",()=>openEntry(k));grid.append(cell);
 }
 const entries=Object.entries(data.entries).filter(([k])=>k.startsWith(`${y}-${String(m+1).padStart(2,"0")}-`)).map(x=>x[1]);
 const count=s=>entries.filter(e=>e.status===s).length,worked=entries.reduce((a,e)=>a+(Number(e.ot)||0),0);
 const present=count("present")+count("half")*.5,denom=entries.filter(e=>["present","absent","half","CL","PL","SL","otherleave"].includes(e.status)).length;
 $("presentCount").textContent=count("present");$("absentCount").textContent=count("absent");$("halfCount").textContent=count("half");$("offCount").textContent=count("weeklyoff");$("leaveCount").textContent=count("CL")+count("PL")+count("SL")+count("otherleave");$("otTotal").textContent=worked.toFixed(1)+"h";$("attendancePercent").textContent=(denom?Math.round(present/denom*100):0)+"%";
}
function renderYear(){
 $("yearLabel").textContent=yearView;let entries=Object.entries(data.entries).filter(([k])=>k.startsWith(yearView+"-"));let p=entries.filter(([,e])=>e.status==="present").length,abs=entries.filter(([,e])=>e.status==="absent").length,leave=entries.filter(([,e])=>["CL","PL","SL","otherleave"].includes(e.status)).length,ot=entries.reduce((a,[,e])=>a+(Number(e.ot)||0),0);
 let denominator=p+abs+entries.filter(([,e])=>e.status==="half").length; $("yearPercent").textContent=(denominator?Math.round((p+entries.filter(([,e])=>e.status==="half").length*.5)/denominator*100):0)+"%";$("yearSummary").textContent=`Present ${p} · Absent ${abs} · Leaves ${leave} · OT ${ot.toFixed(1)} hrs`;
 const g=$("yearGrid");g.innerHTML="";
 for(let m=0;m<12;m++){let box=document.createElement("div");box.className="monthmini";let html=`<b><span>${new Date(yearView,m,1).toLocaleDateString("en",{month:"short"})}</span><span>${Object.keys(data.entries).filter(k=>k.startsWith(`${yearView}-${String(m+1).padStart(2,"0")}-`)).length} marked</span></b><div class="mini-dots">`;let start=new Date(yearView,m,1).getDay(),days=new Date(yearView,m+1,0).getDate();for(let i=0;i<start;i++)html+="<i></i>";for(let d=1;d<=days;d++){let e=entry(keyOf(new Date(yearView,m,d)));html+=`<i class="${e?statusClass(e.status):""}"></i>`}html+="</div>";box.innerHTML=html;box.addEventListener("click",()=>{viewDate=new Date(yearView,m,1);goPage("calendar")});g.append(box)}
}
function renderPayments(){let list=$("paymentList");list.innerHTML=data.payments.length?data.payments.map((p,i)=>`<div class="resultitem">${p.type==="bonus"?"＋":"−"} ₹${Number(p.amount).toLocaleString("en-IN")} · ${escapeHtml(p.note||p.type)} <button data-delpay="${i}" style="float:right">Remove</button></div>`).join(""):"No advances or payments recorded.";list.querySelectorAll("[data-delpay]").forEach(b=>b.onclick=()=>{data.payments.splice(Number(b.dataset.delpay),1);save()})}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){renderCalendar();renderYear();renderPayments();$("clock").textContent=new Date().toLocaleTimeString("en-IN",{hour12:true});let e=entry(today());$("worked").textContent=e?.in?duration(calcWorked(e)):"00:00:00";$("activeShift").textContent=e?.shift?shiftName(e.shift):"Not selected";syncSettings()}
function syncSettings(){let s=data.settings;for(let k of ["A","B","C","G"]){$(`shift${k}Start`).value=s.shifts[k][0];$(`shift${k}End`).value=s.shifts[k][1]}$("weeklyOff").value=s.weeklyOff;$("monthlySalary").value=s.salary;$("paidDays").value=s.paidDays;$("otRate").value=s.otRate;$("salaryCycle").value=s.cycle;for(let [k,id] of [["CL","clBalance"],["PL","plBalance"],["SL","slBalance"],["Other","otherBalance"]])$(id).value=s.leaves[k]}
function openEntry(k){selectedDate=k;let e=entry(k)||{};$("modalTitle").textContent="Attendance Entry";$("modalDate").textContent=fmt(k);$("entryStatus").value=e.status||"present";$("entryShift").value=e.shift||"A";$("entryIn").value=e.in||"";$("entryOut").value=e.out||"";$("entryOT").value=e.ot??"";$("entryNotes").value=e.notes||"";$("deleteEntry").style.display=entry(k)?"block":"none";$("modalBack").classList.add("show")}
function closeEntry(){$("modalBack").classList.remove("show")}
function saveEntry(){data.entries[selectedDate]={status:$("entryStatus").value,shift:$("entryShift").value,in:$("entryIn").value,out:$("entryOut").value,ot:Number($("entryOT").value)||0,notes:$("entryNotes").value};closeEntry();save();toast("Attendance saved")}
function goPage(p){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===p+"Page"));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.page===p));$("pageTitle").textContent=({calendar:"My Attendance",reports:"Reports & Insights",salary:"Salary & Payments",settings:"Settings"})[p];closeDrawer();window.scrollTo(0,0)}
function closeDrawer(){$("drawer").classList.remove("open");$("drawerBack").classList.remove("show")}
$("prevMonth").onclick=()=>{viewDate.setMonth(viewDate.getMonth()-1);renderCalendar()};$("nextMonth").onclick=()=>{viewDate.setMonth(viewDate.getMonth()+1);renderCalendar()};$("todayBtn").onclick=()=>{viewDate=new Date();selectedDate=today();goPage("calendar")};
document.querySelectorAll(".tab,.drawer button[data-page]").forEach(b=>b.onclick=()=>goPage(b.dataset.page));
$("menuBtn").onclick=()=>{$("drawer").classList.add("open");$("drawerBack").classList.add("show")};$("drawerClose").onclick=closeDrawer;$("drawerBack").onclick=closeDrawer;
$("modalClose").onclick=closeEntry;$("saveEntry").onclick=saveEntry;$("deleteEntry").onclick=()=>{delete data.entries[selectedDate];closeEntry();save();toast("Entry deleted")};
$("checkIn").onclick=()=>{let e=entry(today())||{status:"present",shift:"A",ot:0,notes:""};if(e.in){toast("Already checked in");return}e.status="present";e.in=new Date().toTimeString().slice(0,5);e.shift=e.shift||"A";data.entries[today()]=e;save();toast("Checked in")};
$("checkOut").onclick=()=>{let e=entry(today());if(!e?.in){toast("Check in first");return}e.out=new Date().toTimeString().slice(0,5);let total=calcWorked(e),shift=data.settings.shifts[e.shift||"A"],planned=mins(shift[1])-mins(shift[0]);if(planned<=0)planned+=1440;e.ot=Math.max(0,(total-planned)/60);save();toast("Checked out · OT "+e.ot.toFixed(1)+"h")};
$("monthInfo").onclick=()=>toast("Tap any calendar date to view or edit its attendance.");
$("prevYear").onclick=()=>{yearView--;renderYear()};$("nextYear").onclick=()=>{yearView++;renderYear()};
$("searchDateBtn").onclick=()=>{let k=$("searchDate").value;if(!k){toast("Choose a date");return}viewDate=parse(k);goPage("calendar");openEntry(k)};
$("searchNotes").oninput=()=>{let q=$("searchNotes").value.toLowerCase();let found=Object.entries(data.entries).filter(([k,e])=>e.notes?.toLowerCase().includes(q)&&q).sort((a,b)=>b[0].localeCompare(a[0]));$("noteResults").innerHTML=found.map(([k,e])=>`<div class="resultitem"><b>${fmt(k)}</b><br>${escapeHtml(e.notes)}</div>`).join("")||"No matching notes."};
$("saveShifts").onclick=()=>{for(let k of ["A","B","C","G"])data.settings.shifts[k]=[$(`shift${k}Start`).value,$(`shift${k}End`).value];save();toast("Shift timings saved")};
$("saveRules").onclick=()=>{data.settings.weeklyOff=$("weeklyOff").value;save();toast("Rules saved")};
$("saveLeave").onclick=()=>{data.settings.leaves={CL:+$("clBalance").value,PL:+$("plBalance").value,SL:+$("slBalance").value,Other:+$("otherBalance").value};save();toast("Leave balances saved")};
$("calculateSalary").onclick=()=>{data.settings.salary=+$("monthlySalary").value;data.settings.paidDays=+$("paidDays").value;data.settings.otRate=+$("otRate").value;data.settings.cycle=$("salaryCycle").value;let keys=Object.keys(data.entries).filter(k=>k.startsWith(today().slice(0,7))),p=keys.reduce((a,k)=>a+(data.entries[k].status==="present"?1:data.entries[k].status==="half"?.5:0),0),ot=keys.reduce((a,k)=>a+(Number(data.entries[k].ot)||0),0),base=data.settings.salary/data.settings.paidDays*p,otpay=ot*data.settings.otRate,adjust=data.payments.reduce((a,x)=>a+(x.type==="bonus"?1:-1)*x.amount,0),net=base+otpay+adjust;$("salaryResult").innerHTML=`Present-equivalent days: <b>${p}</b><br>Pro-rated salary: <b>₹${base.toFixed(2)}</b><br>OT: <b>${ot.toFixed(1)} hours × ₹${data.settings.otRate} = ₹${otpay.toFixed(2)}</b><br>Advances / bonuses: <b>₹${adjust.toFixed(2)}</b><hr>Estimated net: <b>₹${net.toFixed(2)}</b>`;save()};
$("addPayment").onclick=()=>{let amount=+$("paymentAmount").value;if(!amount){toast("Enter amount");return}data.payments.push({type:$("paymentType").value,amount,note:$("paymentNote").value,date:today()});$("paymentAmount").value="";$("paymentNote").value="";save();toast("Payment added")};
$("exportCsv").onclick=()=>{let rows=[["Date","Status","Shift","Check In","Check Out","Worked Minutes","OT Hours","Notes"],...Object.entries(data.entries).sort().map(([k,e])=>[k,e.status,e.shift,e.in,e.out,calcWorked(e),e.ot,e.notes])];download("my-attendance-report.csv",rows.map(r=>r.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\n"),"text/csv")};
$("backupBtn").onclick=()=>download("my-attendance-backup.json",JSON.stringify(data,null,2),"application/json");
$("restoreFile").onchange=async ev=>{try{let f=ev.target.files[0];if(!f)return;let d=JSON.parse(await f.text());if(!d.entries||!d.settings)throw Error();data=d;save();toast("Backup restored")}catch{toast("Invalid backup file")}};
function download(name,content,type){let a=document.createElement("a"),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
$("clearAll").onclick=()=>{if(confirm("Delete all attendance entries and payments?")){data.entries={};data.payments=[];save();toast("Attendance data cleared")}};
function tick(){let e=entry(today());$("clock").textContent=new Date().toLocaleTimeString("en-IN",{hour12:true});$("worked").textContent=e?.in?duration(calcWorked({...e,out:e.out||new Date().toTimeString().slice(0,5)})):"00:00:00"}
render();tick();setInterval(tick,1000);
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));