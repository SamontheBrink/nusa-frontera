/* ============================================================
   NUSA FRONTERA — screens, map and bar
   Reads and changes the game through engine.js only.
   ============================================================ */
{
const $ = id => document.getElementById(id);
const MONTH_MS = 2000;          // how long one month takes on screen
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

let mode = "cover";             // cover, intro, rules, design, play, end
let stage = null, monthsLeft = 0, acc = 0, modalOpen = false, lastT = 0;
let decisionMonths = [];        // months at which decisions are due, for the progress strip

/* ---------------- Bottom bar ---------------- */
const trackerRow = k => `<div class="t"><span>${TRACKER_LABELS[k]}</span><i><b id="tb-${k}"></b></i><span id="tv-${k}">–</span></div>`;
$("trackers").innerHTML = `<div class="k">Tipping conditions</div>${CONDITION_KEYS.map(trackerRow).join("")}
  <div class="k proof">Proof</div>${trackerRow("evidence")}`;

function setTracker(k, v) {
  const b = $("tb-" + k), s = $("tv-" + k);
  if (v == null) { b.style.width = "0"; s.textContent = "–"; return; }
  const r = Math.round(v);
  b.style.width = r + "%"; b.className = r >= 70 ? "" : r >= 40 ? "mid" : "low"; s.textContent = r;
}

function setFlow(cost, rev) {
  if (cost == null) { $("b2").innerHTML = "–"; $("b2r").innerHTML = "–"; $("b2n").innerHTML = "–"; return; }
  const net = rev - cost;
  $("b2").innerHTML = fmt(cost); $("b2r").innerHTML = fmt(rev);
  $("b2n").innerHTML = `<span class="money">${COIN}${net < 0 ? "−" : "+"}${Math.abs(Math.round(net)).toLocaleString("en-GB")}<span class="sr">&nbsp;coins a month</span></span>`;
  $("b2n").className = net < 0 ? "neg" : "pos";
}

function barRules() {
  $("b1k").textContent = "Budget"; $("b1").innerHTML = fmt(START_BUDGET);
  setFlow(null);
  TRACKER_KEYS.forEach(k => setTracker(k, null));
  $("b3").innerHTML = `–`; $("b4k").textContent = ""; $("b4").textContent = ""; $("b5").textContent = "";
  $("b6").innerHTML = `<div class="k">Month</div><div class="mid">Not started</div><div class="k" style="margin-top:6px">The three tipping conditions show whether the system is getting there. Evidence shows whether you can prove it.</div>`;
}

function barDesign() {
  const chosen = LEVERS.map(l => pick[l] && DESIGN[l].options[pick[l]]).filter(Boolean);
  const setup = chosen.reduce((a, o) => a + o.setup, 0), monthly = chosen.reduce((a, o) => a + o.monthly, 0);
  $("b1k").textContent = "Budget left after building"; $("b1").innerHTML = fmt(START_BUDGET - setup);
  setFlow(monthly, 0);
  const start = startingTrackers(pick);
  TRACKER_KEYS.forEach(k => setTracker(k, start[k]));
  $("b3").innerHTML = `${FLEET_START} <span class="k">boats to start</span>`;
  $("b4k").textContent = "Can grow to";
  $("b4").textContent = pick.power ? DESIGN.power.options[pick.power].fleetCap + " boats" : "?";
  $("b5").textContent = "";
  $("b6").innerHTML = `<div class="k">Design stage</div><div class="mid">${chosen.length} of 4 choices made</div>
    <div class="pips">${LEVERS.map(l => `<i class="${pick[l] ? "done" : ""}"></i>`).join("")}</div>
    <div class="k">Each choice pushes one condition up and another down. Evidence starts low for everyone: it builds as the fleet runs.</div>`;
}

function barPlay() {
  $("b1k").textContent = "Cash remaining"; $("b1").innerHTML = fmt(Math.max(0, state.cash));
  setFlow(state.monthly, revenue());
  TRACKER_KEYS.forEach(k => setTracker(k, state.trackers[k]));
  $("b3").innerHTML = `${Math.floor(state.fleet)} <span class="k">boats${mode === "end" && state.outcome !== "tip" ? " · all back at the dock" : idle ? ` · ${idle} stuck at the dock` : ""}</span>`;
  $("b4k").textContent = "Journeys so far"; $("b4").textContent = Math.round(state.journeys).toLocaleString("en-GB");
  $("b5").textContent = `${reachedNow()} of 5 outer islands reached`;
  const m = state.month;
  const next = mode === "end" ? "Finished" : modalOpen && monthsLeft === 0 ? "Decision now"
    : monthsLeft > 0 ? `Next decision in ${monthsLeft} month${monthsLeft === 1 ? "" : "s"}` : "";
  $("b6").innerHTML = `<div class="k">Month</div><div class="big">${m} <span class="k">of ${GAME_MONTHS}</span></div>
    <div class="pips">${Array.from({ length: GAME_MONTHS }, (_, i) => `<i class="${i < m ? "done" : ""} ${decisionMonths.includes(i + 1) ? "dec" : ""}"></i>`).join("")}</div>
    <div class="k">${next}</div>`;
}

/* ---------------- Modal ---------------- */
function openModal(html, cls = "") {
  const pop = $("pop");
  pop.className = "pop " + cls; pop.innerHTML = html; pop.scrollTop = 0;
  $("veil").classList.add("on"); modalOpen = true;
  const first = pop.querySelector("button, a, textarea");
  if (first) first.focus({ preventScroll: true });
  if (mode === "play") barPlay();
}
function closeModal() { $("veil").classList.remove("on"); modalOpen = false; pin = null; }

let toastTimer;
function toast(text) {
  const t = $("toast"); t.textContent = text; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 3200);
}

/* ---------------- Views ---------------- */
function show(view) {
  ["cover", "mapview", "design"].forEach(v => $(v).classList.toggle("on", v === view || (view === "cover" && v === "mapview")));
  document.body.classList.toggle("covering", view === "cover");
  $("title").hidden = view === "cover";
  if (view === "mapview" || view === "cover") fit();
}

function goIntro() {
  mode = "intro"; show("mapview"); $("bar").hidden = true;
  openModal(`<div class="k">Welcome</div><h2 id="popTitle">Nusa Frontera</h2>
    <p>Nusa Frontera is a scatter of islands in a warm, sheltered sea. Beautiful, but badly connected. The only hospital sits on the main island, Ora. Outer islands rely on old, slow, infrequent ferries to reach it. Safely and quickly transporting patients to the hospital is Nusa Frontera's greatest challenge.</p>
    <p>The straits between the islands are a protected seabird migration corridor. Flying over isn't an option. No drones, no seaplanes.</p>
    <p>A small innovation fund wants to know if robotic boats could work here instead.</p>
    <p><strong>You're the funder. Let's design the fleet.</strong></p>
    <div class="actions"><button class="go" id="mNext">Continue</button></div>`);
  $("mNext").onclick = goRules;
}

function goRules() {
  mode = "rules"; $("bar").hidden = false; barRules(); fit();
  openModal(`<div class="k">Before you start</div><h2 id="popTitle">How This Works</h2>
    <div class="cols"><div>
    <p>Your goal is to get this system to <strong>tip</strong>: make robo-boats something the islands rely on, and can pay for, without the grant.</p>
    <p>Our research suggests a new technology tips when it becomes the most <strong>attractive</strong>, <strong>accessible</strong> and <strong>affordable</strong> option. Those three conditions are tracked along the bottom of the screen, from 0 to 100.</p>
    <p>You have ${fmt(START_BUDGET)} and ${GAME_MONTHS} months. Your coins pay for building the fleet, running it every month, and every decision along the way. Your first four decisions set where each condition starts.</p>
    <p>Along the way you'll find ways for the fleet to earn some coins back. The closer revenue gets to covering the running cost, the closer the system is to paying for itself.</p>
    </div>
    <dl class="box def" style="margin:0">
      <dt>Attractive</dt><dd>Do islanders choose the robo-boats over the old ferries, and not just in emergencies?</dd>
      <dt>Accessible</dt><dd>Can people on every island get a boat when they need one?</dd>
      <dt>Affordable</dt><dd>Can whoever's paying keep paying? First that's the grant, then whoever takes over.</dd>
      <dt>Evidence</dt><dd>Not a condition for tipping, but you'll need it to prove the system works. It builds from what you learn, and from every journey the fleet makes.</dd>
    </dl></div>
    <div class="actions" style="margin-top:14px"><button class="go" id="mNext">Design the boats</button></div>`, "end");
  $("mNext").onclick = goDesign;
}

/* ---------------- Design stage: the boat builder ---------------- */
const LEVERS = ["autonomy", "maintenance", "power", "comms"];
const QUESTIONS = {
  autonomy: "How much do the robo-boats think for themselves?",
  maintenance: "Who keeps the robo-boats running?",
  power: "What keeps the fleet moving?",
  comms: "How do the boats know where they are, and how far can they go?"
};
let pick = {}, stepI = 0;

function goDesign() {
  closeModal(); mode = "design"; show("design"); $("bar").hidden = false;
  pick = {}; stepI = 0; state = freshState();
  renderStep(); barDesign();
}

function renderStep() {
  const n = Object.keys(pick).length;
  $("boatcap").textContent = n === 4 ? "Your robo-boat, ready to build." : n ? "Your robo-boat so far." : "A plain robo-boat. Make four choices to build yours.";
  if (stepI >= LEVERS.length) {
    const chosen = LEVERS.map(l => DESIGN[l].options[pick[l]]);
    const setup = chosen.reduce((a, o) => a + o.setup, 0), monthly = chosen.reduce((a, o) => a + o.monthly, 0);
    $("step").innerHTML = `<div class="k">All four choices made</div><h2>Your Robo-Boats</h2>
      <p>${chosen.map(o => `<strong>${o.name}</strong>`).join(" · ")}</p>
      <p>Building the fleet costs ${fmt(setup)}, leaving ${fmt(START_BUDGET - setup)}. Running it costs ${fmt(monthly)} a month. The trackers below show where your system starts.</p>
      <div class="nav"><button class="ghost" id="back">Change a choice</button><button class="go" id="launch">Continue</button></div>`;
    $("back").onclick = () => { stepI = LEVERS.length - 1; renderStep(); };
    $("launch").onclick = goLaunch;
    $("launch").focus({ preventScroll: true });
    return;
  }
  const lever = LEVERS[stepI], L = DESIGN[lever];
  $("step").innerHTML = `<div class="k">Step ${stepI + 1} of 4 · ${L.label}</div><h2>${QUESTIONS[lever]}</h2>
    <p>Pick one. You'll see the boat and the trackers change.</p>` +
    Object.entries(L.options).map(([id, o]) => `<button class="choice" data-o="${id}" aria-pressed="${pick[lever] === id}">
      <strong>${o.name}</strong><span>${o.desc}</span><em>${o.meta} · Set-up ${fmt(o.setup)} · ${fmt(o.monthly)}/mo</em></button>`).join("") +
    `<div class="nav">${stepI ? '<button class="ghost" id="back">Back</button>' : ""}<button class="go" id="next" ${pick[lever] ? "" : "disabled"}>${stepI === 3 ? "See your boat" : "Next"}</button></div>`;
  $("step").querySelectorAll(".choice").forEach(btn => btn.onclick = () => {
    pick[lever] = btn.dataset.o; renderStep(); barDesign();
    $("next").focus({ preventScroll: true });
  });
  if ($("back")) $("back").onclick = () => { stepI--; renderStep(); };
  $("next").onclick = () => { stepI++; renderStep(); };
}

/* ---------------- Gameplay ---------------- */
function goLaunch() {
  state = freshState(); state.choices = { ...pick }; setupFromDesign();
  mode = "play"; show("mapview"); syncFleet(true);
  stage = FIRST_DECISION.stage; monthsLeft = FIRST_DECISION.months;
  decisionMonths = [FIRST_DECISION.months];
  barPlay();
  openModal(`<div class="k">Month 0</div><h2 id="popTitle">Before You Launch</h2>
    <p>Once you launch, time moves in months and your coins tick down automatically. You have ${GAME_MONTHS} months.</p>
    <p>Every so often something happens and you'll choose how to respond. Choices cost money, and the slower ones take a few months to land.</p>
    <p>Keep an eye on the three conditions as you go, and on the map: boats on the water, routes lit up, and boats stuck at the dock all tell you how the system is doing.</p>
    <div class="actions"><button class="go" id="mNext">Launch your fleet</button></div>`);
  $("mNext").onclick = () => { closeModal(); barPlay(); };
}

function tick(dt) {
  if (mode !== "play" || modalOpen) return;
  if (monthsLeft > 0) {
    acc += dt;
    if (acc < MONTH_MS) return;
    acc = 0;
    const r = stepMonth(); monthsLeft--;
    syncFleet(); barPlay();
    if (r.failed) { state.outcome = "fail"; return goEnd(); }
    if (r.notice) return showEvent(r.notice);
  }
  if (monthsLeft === 0) stage === "investor" ? showInvestor() : showDecision(stage);
}

function showEvent(n) {
  pin = pinFor(n.title);
  openModal(`<div class="k">Month ${state.month} · Something happened</div><h2 id="popTitle">${n.title}</h2>
    <p>${n.text}</p>${n.cost ? `<p class="stake">Cost: ${fmt(n.cost)}</p>` : ""}
    <div class="actions"><button class="go" id="mNext">Continue</button></div>`, "event");
  $("mNext").onclick = () => { closeModal(); barPlay(); };
}

function showDecision(st) {
  const table = tableFor(st), P = POPUPS[table];
  pin = st === "accessible" && state.choices.comms === "buoys" ? { label: "Buoys offline", ...routeMid(1) } : null;
  openModal(`<div class="k">Month ${state.month} · Decision · ${P.badge}</div><h2 id="popTitle">${P.heading}</h2>
    ${P.body.map(p => `<p>${p}</p>`).join("")}
    <p class="stake">${stakeLine(P.stake)} You have ${fmt(state.cash)}, and the fleet costs ${fmt(state.monthly)} a month to run${revenue() ? `, with ${fmt(revenue())} a month coming back in revenue` : ""}.</p>
    <div class="opts">${Object.entries(OPTIONS[table]).map(([id, o]) => `<button class="opt" data-c="${id}">
      <strong>${o.title}</strong><span class="d">${o.desc}</span><span class="m">${optionMeta(o)}</span></button>`).join("")}</div>`, "wide");
  $("pop").querySelectorAll(".opt").forEach(b => b.onclick = () => {
    const r = decide(st, b.dataset.c);
    closeModal(); syncFleet(); toast(r.label);
    if (r.failed) { state.outcome = "fail"; return goEnd(); }
    stage = r.next; monthsLeft = r.months; acc = 0;
    decisionMonths.push(state.month + r.months);
    barPlay();
  });
}

function stakeLine(k) {
  if (k === "reliability") {
    const n = Math.max(1, Math.floor(state.fleet));
    return `${idle} of your ${n} boats ${idle === 1 ? "is" : "are"} stuck at the dock. Breakdowns make the service less attractive and less accessible, every month they go on.`;
  }
  if (k === "revenue") return revenue() ? "" : "The fleet doesn't earn anything yet.";
  return `${TRACKER_LABELS[k]} is currently <strong>${Math.round(state.trackers[k])}/100</strong>.`;
}

function showInvestor() {
  openModal(`<div class="k">Month ${state.month} · The investor</div><h2 id="popTitle">${INVESTOR.heading}</h2>
    ${investorBody().map(p => `<p>${p}</p>`).join("")}
    <p class="stake">They'll look at all three tipping conditions, and the evidence. You have ${fmt(state.cash)}.</p>
    <div class="opts">${Object.entries(INVESTOR.options).map(([id, o]) => {
      const cant = o.cost && state.cash <= o.cost;
      return `<button class="opt" data-c="${id}" ${cant ? "disabled" : ""}>
      <strong>${o.title}</strong><span class="d">${o.desc}</span><span class="m">${o.cost ? fmt(o.cost) : "No cost"} · ${o.helps}${cant ? " — you can't afford this" : ""}</span></button>`; }).join("")}</div>`, "wide");
  $("pop").querySelectorAll(".opt").forEach(b => b.onclick = () => { decideInvestor(b.dataset.c); closeModal(); goEnd(); });
}

/* ---------------- Endings ---------------- */
const lc = s => s.charAt(0).toLowerCase() + s.slice(1);

function goEnd() {
  mode = "end"; monthsLeft = 0; syncFleet(); barPlay();
  const tipped = state.outcome === "tip";
  let body, cls;
  if (tipped) {
    cls = "good";
    const f = tipFunding(), m = state.month, fl = state.flags, tour = f.inv === "charters";
    const via = state.investorRoute === "study" ? " The economic modelling gave their board the confidence to scale." : " The islanders' own account convinced them the demand is real.";
    const rows = f.own.map(r => ({ label: r.label + " (you set this up)", amount: r.amount }));
    rows.push({ label: `${INCOME_LABELS[f.inv]} (the investor)`, amount: f.scaled });
    const total = rows.reduce((a, r) => a + r.amount, 0);
    body = `<div class="cols"><div>
        <p><strong>The system tipped.</strong> ${tour ? "The resort company" : "The fishing business"} is in. Nusa Frontera's robo-boats have gone from a donor-funded pilot to something with a life, and a funder, beyond this budget.${via}</p>
        <p><strong>Month ${m + 1}.</strong> ${tour ? "The resort company's first boats join the fleet. Charters move onto their own boats, and every robo-boat on the routes stays on the routes." : "The fishing business's first boats join the fleet, with more pontoons. Fish moves to Ora's market on the same routes as patients."}</p>
        <p><strong>Month ${m + 3}.</strong> ${tour ? "Tourist charters" : "Fish freight"} now bring in ${fmt(f.scaled)} a month. At this scale, the commercial work pays for the whole network, emergency runs included.</p>
        <p><strong>Month ${m + 4}.</strong> ${fl.passengerFees ? "Everyday trips keep the small fee you introduced. Emergency runs stay free." : "Emergency runs and everyday trips stay free for islanders."}</p>
        <p style="margin:0">This is what our research calls a <strong>tipping point</strong>: ${lc(TIPPING_POINT_DEFINITION)}</p>
      </div><div class="box" style="margin:0"><h3>Month ${m + 6}: the grant ends, the boats keep running</h3>
        <p class="stake">What now covers the ${fmt(f.gross)} a month it costs to run them:</p>
        ${rows.map(r => `<div class="row"><span>${r.label}</span><span>${fmt(r.amount)}</span></div>`).join("")}
        <div class="row"><strong>Total</strong><strong>${fmt(total)}</strong></div>
        ${f.spare ? `<p class="stake" style="margin:8px 0 0">That's ${fmt(f.spare)} a month more than it costs to run. The surplus goes into new boats.</p>` : ""}
      </div></div>`;
  } else {
    cls = "bad";
    const l = LOOKALIKES[lossLookalike()];
    const intro = state.investorRoute
      ? `<p><strong>Not quite there.</strong> The investor isn't ready to commit, not on what's been shown so far. The pilot proved something real. It just didn't prove enough.</p>`
      : `<p><strong>The money ran out</strong> before the system could prove itself.</p>`;
    body = `<div class="cols"><div>${intro}<p>${l.story}</p></div><div>
      <p>This is what our research calls <strong>${l.name}</strong>: ${lc(l.definition)}</p>
      <div class="box"><h3>What might have helped</h3><p style="margin:0">${l.lesson}</p></div></div></div>`;
  }
  const title = tipped ? "Tipped" : state.investorRoute ? "Not Quite There" : "Out of Budget";
  const share = shareText();
  const li = "https://www.linkedin.com/feed/?shareActive=true&text=" + encodeURIComponent(share);
  openModal(`<div class="k">Month ${state.month} · ${fmt(Math.max(0, state.cash))} unspent</div><h2 id="popTitle">${title}</h2>
    ${body}
    <div class="actions">
      <a class="go" href="${li}" target="_blank" rel="noopener">Share on LinkedIn</a>
      <button class="ghost" id="copy">Copy the post text</button>
      ${STUDY_URL ? `<a class="ghost" href="${STUDY_URL}" target="_blank" rel="noopener">Read the research: On the Edge</a>` : ""}
      <button class="ghost" id="again">Play again</button>
    </div>
    <textarea class="sharetext" id="sharetext" hidden readonly></textarea>`, "end " + cls);
  $("sharetext").value = share;
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText(share); $("copy").textContent = "Copied"; }
    catch (e) { $("sharetext").hidden = false; $("sharetext").select(); $("copy").textContent = "Select and copy the text below"; }
  };
  $("again").onclick = () => { closeModal(); stopConfetti(); goDesign(); };
  if (tipped) startConfetti();
}

/* ---------------- The map ---------------- */
const W = 400, H = 225;
const C = { deep: "#156a6f", water: "#1a807d", shallow: "#2aa39b", foam: "#7fe6df", cyan: "#42d6d1", navy: "#334267", night: "#1d2540", sand: "#ead9a0", sand2: "#d6c07f", grass: "#3c9a52", grass2: "#2f7f44", grass3: "#56b45f", cliff: "#24504f", lime: "#F2F465", paper: "#efefef", red: "#e0453a", wood: "#7a5634", trunk: "#6b4a2b", roof: "#c9663c", dark: "#343047" };
const isl = [
  { n: "Ora", x: 150, y: 112, r: 36, s: 1.3, sub: "Main island · hospital" },
  { n: "Kalu", x: 298, y: 52, r: 19, s: 4.1 },
  { n: "Teba", x: 322, y: 150, r: 22, s: 2.2 },
  { n: "Pasir", x: 62, y: 44, r: 15, s: 5.7 },
  { n: "Lomo", x: 60, y: 172, r: 17, s: 3.3 },
  { n: "Sela", x: 236, y: 188, r: 13, s: 6.6 }
];
const shape = (i, x, y) => { const dx = x - i.x, dy = (y - i.y) * 1.25, a = Math.atan2(dy, dx); const rr = i.r * (1 + .16 * Math.sin(a * 3 + i.s) + .09 * Math.sin(a * 5 + i.s * 2) + .05 * Math.sin(a * 9 + i.s)); return Math.hypot(dx, dy) / rr; };
const near = (x, y) => { let best = 9; for (const i of isl) { const d = shape(i, x, y); if (d < best) best = d; } return best; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };
const shore = (i, tx, ty) => { const a = Math.atan2(ty - i.y, tx - i.x); let x = i.x, y = i.y; while (shape(i, x, y) < 1.06) { x += Math.cos(a) * .5; y += Math.sin(a) * .5; } return [Math.round(x), Math.round(y)]; };
const at = (r, t) => { const u = 1 - t; return [u * u * r.a[0] + 2 * u * t * r.c[0] + t * t * r.b[0], u * u * r.a[1] + 2 * u * t * r.c[1] + t * t * r.b[1]]; };

const ora = isl[0];
// One route per outer island, nearest first, each bent just enough to stay off land.
const routes = isl.slice(1).map(i => {
  const a = shore(ora, i.x, i.y), b = shore(i, ora.x, ora.y);
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  let best = null;
  for (const k of [0, .08, -.08, .15, -.15, .22, -.22, .3, -.3]) {
    const r = { to: i, a, b, c: [mx + nx * len * k, my + ny * len * k], len };
    let hits = 0; for (let t = .06; t < .95; t += .01) { const [x, y] = at(r, t); if (near(x, y) < 1.12) hits++; }
    if (!best || hits < best.hits) best = { ...r, hits }; if (!hits) break;
  }
  return best;
}).sort((p, q) => p.len - q.len);
const routeMid = k => { const [x, y] = at(routes[k], .5); return { x, y }; };
let reachOverride = null;
const reachedNow = () => reachOverride != null ? reachOverride : islandsReached();

// Static terrain, drawn once.
const base = document.createElement("canvas"); base.width = W; base.height = H; const b = base.getContext("2d");
const bpx = (c, x, y, w = 1, h = 1) => { b.fillStyle = c; b.fillRect(x, y, w, h); };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const d = near(x, y), du = near(x, y - 2), r = hash(x, y), r2 = hash(x >> 1, y >> 1), bay = BAYER[(y & 3) * 4 + (x & 3)] / 16; let c;
  if (d < 1) c = d > .84 ? (r2 < .25 ? C.sand2 : C.sand) : (r2 < .08 ? C.grass3 : r2 < .3 ? C.grass2 : C.grass);
  else if (du < 1) c = C.cliff;
  else if (d < 1.28) c = (d > 1.2 && bay < .5) ? C.water : C.shallow;
  else { const edge = Math.min(x, y * 1.6, W - x, (H - y) * 1.6), fade = Math.max(0, (22 - edge) / 22), wave = ((x + ((y * 7) % 13) * 3) % 17 < 3) && ((y % 6) === 0) && r < .7; c = fade > bay ? (fade - .45 > bay ? C.night : C.navy) : (wave ? C.deep : C.water); }
  bpx(c, x, y);
}
const palm = (x, y) => { bpx(C.trunk, x, y - 4, 1, 5); bpx(C.grass2, x - 2, y - 6, 5, 1); bpx(C.grass3, x - 1, y - 7, 3, 1); bpx(C.grass, x - 3, y - 5, 1, 1); bpx(C.grass, x + 3, y - 5, 1, 1); };
const hut = (x, y) => { bpx(C.paper, x, y, 5, 3); bpx(C.roof, x - 1, y - 2, 7, 2); bpx(C.dark, x + 2, y + 1, 1, 2); };
bpx(C.paper, 140, 98, 16, 10); bpx("#c9ccd4", 139, 95, 18, 3); bpx(C.red, 146, 100, 4, 1); bpx(C.red, 147, 99, 2, 3); bpx(C.dark, 147, 105, 2, 3); bpx(C.cyan, 142, 101, 2, 2); bpx(C.cyan, 152, 101, 2, 2);
[[128, 112], [162, 114], [134, 124], [170, 104]].forEach(p => hut(...p));
[[120, 96], [176, 96], [160, 130], [125, 131], [184, 112], [140, 85], [290, 44], [306, 58], [316, 142], [330, 156], [56, 38], [54, 168], [66, 178], [240, 186], [230, 191]].forEach(p => palm(...p));
[[298, 50], [324, 148], [60, 46], [59, 170], [234, 184]].forEach(p => hut(...p));
routes.forEach(r => [r.a, r.b].forEach(([x, y]) => { bpx(C.wood, x - 2, y - 1, 5, 2); bpx("#5d4127", x - 2, y + 1, 5, 1); }));

// Labels
const map = $("map");
map.insertAdjacentHTML("beforeend", isl.map((i, k) => `<div class="label" id="lab${k}" style="left:${i.x / W * 100}%;top:${(i.y + i.r * .9 + 4) / H * 100}%">${i.n}<small>${i.sub || ""}</small></div>`).join("") + `<div class="pin" id="pin" hidden></div>`);
function updateLabels() {
  const shown = mode === "play" || mode === "end";
  isl.forEach((i, k) => {
    if (!k) return;
    const el = $("lab" + k), lit = shown && routes.findIndex(r => r.to === i) < reachedNow();
    el.classList.toggle("off", shown && !lit);
    el.querySelector("small").textContent = shown && !lit ? "Not yet reached" : "";
  });
}

// Where a delayed consequence happened, for the map pin.
let pin = null;
function pinFor(title) {
  if (/Lost Contact/.test(title)) return { label: "Buoy offline", ...routeMid(1) };
  if (/Grounded/.test(title)) return { label: "Boat grounded", x: routes[0].a[0], y: routes[0].a[1] - 4 };
  return { label: title, x: 150, y: 94 };
}

// Boats on the water: as many as the fleet, minus those idle at the dock.
let boats = [], idle = 0, freight = [];
const coverBoats = [0, 1, 2, 3, 4].map(k => ({ r: routes[k], t: .15 + k * .17, dir: k % 2 ? 1 : -1, wait: 0, sp: .0018 + k * .0003 }));
function syncFleet(reset) {
  const fleet = Math.max(1, Math.floor(state.fleet || FLEET_START));
  idle = mode === "end" && state.outcome !== "tip" ? fleet : Math.round(fleet * (1 - (state.trackers.reliability || 0) / 100) * .6);
  const active = Math.max(0, fleet - idle), lit = Math.max(1, reachedNow());
  const emergencies = Math.max(1, Math.round(active * (1 - (state.trackers.attractive || 0) / 100) * 1.2));
  if (reset) boats = [];
  while (boats.length > active) boats.pop();
  while (boats.length < active) boats.push({ t: Math.random() * .8 + .1, dir: Math.random() < .5 ? 1 : -1, wait: 0, sp: .0022 + Math.random() * .0012 });
  boats.forEach((o, k) => { o.r = routes[k % lit]; o.em = k < emergencies; });
  freight = mode === "end" && state.outcome === "tip" ? [0, 1, 2].map(k => ({ r: routes[k], t: .2 + k * .3, dir: 1, wait: 0, sp: .0028, tour: state.flags.charters })) : [];
  updateLabels();
}

const cv = $("cv"), g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
const Q = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const mini = (x, y, em, col = C.paper) => { Q("#0005", x - 3, y + 2, 8, 1); Q(col, x - 3, y - 1, 8, 3); Q(C.water, x - 3, y + 1, 8, 1); Q(C.cyan, x, y - 3, 3, 2); if (em) { Q(C.red, x - 2, y - 1); Q(C.red, x - 1, y); } };
const birds = [{ x: -10, y: 30, v: .22 }, { x: -140, y: 70, v: .18 }];
let ft = 0;

function moveBoat(o, live) {
  if (!live) return;
  if (o.wait > 0) o.wait--;
  else { o.t += o.sp * o.dir; if (o.t >= 1 || o.t <= 0) { o.dir *= -1; o.t = Math.min(1, Math.max(0, o.t)); o.wait = 50; } }
}
function drawBoatOnRoute(o, col) {
  const [x, y] = at(o.r, o.t);
  if (!o.wait) for (let w = 1; w < 5; w++) { const [wx, wy] = at(o.r, o.t - o.dir * w * .012); Q(w < 3 ? C.foam : C.shallow, wx, wy + 1); }
  mini(x, y, o.em, col);
}

function drawMap() {
  const live = !reduceMotion && !(mode === "play" && modalOpen);
  const playing = mode === "play" || mode === "end";
  g.drawImage(base, 0, 0);
  for (let k = 0; k < 40; k++) { const x = (hash(k, 7) * W + ft * .15 * (k % 3 + 1)) % W, y = hash(k, 3) * H; if (near(x | 0, y | 0) > 1.3 && (ft + k * 9) % 90 < 45) Q(C.foam, x, y, 2, 1); }
  if (mode === "cover") {
    coverBoats.forEach(o => { moveBoat(o, live); drawBoatOnRoute(o); });
  }
  if (playing) {
    const n = reachedNow();
    routes.forEach((r, k) => { for (let t = .03; t <= .97; t += .02) { const [x, y] = at(r, t); if (k < n) { if (((t * 50 + ft * .05) | 0) % 2) Q(C.cyan, x, y); } else if (((t * 50) | 0) % 3 === 0) Q("#2b3d63", x, y); } });
    boats.forEach(o => { moveBoat(o, live); drawBoatOnRoute(o); });
    freight.forEach(o => { moveBoat(o, live); drawBoatOnRoute(o, o.tour ? "#ff9f6b" : C.lime); if (!o.tour) { const [x, y] = at(o.r, o.t - o.dir * .03); Q(C.wood, x - 2, y, 4, 2); } });
    // idle boats at Ora's jetties, with a warning flag
    for (let k = 0; k < idle; k++) { const r = routes[k % routes.length]; const [x, y] = r.a; mini(x + 4, y - 2 - Math.floor(k / routes.length) * 4, 0); Q(C.lime, x + 8, y - 8, 1, 2); Q(C.lime, x + 8, y - 5); }
  }
  for (const bd of birds) { if (live) bd.x += bd.v; if (bd.x > W + 10) bd.x = -30; const f = (ft >> 4) % 2; [[0, f], [1, 1 - f], [2, f], [6, 5 + f], [7, 6 - f], [8, 5 + f]].forEach(([dx, dy]) => Q(C.paper, bd.x + dx, bd.y + dy)); }
  const pe = $("pin");
  if (pin) { pe.hidden = false; pe.textContent = pin.label; pe.style.left = pin.x / W * 100 + "%"; pe.style.top = (pin.y - 4) / H * 100 + "%"; Q(C.lime, pin.x - 1, pin.y - 1, 3, 3); }
  else pe.hidden = true;
  if (live) ft++;
}

function fit() {
  const v = $("mapview"), sw = v.clientWidth, sh = v.clientHeight;
  if (!sw || !sh) return;
  let w = sw, h = w * H / W; if (h > sh) { h = sh; w = h * W / H; }
  map.style.width = w + "px"; map.style.height = h + "px";
}
new ResizeObserver(fit).observe($("mapview"));

/* ---------------- The builder boat ---------------- */
const bc = $("boat"), bgx = bc.getContext("2d"); bgx.imageSmoothingEnabled = false;
const BW = 160, BH = 100;
const P = (c, x, y, w = 1, h = 1) => { bgx.fillStyle = c; bgx.fillRect(Math.round(x), Math.round(y), w, h); };
let bt = 0;
function drawBoat() {
  const bob = reduceMotion ? 0 : Math.round(Math.sin(bt / 24) * 1.2), wl = 64 + bob;
  const a = pick.autonomy, m = pick.maintenance, p = pick.power, c = pick.comms;
  bgx.clearRect(0, 0, BW, BH);
  P("#334267", 0, 0, BW, 64); P("#2b3a63", 0, 0, BW, 22);
  P("#2f7f44", 4, 60, 18, 4); P("#3c9a52", 7, 58, 11, 2); P("#ead9a0", 3, 63, 20, 1); P("#6b4a2b", 13, 51, 1, 7); P("#2f7f44", 10, 50, 7, 2); P("#56b45f", 12, 49, 3, 1);
  const deck = wl - 12, rows = 16, L = 40;
  for (let r = 0; r < rows; r++) {
    const y = deck + r, left = L + Math.round(r * .35), right = L + 96 - Math.round(Math.pow(r / rows, 1.6) * 34);
    let col;
    if (m === "specialist") col = r < 2 ? "#efefef" : r < 4 ? "#42d6d1" : "#25365f";
    else if (m === "islander") col = r < 2 ? "#7a5634" : (r % 3 === 1 ? "#cbb999" : "#f4ead3");
    else col = r < 2 ? "#ffffff" : r > 11 ? "#d7dbe3" : "#efefef";
    P(col, left, y, right - left, 1);
  }
  if (m === "specialist") P("#efefef", L + 88, deck - 1, 10, 1);
  const cx = L + 30, cw = 42, ch = 13, cy = deck - ch;
  P("#efefef", cx, cy, cw, ch); P("#d7dbe3", cx, cy, cw, 2); P("#cfd3dc", cx + cw - 3, cy + 2, 3, ch - 2);
  if (a === "remote") { for (let i = 0; i < 4; i++) P("#42d6d1", cx + 5 + i * 9, cy + 5, 6, 4); }
  else if (a === "full") P("#343047", cx + 5, cy + 6, cw - 10, 3);
  else { P("#9aa3b5", cx + 6, cy + 5, 8, 4); P("#9aa3b5", cx + 20, cy + 5, 8, 4); }
  if (a === "full") { P("#343047", cx + 26, cy - 5, 9, 5); P("#42d6d1", cx + 27, cy - 7, 7, 2); P("#42d6d1", cx + 29, cy - 8, 3, 1); if ((bt >> 4) % 2) { P("#42d6d1", cx + 24, cy - 3); P("#42d6d1", cx + 36, cy - 3); } }
  if (a === "remote") { P("#343047", cx + 8, cy - 14, 1, 14); P("#efefef", cx + 5, cy - 17, 8, 3); P("#42d6d1", cx + 11, cy - 16, 2, 1); if ((bt >> 5) % 2) P("#e0453a", cx + 8, cy - 19); }
  if (p === "solar") { P("#25365f", cx - 2, cy - 3, cw + 4, 2); for (let i = 0; i < 6; i++) P("#42d6d1", cx + i * 7, cy - 3, 4, 1); }
  if (p === "diesel") { P("#343047", cx - 7, cy - 6, 4, 9); P("#e0453a", cx - 7, cy - 6, 4, 1); const sm = (bt >> 3) % 14; P("#aab3c8", cx - 7 - sm * .4, cy - 9 - sm, 3, 2); P("#cfd3dc", cx - 9 - sm * .3, cy - 14 - sm * 1.2, 2, 2); }
  if (c === "satellite") { P("#343047", cx + cw - 6, cy - 6, 1, 6); P("#efefef", cx + cw - 9, cy - 10, 7, 2); P("#efefef", cx + cw - 8, cy - 8, 5, 1); P("#42d6d1", cx + cw - 6, cy - 11); }
  if (c === "buoys") { P("#343047", cx + cw - 5, cy - 22, 1, 22); if ((bt >> 4) % 2) P("#F2F465", cx + cw - 5, cy - 23); P("#F2F465", 148, wl - 4 + bob, 5, 6); P("#e0453a", 148, wl - 4 + bob, 5, 1); P("#343047", 150, wl - 10 + bob, 1, 6); }
  bgx.globalAlpha = .88; P("#1a807d", 0, wl, BW, BH - wl); bgx.globalAlpha = 1;
  P("#7fe6df", L - 6, wl, 106, 1);
  for (let i = 0; i < 12; i++) { const x = (i * 29 + bt * .3) % BW; P("#2aa39b", x, wl + 5 + (i * 7) % 28, 6, 1); }
  for (let i = 0; i < 4; i++) P("#7fe6df", L - 8 - i * 6 - (bt % 12), wl + 1 + (i % 2), 4, 1);
  if (!reduceMotion) bt++;
}

/* ---------------- Confetti, for a tip ---------------- */
const cf = $("confetti"), cg = cf.getContext("2d");
const CF_COLS = ["#42d6d1", "#F2F465", "#efefef", "#7be08f", "#ff7a6b", "#1a807d"];
let bits = [], cfUntil = 0, cfOn = false;
function startConfetti() {
  if (reduceMotion) return;
  cf.width = cf.clientWidth; cf.height = cf.clientHeight;
  bits = []; cfUntil = performance.now() + 4500; cfOn = true;
}
function stopConfetti() { cfOn = false; bits = []; cg.clearRect(0, 0, cf.width, cf.height); }
function drawConfetti(now) {
  if (!cfOn) return;
  const W2 = cf.width, H2 = cf.height;
  if (now < cfUntil) for (let i = 0; i < 6; i++) bits.push({ x: Math.random() * W2, y: -12, vy: 1.6 + Math.random() * 2.4, ph: Math.random() * 6.3, s: 6 + 2 * Math.floor(Math.random() * 3), c: CF_COLS[(Math.random() * CF_COLS.length) | 0] });
  cg.clearRect(0, 0, W2, H2);
  bits.forEach(b => {
    b.y += b.vy; b.ph += .06;
    const x = Math.round((b.x + Math.sin(b.ph) * 14) / 2) * 2, y = Math.round(b.y / 2) * 2;
    cg.fillStyle = b.c; cg.fillRect(x, y, b.s, Math.cos(b.ph * 2) > 0 ? b.s : b.s / 2);
  });
  bits = bits.filter(b => b.y < H2 + 12);
  if (now > cfUntil && !bits.length) stopConfetti();
}

/* ---------------- Main loop ---------------- */
function loop(now) {
  const dt = lastT ? Math.min(100, now - lastT) : 0; lastT = now;
  if ($("mapview").classList.contains("on")) drawMap();
  if ($("design").classList.contains("on")) drawBoat();
  drawConfetti(now);
  tick(dt);
  requestAnimationFrame(loop);
}

$("enter").onclick = goIntro;
show("cover");
// Expose a few hooks for automated testing.
window.__nf = { get mode() { return mode; }, get stage() { return stage; }, get modalOpen() { return modalOpen; }, fastForward() { acc = MONTH_MS; } };
requestAnimationFrame(loop);
}
