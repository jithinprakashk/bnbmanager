const cfg=window.BNB_CONFIG||{};
const configured=cfg.SUPABASE_URL&&!cfg.SUPABASE_URL.startsWith("YOUR_")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.startsWith("YOUR_");
const sb=configured?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
let currentUser=null,property="Ground Floor",viewDate=new Date(),bookings=[],expenses=[],editingId=null,selectedDate=null,holdTimer=null,holdTriggered=false;
const fmt=d=>new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
const iso=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n)||0);
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2400)}
function setError(id,s){$(id).textContent=s||""}
function showApp(){ $("login").classList.add("hidden");$("app").classList.remove("hidden");loadBookings();loadExpenses(); }
async function loadBookings(){
 const {data,error}=await sb.from("bookings").select("*").order("start_date");
 if(error){toast("Could not load bookings: "+error.message);return}
 bookings=data||[];renderCalendar();renderUpcoming();renderRevenue();
}
async function loadExpenses(){
 const {data,error}=await sb.from("expenses").select("*").order("expense_date",{ascending:false});
 if(error){toast("Could not load expenses: "+error.message);return}
 expenses=data||[];renderRevenue();
}
function nights(b){return Math.max(1,Number(b.days)||1)}
function datesFor(b){const a=[];const start=new Date(b.start_date+"T00:00:00");for(let i=0;i<nights(b);i++){const d=new Date(start);d.setDate(d.getDate()+i);a.push(iso(d))}return a}
function bookingOn(date,prop=property){return bookings.find(b=>b.property===prop&&datesFor(b).includes(date))}
function renderCalendar(){
 $("monthTitle").textContent=viewDate.toLocaleDateString("en-IN",{month:"long",year:"numeric"});
 const first=new Date(viewDate.getFullYear(),viewDate.getMonth(),1),last=new Date(viewDate.getFullYear(),viewDate.getMonth()+1,0);
 let offset=(first.getDay()+6)%7,html="";
 for(let i=0;i<offset;i++)html+='<div class="day empty"></div>';
 const today=iso(new Date());
 for(let day=1;day<=last.getDate();day++){
  const d=new Date(viewDate.getFullYear(),viewDate.getMonth(),day),key=iso(d),b=bookingOn(key);
  html+=`<button class="day ${b?"booked":""} ${key===today?"today":""} ${key<today?"past":""}" data-date="${key}" ${b?'data-booking="'+b.id+'"':""}><span class="num">${day}</span>${b?`<span class="sub">${escapeHtml(b.guest_name)}</span>`:""}</button>`;
 }
 $("calendar").innerHTML=html;
 $("calendar").querySelectorAll(".day[data-date]").forEach(el=>{
  const start=()=>{holdTriggered=false;holdTimer=setTimeout(()=>{holdTriggered=true;const b=bookingOn(el.dataset.date);openBooking(el.dataset.date,b)},550)};
  const cancel=()=>{if(holdTimer)clearTimeout(holdTimer);holdTimer=null};
  el.addEventListener("pointerdown",start);["pointerup","pointerleave","pointercancel"].forEach(e=>el.addEventListener(e,cancel));
  el.addEventListener("contextmenu",e=>{e.preventDefault();const b=bookingOn(el.dataset.date);openBooking(el.dataset.date,b)});
  el.addEventListener("click",()=>{if(holdTriggered){holdTriggered=false;return}const b=bookingOn(el.dataset.date);if(b)openBooking(el.dataset.date,b)});
 });
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderUpcoming(){
 const upcoming=bookings.filter(b=>b.property===property&&datesFor(b).at(-1)>=iso(new Date())).sort((a,b)=>a.start_date.localeCompare(b.start_date)).slice(0,5);
 $("upcoming").innerHTML=upcoming.length?'<h3>Upcoming stays</h3>'+upcoming.map(b=>`<div class="upcoming-item"><div><strong>${escapeHtml(b.guest_name)}</strong><small>${fmt(b.start_date)} · ${b.days} day(s)</small></div><strong>${money(b.amount)}</strong></div>`).join(""):"";
}
function openBooking(date,b){
 selectedDate=b?b.start_date:date;editingId=b?.id||null;
 $("modalTitle").textContent=b?"Edit booking":"New booking";
 $("selectedDateLabel").textContent=`${property} · ${fmt(selectedDate)}`;
 $("guestName").value=b?.guest_name||"";$("days").value=b?.days||1;$("amount").value=b?.amount??"";
 $("numberOfPeople").value=b?.number_of_people??"";$("advancePaid").value=b?.advance_paid??"";$("fullyPaid").checked=b?Number(b.advance_paid||0)>0&&Number(b.advance_paid||0)>=Number(b.amount||0):false;
 syncRemainingAmount();
 $("phone").value=b?.phone||"";$("notes").value=b?.notes||"";
 $("deleteBooking").classList.toggle("hidden",!b);setError("bookingError","");
 $("bookingModal").classList.remove("hidden");setTimeout(()=>$("guestName").focus(),100);
}
function closeModal(){$("bookingModal").classList.add("hidden");editingId=null}
async function saveBooking(e){
 e.preventDefault();setError("bookingError","");
 const days=Number($("days").value),amount=Number($("amount").value);
 const numberOfPeople=$("numberOfPeople").value=== ""?null:Number($("numberOfPeople").value);
 const advancePaid=$("advancePaid").value=== ""?null:Number($("advancePaid").value);
 const remainingAmount=amount-Math.min(Number(advancePaid)||0,amount);
 if(!days||days<1||days>365||amount<0){setError("bookingError","Enter a valid number of days and amount.");return}
 if((numberOfPeople!==null&&(numberOfPeople<1||numberOfPeople>100))||(advancePaid!==null&&(advancePaid<0||advancePaid>amount))||(remainingAmount<0)){setError("bookingError","Enter valid optional payment and guest values. Advance paid cannot exceed the total amount.");return}
 const payload={property,start_date:selectedDate,days,guest_name:$("guestName").value.trim(),phone:$("phone").value.trim()||null,notes:$("notes").value.trim()||null,amount,number_of_people:numberOfPeople,advance_paid:advancePaid,remaining_amount:remainingAmount};
 if(!payload.guest_name){setError("bookingError","Guest name is required.");return}
 const end=new Date(selectedDate+"T00:00:00");end.setDate(end.getDate()+days-1);const occupied=[];
 for(let i=0;i<days;i++){const d=new Date(selectedDate+"T00:00:00");d.setDate(d.getDate()+i);occupied.push(iso(d))}
 const conflict=bookings.find(b=>b.property===property&&b.id!==editingId&&datesFor(b).some(d=>occupied.includes(d)));
 if(conflict){setError("bookingError",`Dates overlap with ${conflict.guest_name}'s booking.`);return}
 const {error}=editingId?await sb.from("bookings").update(payload).eq("id",editingId):await sb.from("bookings").insert(payload);
 if(error){setError("bookingError",error.message);return}
 closeModal();toast("Booking saved");await loadBookings();
}
async function deleteBooking(){
 if(!editingId||!confirm("Delete this booking?"))return;
 const {error}=await sb.from("bookings").delete().eq("id",editingId);
 if(error){setError("bookingError",error.message);return}closeModal();toast("Booking deleted");await loadBookings();
}
function initMonthFilter(){
 const s=$("monthFilter");const now=new Date();
 for(let i=0;i<24;i++){const d=new Date(now.getFullYear(),now.getMonth()-i,1),v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;const o=document.createElement("option");o.value=v;o.textContent=d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});s.append(o)}
}
function filtered(){
 let rows=[...bookings],m=$("monthFilter").value,p=$("propertyFilter").value,from=$("fromDate").value,to=$("toDate").value;
 if(m)rows=rows.filter(b=>b.start_date.startsWith(m));if(p!=="All")rows=rows.filter(b=>b.property===p);
 if(from)rows=rows.filter(b=>b.start_date>=from);if(to)rows=rows.filter(b=>b.start_date<=to);
 return rows.sort((a,b)=>b.start_date.localeCompare(a.start_date));
}
function filteredExpenses(){
 let rows=[...expenses],m=$("monthFilter").value,from=$("fromDate").value,to=$("toDate").value;
 if(m)rows=rows.filter(e=>e.expense_date.startsWith(m));
 if(from)rows=rows.filter(e=>e.expense_date>=from);if(to)rows=rows.filter(e=>e.expense_date<=to);
 return rows.sort((a,b)=>b.expense_date.localeCompare(a.expense_date));
}
function pendingAmount(b){return Math.max(b.remaining_amount!=null?Number(b.remaining_amount):Number(b.amount||0)-Number(b.advance_paid||0),0)}
async function deleteExpense(id){
 if(!confirm("Delete this expense?"))return;
 const {error}=await sb.from("expenses").delete().eq("id",id);
 if(error){toast("Could not delete expense: "+error.message);return}
 await loadExpenses();toast("Expense deleted");
}
function renderRevenue(){
 const rows=filtered();const bookingTotal=rows.reduce((s,b)=>s+Number(b.amount||0),0);const advanceTotal=rows.reduce((s,b)=>s+Math.min(Number(b.advance_paid||0),Number(b.amount||0)),0);const pendingTotal=rows.reduce((s,b)=>s+pendingAmount(b),0);const expenseRows=filteredExpenses();const expenseTotal=expenseRows.reduce((s,e)=>s+Number(e.amount||0),0);
 $("totalAmount").textContent=money(bookingTotal);$("advanceTotal").textContent=money(advanceTotal);$("pendingTotal").textContent=money(pendingTotal);$("expenseTotal").textContent=money(expenseTotal);$("netRevenue").textContent=money(bookingTotal-expenseTotal);$("bookingCount").textContent=rows.length;
 $("revenueRows").innerHTML=rows.map(b=>`<tr><td>${fmt(b.start_date)}<small>${b.days} day(s)</small></td><td>${escapeHtml(b.guest_name)}<small>${escapeHtml(b.property)}</small></td><td class="right amount-cell">${money(pendingAmount(b))}</td><td class="right amount-cell">${money(b.amount)}</td></tr>`).join("");
 $("emptyRevenue").classList.toggle("hidden",rows.length>0);
 $("expenseRows").innerHTML=expenseRows.map(e=>`<tr><td>${fmt(e.expense_date)}</td><td>${escapeHtml(e.category)}</td><td class="right amount-cell">${money(e.amount)}</td><td class="right"><button type="button" class="expense-delete" data-expense-id="${escapeHtml(e.id)}" aria-label="Delete expense" title="Delete expense"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button></td></tr>`).join("");
 $("emptyExpenses").classList.toggle("hidden",expenseRows.length>0);
 $("expenseRows").querySelectorAll("[data-expense-id]").forEach(button=>button.onclick=()=>deleteExpense(button.dataset.expenseId));
}
async function exportCsv(){
 const button=$("exportCsv");button.disabled=true;button.textContent="Preparing CSV...";
 const {data,error}=await sb.from("bookings").select("id,property,start_date,days,guest_name,phone,notes,amount,number_of_people,advance_paid,remaining_amount,created_at,updated_at").order("start_date",{ascending:false});
 if(error){toast("Could not download history: "+error.message);button.disabled=false;button.textContent="Download full history CSV ↓";return}
 const rows=data||[];
 const dataRows=[["Booking ID","Start date","Property","Days","Guest","Number of people","Phone","Additional info","Amount","Advance paid","Remaining amount","Created at","Updated at"],...rows.map(b=>[b.id,b.start_date,b.property,b.days,b.guest_name,b.number_of_people??"",b.phone||"",b.notes||"",b.amount,b.advance_paid??"",b.remaining_amount??"",b.created_at||"",b.updated_at||""])];
 const csv=dataRows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
 const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="nilavu-homestay-booking-history.csv";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);
 button.disabled=false;button.textContent="Download full history CSV ↓";toast(`Downloaded ${rows.length} booking(s)`);
}
async function exportExpenseCsv(){
 const button=$("exportExpenseCsv");button.disabled=true;button.textContent="Preparing CSV...";
 const {data,error}=await sb.from("expenses").select("id,expense_date,category,amount,created_at").order("expense_date",{ascending:false});
 if(error){toast("Could not download expense history: "+error.message);button.disabled=false;button.textContent="Download expense history CSV ↓";return}
 const rows=data||[];
 const dataRows=[["Expense ID","Date","Type","Amount","Created at"],...rows.map(e=>[e.id,e.expense_date,e.category,e.amount,e.created_at||""])];
 const csv=dataRows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
 const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="nilavu-homestay-expense-history.csv";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);
 button.disabled=false;button.textContent="Download expense history CSV ↓";toast(`Downloaded ${rows.length} expense(s)`);
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();setError("loginError","");if(!configured){setError("loginError","Supabase is not configured yet. Add your project URL and anon key in config.js.");return}
 const {error}=await sb.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error){setError("loginError",error.message);return}
 const {data}=await sb.auth.getSession();currentUser=data.session?.user;showApp()});
$("logout").onclick=async()=>{await sb.auth.signOut();$("app").classList.add("hidden");$("login").classList.remove("hidden")};
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===t));$("bookingsPage").classList.toggle("hidden",t.dataset.page!=="bookings");$("revenuePage").classList.toggle("hidden",t.dataset.page!=="revenue");if(t.dataset.page==="revenue")renderRevenue()});
document.querySelectorAll(".property").forEach(t=>t.onclick=()=>{property=t.dataset.property;document.querySelectorAll(".property").forEach(x=>x.classList.toggle("active",x===t));renderCalendar();renderUpcoming()});
$("prevMonth").onclick=()=>{viewDate.setMonth(viewDate.getMonth()-1);renderCalendar()};$("nextMonth").onclick=()=>{viewDate.setMonth(viewDate.getMonth()+1);renderCalendar()};
["monthFilter","propertyFilter","fromDate","toDate"].forEach(id=>$(id).addEventListener("change",renderRevenue));
$("clearFilters").onclick=()=>{$("monthFilter").value="";$("propertyFilter").value="All";$("fromDate").value="";$("toDate").value="";renderRevenue()};
$("exportCsv").onclick=exportCsv;$("exportExpenseCsv").onclick=exportExpenseCsv;$("bookingForm").addEventListener("submit",saveBooking);$("deleteBooking").onclick=deleteBooking;
["closeModal","cancelModal"].forEach(id=>$(id).onclick=closeModal);$("bookingModal").addEventListener("click",e=>{if(e.target===$("bookingModal"))closeModal()});

function syncRemainingAmount(){
 const amount=Number($("amount").value)||0;
 const advance=Number($("advancePaid").value)||0;
 $("remainingAmount").value=amount-Math.min(Math.max(advance,0),amount);
}
function syncFullyPaid(){
 if(!$("fullyPaid").checked)return;
 const amount=Number($("amount").value)||0;
 $("advancePaid").value=amount?String(amount):"";
 syncRemainingAmount();
}
function syncFullyPaidState(){
 const amount=Number($("amount").value)||0;
 const advance=Number($("advancePaid").value)||0;
 $("fullyPaid").checked=amount>0&&advance===amount;
}
$("fullyPaid").addEventListener("change",()=>{syncFullyPaid();syncRemainingAmount()});
$("amount").addEventListener("input",()=>{if($("fullyPaid").checked)syncFullyPaid();else syncRemainingAmount();syncFullyPaidState()});
$("advancePaid").addEventListener("input",()=>{syncRemainingAmount();syncFullyPaidState()});
const cleaningChargeDefaults={"Cleaning charge GF":500,"Cleaning charge FF":400,"Outside cleaning":1000,"Daily cleaning charge":2000};
$("expenseCategory").addEventListener("change",()=>{$("expenseAmount").value=cleaningChargeDefaults[$("expenseCategory").value]||""});
$("expenseForm").addEventListener("submit",async e=>{
 e.preventDefault();setError("expenseError","");
 const category=$("expenseCategory").value,expenseDate=$("expenseDate").value,amount=Number($("expenseAmount").value);
 if(!category||!expenseDate||amount<0||!Number.isFinite(amount)){setError("expenseError","Enter a category, date, and valid amount.");return}
 const {error}=await sb.from("expenses").insert({category,expense_date:expenseDate,amount});
 if(error){setError("expenseError",error.message);return}
 $("expenseCategory").value="Cleaning charge GF";$("expenseAmount").value="500";$("expenseDate").value=iso(new Date());toast("Expense saved");await loadExpenses();
});
initMonthFilter();
$("expenseDate").value=iso(new Date());

const savedTheme=localStorage.getItem("bnb-theme");
const preferredTheme=savedTheme||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
function applyTheme(theme){
 document.documentElement.dataset.theme=theme;
 const dark=theme==="dark";
 $("themeIcon").textContent=dark?"☀":"☾";
 $("themeToggle").setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");
 $("themeToggle").title=dark?"Switch to light mode":"Switch to dark mode";
 document.querySelector('meta[name="theme-color"]')?.setAttribute("content",dark?"#171a20":"#f7f8fa");
}
applyTheme(preferredTheme);
$("themeToggle").onclick=()=>{const theme=document.documentElement.dataset.theme==="dark"?"light":"dark";localStorage.setItem("bnb-theme",theme);applyTheme(theme)};

if(configured){sb.auth.getSession().then(({data})=>{if(data.session){currentUser=data.session.user;showApp()}});sb.auth.onAuthStateChange((_event,session)=>{if(session&&!currentUser){currentUser=session.user;showApp()}else if(!session){currentUser=null}})}
