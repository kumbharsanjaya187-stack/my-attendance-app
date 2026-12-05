const KEY="my-attendance-records-v2";
let records=load();
const $=id=>document.getElementById(id);
const SHIFT={A:{label:"A / M · Morning",start:"06:00",end:"14:00"},B:{label:"B / A · Afternoon",start:"14:00",end:"22:00"},C:{label:"C / N · Night",start:"22:00",end:"06:00"},G:{label:"G · General",start:null,end:null}};
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
function save(){localStorage.setItem(KEY,JSON.stringify(records));render()}
function todayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function timeString(v){return new Date(v).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:true})}
function dateString(k){return new Date(k+"T12:00:00").toLocaleDateString([],{weekday:"short",day:"numeric",month:"short",year:"numeric"})}
function mins(t){const [h,m]=t.split(":").map(Number);return h*60+m}
function duration(ms){const n=Math.max(0,Math.round(ms/60000));return `${Math.floor(n/60)}h ${n%60}m`}
function shiftTimes(r){return r.shift==="G"?{start:r.generalStart,end:r.generalEnd}:SHIFT[r.shift]}
function plannedMs(r){const s=shiftTimes(r);if(!s.start||!s.end)return 0;let d=mins(s.end)-mins(s.start);if(d<=0)d+=1440;return d*60000}
function actualMs(r){return r.in&&r.out?Math.max(0,r.out-r.in):0}
function overtimeMs(r){return Math.max(0,actualMs(r)-plannedMs(r))}
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2100)}
function current(){return records.find(r=>r.date===todayKey())}
function selectedShift(){const s=$("shiftSelect").value;return s==="G"?{shift:s,generalStart:$("generalStart").value,generalEnd:$("generalEnd").value}:{shift:s}}
function checkIn(){let r=current();if(r?.in){toast("Already checked in today.");return}const s=selectedShift();if(s.shift==="G"&&(!s.generalStart||!s.generalEnd||s.generalStart===s.generalEnd)){toast("Set valid General shift times.");return}r=r||{date:todayKey(),in:null,out:null};Object.assign(r,s,{in:Date.now(),out:null});if(!records.includes(r))records.unshift(r);save();toast("Check In saved.");}
function checkOut(){const r=current();if(!r?.in){toast("Please Check In first.");return}if(r.out){toast("Already checked out today.");return}r.out=Date.now();save();toast("Check Out saved.");}

function pad2(n){return String(n).padStart(2,"0")}
function hms(ms){const sec=Math.max(0,Math.floor(ms/1000));return `${pad2(Math.floor(sec/3600))}:${pad2(Math.floor((sec%3600)/60))}:${pad2(sec%60)}`}
function scheduledWindow(r){
 const t=shiftTimes(r);if(!t.start||!t.end)return null;
 const startParts=t.start.split(":").map(Number),endParts=t.end.split(":").map(Number);
 const start=new Date(r.in);start.setHours(startParts[0],startParts[1],0,0);
 // A C-shift check-in after midnight belongs to the shift that started the previous night.
 if(r.shift==="C" && new Date(r.in).getHours()<6)start.setDate(start.getDate()-1);
 const end=new Date(start);end.setHours(endParts[0],endParts[1],0,0);
 if(end<=start)end.setDate(end.getDate()+1);
 return {start,end};
}
function updateLiveFrame(){
 const r=current(),now=Date.now();
 if(!r?.in){
  $("elapsedTime").textContent="00:00:00";$("remainingTime").textContent="--:--:--";
  $("progressPercent").textContent="0%";$("progressFill").style.width="0%";
  $("frameNote").textContent="Check in to start your live shift timer.";return;
 }
 const elapsed=Math.max(0,now-r.in);$("elapsedTime").textContent=hms(elapsed);
 if(r.out){
  $("remainingTime").textContent="00:00:00";$("progressPercent").textContent="100%";$("progressFill").style.width="100%";
  $("frameNote").textContent=`Shift completed. Total time worked: ${duration(actualMs(r))}. OT: ${duration(overtimeMs(r))}.`;return;
 }
 const w=scheduledWindow(r);
 if(!w){$("remainingTime").textContent="—";$("progressPercent").textContent="—";$("progressFill").style.width="0%";$("frameNote").textContent="General shift time frame is not set.";return}
 const total=w.end-w.start,remaining=w.end-now,progress=Math.max(0,Math.min(100,((now-w.start)/total)*100));
 $("remainingTime").textContent=remaining>0?hms(remaining):"00:00:00";
 $("progressPercent").textContent=`${Math.round(progress)}%`;$("progressFill").style.width=`${progress}%`;
 $("frameNote").textContent=remaining>0?`Scheduled shift: ${timeString(w.start)} – ${timeString(w.end)}. ${progress>=100?"Scheduled shift time has passed; check out when finished.":"Timer updates every second."}`:"Scheduled shift end time has passed. Extra time after this point counts toward OT when you check out.";
}

function render(){
 const r=current(),active=!!r?.in&&!r?.out;
 const notesEl=$("dailyNotes");if(notesEl && document.activeElement!==notesEl)notesEl.value=r?.notes||"";$("checkInBtn").disabled=!!r?.in;$("checkOutBtn").disabled=!r?.in||!!r?.out;
 $("shiftSelect").disabled=!!r?.in;$("generalStart").disabled=!!r?.in;$("generalEnd").disabled=!!r?.in;
 $("statusPill").classList.toggle("active",active);$("statusText").textContent=active?"Currently checked in":r?.out?"Day completed":"Not checked in";
 $("hint").textContent=active?`Shift ${r.shift} · In ${timeString(r.in)} · Check out when finished.`:r?.out?`Shift ${r.shift} · Worked ${duration(actualMs(r))} · OT ${duration(overtimeMs(r))}`:"Choose your shift, then tap Check In.";
 const now=new Date(),m=now.getMonth(),y=now.getFullYear(),month=records.filter(x=>{const d=new Date(x.date+"T12:00:00");return d.getMonth()===m&&d.getFullYear()===y});
 $("presentCount").textContent=month.filter(x=>x.in).length;
 const worked=month.reduce((a,x)=>a+actualMs(x),0),ot=month.reduce((a,x)=>a+overtimeMs(x),0);
 $("hoursMonth").textContent=duration(worked);$("otMonth").textContent=duration(ot);
 const list=$("history");list.innerHTML="";
 if(!records.length){list.innerHTML='<div class="empty-state">No attendance yet. Your shift records will appear here.</div>';return}
 [...records].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40).forEach(x=>{
  const card=document.createElement("article");card.className="day-card";
  const worked=x.out?duration(actualMs(x)):x.in?"In progress":"—",ot=x.out?duration(overtimeMs(x)):"—";
  const s=SHIFT[x.shift]||SHIFT.G;
  const safeNotes=(x.notes||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");\n  card.innerHTML=`<div class="day-top"><span class="day-name">${dateString(x.date)} <span class="shift-tag">${x.shift} · ${s.label.split("·").pop().trim()}</span></span><span class="day-hours">${worked}</span></div><div class="times"><div class="time-box"><span>Check In</span><b>${x.in?timeString(x.in):"—"}</b></div><div class="time-box"><span>Check Out</span><b>${x.out?timeString(x.out):"Pending"}</b></div><div class="time-box"><span>OT Hours</span><b>${ot}</b></div></div>${safeNotes?`<div class="note-preview"><b>Daily Notes</b>${safeNotes}</div>`:""}`;
  list.appendChild(card);
 });
}
function updateClock(){$("liveClock").textContent=new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true});$("todayDate").textContent=new Date().toLocaleDateString([],{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
$("shiftSelect").addEventListener("change",()=>{$("generalTimes").classList.toggle("visible",$("shiftSelect").value==="G")});
$("checkInBtn").addEventListener("click",checkIn);$("checkOutBtn").addEventListener("click",checkOut);
$("saveNotesBtn").addEventListener("click",()=>{
 const value=$("dailyNotes").value.trim();
 let r=current();
 if(!r){r={date:todayKey(),in:null,out:null,shift:$("shiftSelect").value};if(r.shift==="G"){r.generalStart=$("generalStart").value;r.generalEnd=$("generalEnd").value;}records.unshift(r);}
 r.notes=value;save();toast(value?"Daily notes saved.":"Daily notes cleared.");
});
$("clearBtn").addEventListener("click",()=>{if(records.length&&confirm("Delete all attendance records from this device?")){records=[];save();toast("Records cleared.")}});
$("exportBtn").addEventListener("click",()=>{if(!records.length){toast("No records to export.");return}const rows=[["Date","Shift","Planned Start","Planned End","Check In","Check Out","Worked","OT","Notes"],...records.map(r=>{const s=shiftTimes(r);return[r.date,r.shift,s.start||"",s.end||"",r.in?new Date(r.in).toISOString():"",r.out?new Date(r.out).toISOString():"",r.out?duration(actualMs(r)):"",r.out?duration(overtimeMs(r)):"",r.notes||""]})];const csv=rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(",")).join("\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="my-attendance.csv";a.click();URL.revokeObjectURL(url);toast("CSV exported.")});
updateClock();render();updateLiveFrame();setInterval(()=>{updateClock();updateLiveFrame()},1000);
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));