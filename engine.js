/* ============================================================
   NUSA FRONTERA — game engine
   Rules, numbers and copy. No screen code lives here, so the same file
   runs in the browser and in the balance simulation.
   ============================================================ */

// Links: leave STUDY_URL empty until "On the Edge" is published; the end
// screen hides the study link while it's blank.
const GAME_URL = "https://samonthebrink.github.io/nusa-frontera/";
const STUDY_URL = "";

const DESIGN = {
  autonomy: {
    label: "Autonomy",
    options: {
      full: { name: "Full Autonomy", setup: 18000, monthly: 900, attractiveStart: 25, affordableAdj: 5, growth: 1.0,
        desc: "No crew, no pilot. The robo-boat reads the water and makes the call itself using full self-driving technologies onboard. More expensive to build, but cheaper to run, and the fleet can grow as fast as you can build robo-boats. But there's nobody a nervous passenger can look to, and winning people over will take longer.",
        meta: "Less attractive at first · More affordable to run · Fleet grows quickly" },
      remote: { name: "Remote-Piloted", setup: 7000, monthly: 2000, attractiveStart: 35, affordableAdj: -5, growth: 0.5,
        desc: "A team of trained pilots on shore monitor and steer each robo-boat in real time. Someone's driving, even if they're not on board, and that reassures people faster. But you can only grow as fast as you can train pilots, and every added boat means another salary.",
        meta: "More attractive at first · Less affordable to run · Fleet grows slowly until you have more pilots" }
    }
  },
  maintenance: {
    label: "Maintenance",
    options: {
      specialist: { name: "Specialist Hulls", setup: 16000, monthly: 1400, reliabilityStart: 70, affordableAdj: -5, efficiency: 1.2,
        desc: "Robo-boats built using cutting-edge but rarer and more costly materials and techniques, leading to less downtime and higher speeds. Nusa Frontera's existing network of boat repairers will need to retrain.",
        meta: "Breaks down less · More journeys per boat · Less affordable" },
      islander: { name: "Built From What's Here", setup: 8000, monthly: 600, reliabilityStart: 55, attractiveAdj: 5, efficiency: 0.85,
        desc: "Build boats from parts the islands can already get and already know how to fix - no new tools, no new supply chain, no new skills. Cheap, fast to scale, and entirely local. But these are humbler machines, that can do fewer journeys per day, and they'll let you down more often.",
        meta: "Breaks down more · Fewer journeys per boat · Local jobs make it more attractive" }
    }
  },
  power: {
    label: "Power",
    options: {
      solar: { name: "Solar", setup: 16000, monthly: 400, affordableStart: 60, accessibleAdj: -5, fleetCap: 6,
        desc: "Nusa Frontera has sun most of the year, and solar-electric robo-boats are cheap to run once they're built. No fuel bills, no price shocks, nothing to import. But the islands' solar generation is limited, and that puts a ceiling on how fast your fleet can grow.",
        meta: "More affordable · Less accessible: fleet capped at 6 boats" },
      diesel: { name: "Diesel", setup: 6000, monthly: 1300, affordableStart: 35, accessibleAdj: 5, fleetCap: 10,
        desc: "Reliable, familiar, and available in whatever quantity you can afford. Diesel boats can scale as far as your budget allows. But diesel prices move without warning, and a bad month on the global market becomes a bad month for your budget too.",
        meta: "Less affordable · More accessible: fleet can grow to 10 boats" }
    }
  },
  comms: {
    label: "Navigation & Comms",
    options: {
      buoys: { name: "Local Buoys", setup: 7000, monthly: 600, accessibleStart: 45,
        desc: "A bespoke network of sensor buoys, built and maintained by the islands themselves. Cheap to build and maintain, but slow to put in place. Local people can build and maintain them, but buoys break and need looking after.",
        meta: "Less accessible" },
      satellite: { name: "Satellite Link", setup: 12000, monthly: 1300, accessibleStart: 75, affordableAdj: -5,
        desc: "A satellite-linked system that knows exactly where every boat is, all the time, with near-zero downtime. Expensive to install and relies on a costly monthly subscription, but it can be set up and scaled quickly.",
        meta: "More accessible · Less affordable" }
    }
  }
};

const START_BUDGET = 200000;
const GAME_MONTHS = 24;
const EVIDENCE_START = 10;
const FLEET_START = 2;
const JOURNEYS_PER_BOAT = 18;      // per month, at full availability and demand
const JOURNEYS_PER_EVIDENCE = 60;
const ACCESS_PER_BOAT = 2.5;       // Accessible gained for each boat added to the fleet
// Reliability is hidden. Each month it pulls Attractive and Accessible up or down,
// depending on whether it sits above or below this pivot.
const RELIABILITY_PIVOT = 65, RELIABILITY_PULL = 1.0;

// Investor thresholds — identical whichever route the player takes at the end.
const INVESTOR_THRESHOLDS = { attractive: 60, accessible: 65, affordable: 72, evidence: 55 };
const UNIVERSITY_STUDY_COST = 6000;
// What each kind of proof does for the investor's confidence, at the final check.
const PROOF_BOOST = { study: { affordable: 8, accessible: 3 }, community: { attractive: 8, accessible: 3 } };

const TRACKER_LABELS = { attractive: "Attractive", accessible: "Accessible", affordable: "Affordable", evidence: "Evidence", reliability: "Reliability" };
const CONDITION_KEYS = ["attractive", "accessible", "affordable"];   // the three tipping conditions
const TRACKER_KEYS = CONDITION_KEYS.concat("evidence");              // shown in the bar; reliability stays hidden

/* ---------------- POP-UP OPTIONS ----------------
   cost: upfront cash. months: how long the effect takes to land (0 = now).
   effects: tracker changes, spread evenly over `months`. evidence is part of
   effects: learning choices build it, quick fixes and publicity don't. */
const OPTIONS = {
  attractive_full: {
    convene: { title: "Convene Local Stakeholders", cost: 16000, months: 2,
      effects: { attractive: 40, evidence: 7 },
      desc: "Bring together island elders, the ferry operators, the boat repairers, a few respected fishing families, the people whose opinion shapes the narrative. Sit with them. Answer the hard questions. Let them see the boats up close.",
      note: "and it slows how fast the appeal fades afterwards",
      label: "You convened local stakeholders" },
    story: { title: "Tell the Story", cost: 6000, months: 1,
      effects: { attractive: 22 },
      desc: "Run a local radio spot and put up posters at the ferry terminals - a fisherman who used a robo-boat to get his daughter to hospital in time, told simply and honestly. Cheaper, faster, and it travels across Nusa Frontera.",
      note: "but shallower, and it might not be the last time you need to tell it",
      label: "You told the story" }
  },
  attractive_remote: {
    trainPilots: { title: "Train Islanders as Pilots", cost: 12000, months: 3,
      effects: { attractive: 25, evidence: 7 },
      desc: "Run a pilot training programme for islanders: ferry crews, fishers, young people who already know these waters. Slow to get going, but every new pilot is someone the passengers already know.",
      note: "and new pilots tend to stay",
      label: "You trained islanders as pilots" },
    hirePilots: { title: "Hire Pilots From the Mainland", cost: 6000, months: 0, monthly: 600,
      effects: { attractive: 24, evidence: 1 },
      desc: "Bring in qualified remote pilots on contract. They're ready now and the boats start moving again straight away, but they're expensive, they don't know these waters, and they won't stay forever.",
      note: "but contracts end, and renewals cost more",
      label: "You hired pilots from the mainland" }
  },
  reliability_specialist: {
    flyin: { title: "Fly In a Specialist", cost: 7000, months: 1,
      effects: { reliability: 12 },
      desc: "Get an engineer on the next flight to the mainland. Fast, direct, and the boats are back in the water within days, but it fixes nothing about why this keeps happening.",
      note: "but the same problem may come back",
      label: "You flew in a specialist" },
    stockpile: { title: "Stockpile Specialist Parts", cost: 12000, months: 3,
      effects: { reliability: 20, evidence: 5 },
      desc: "Fund a proper local depot of the specific parts these hulls need, built up over time so a future failure doesn't mean waiting for a delivery of rare parts.",
      note: "a permanent fix, and it pays off again later",
      label: "You stockpiled specialist parts" }
  },
  reliability_repeat: {
    flyin: { title: "Fly In a Specialist (again)", cost: 7000, months: 1,
      effects: { reliability: 6 },
      desc: "The same fix as last time, a fast flight, a fast repair, but the underlying problem remains.",
      label: "You flew in a specialist, again" },
    stockpile: { title: "Stockpile Specialist Parts (catch-up)", cost: 12000, months: 3,
      effects: { reliability: 20, evidence: 3 },
      desc: "Do properly now what could have been done the first time - a local depot of the parts that keep failing, so this stops being a recurring emergency.",
      label: "You stockpiled parts, finally" }
  },
  reliability_islander: {
    train: { title: "Train More Repairers", cost: 5000, months: 3,
      effects: { reliability: 20, evidence: 7 },
      desc: "Run a proper training programme, bringing more of the island's boatbuilders and mechanics into the fold. Doesn't fix anything today, but means the next hundred small breakdowns don't all land on the same few shoulders, and a growing, skilled community of repairers could find other opportunities.",
      note: "and local faces make the service more attractive over time",
      label: "You trained more repairers" },
    buffer: { title: "Build Up a Parts Buffer", cost: 6500, months: 2,
      effects: { reliability: 12, evidence: 1 },
      desc: "Stock a decent supply of the basic parts these boats reliably need - belts, seals, fittings - so a fix is never waiting on a delivery.",
      note: "but a stock is finite",
      label: "You built up a parts buffer" }
  },
  review: {
    internal: { title: "Run an Internal Review", cost: 3000, months: 1,
      effects: { evidence: 5 },
      desc: "Your own team pulls together a year of journey logs, breakdown records and feedback from the islands, and writes down what's working and what isn't. Cheap and quick, and you'll learn from it. But it's your own account of your own project.",
      note: "and what you learn feeds back into how the fleet runs",
      label: "You ran an internal review" },
    independent: { title: "Commission an Independent Impact Assessment", cost: 8000, months: 2,
      effects: { evidence: 15 },
      desc: "Bring in an outside team to look at the first year with fresh eyes: talking to islanders, checking the numbers, writing it up. It costs more and takes longer, but it's an account other people will believe.",
      note: "the kind of proof outsiders take seriously",
      label: "You commissioned an independent assessment" }
  },
  customers: {
    pharmacy: { title: "Carry Pharmacy Supplies", cost: 2000, months: 0, income: 500, stream: "pharmacy",
      effects: { affordable: 5, accessible: -4, evidence: 3 },
      desc: "The island pharmacies want medicines, test kits and cold-chain vaccines moved on your regular runs. Fit cool boxes, set aside some space on every boat, and send them a monthly bill.",
      note: "but fuller boats mean less room for passengers",
      label: "You started carrying pharmacy supplies" },
    fees: { title: "Charge for Everyday Trips", cost: 1000, months: 0, income: 1000, stream: "fares",
      effects: { affordable: 6, attractive: -6 },
      desc: "Emergency runs stay free, but everyone else pays a small fee per trip. It brings in more, and it's simple to run. Some islanders will decide the old ferry is good enough after all.",
      note: "and some people will go back to the ferry",
      label: "You started charging for everyday trips" }
  },
  growth: {
    freight: { title: "Trial Fish Freight", cost: 3000, months: 0, income: 1200, stream: "freight",
      effects: { affordable: 6, evidence: 5, reliability: -10, accessible: -3 },
      desc: "A fishing supply business on Ora wants to move catch from the outer islands to market. Your boats would tow small cargo pontoons behind them on their normal runs. Nothing comes off the routes, but towing a load slows the boats down and wears them out faster.",
      note: "but towing means slower runs and more wear on the boats",
      label: "You started a fish freight trial" },
    charters: { title: "Run Tourist Charters", cost: 2000, months: 0, income: 1300, stream: "charters",
      effects: { affordable: 8, accessible: -6, attractive: -5 },
      desc: "A resort on Kalu wants to hire boats on quiet days for snorkelling trips and island-hopping. They pay well. But a boat on a charter isn't on a route, and islanders will notice who the fleet is serving.",
      note: "but boats on charters aren't on the routes, and locals notice",
      label: "You started running tourist charters" }
  },
  affordable_diesel: {
    lockin: { title: "Lock In a Fuel Contract", cost: 10000, months: 1,
      effects: { affordable: 28, evidence: 2 },
      desc: "Negotiate a fixed-price supply agreement with a mainland distributor - a guaranteed rate for the next year, whatever the global market does. Protects you now, but you're committing to a rate regardless of what happens to prices later.",
      label: "You locked in a fuel contract" },
    absorb: { title: "Absorb the Cost", cost: 0, months: 0,
      effects: { affordable: -10, attractive: -5, reliability: -5, accessible: -5 },
      desc: "Buy only what's strictly needed to get through the crisis, and hope prices settle. The fleet ends up running at half capacity for a month while fuel is rationed, and everything suffers a little for it.",
      label: "You absorbed the cost" }
  },
  affordable_solar: {
    expand: { title: "Expand Solar Capacity", cost: 8000, months: 3, income: 400, stream: "sellback",
      effects: { affordable: 15, evidence: 2 },
      desc: "Invest in dedicated panels and charging infrastructure, raising the ceiling so the fleet can actually grow to meet demand, and generating some surplus that can be sold back to the grid.",
      note: "a bigger fleet, and you earn from selling surplus power",
      label: "You expanded solar capacity" },
    ration: { title: "Ration the Fleet", cost: 0, months: 0,
      effects: { affordable: 5, attractive: -5, accessible: -8 },
      desc: "Stagger which boats run when, prioritising emergency call-outs over everything else, and accept that non-emergency demand goes unmet for now.",
      note: "fewer routes run, and unmet demand makes the service less attractive",
      label: "You rationed the fleet" }
  },
  accessible_buoys: {
    repair: { title: "Repair Like-for-Like", cost: 2500, months: 1,
      effects: { accessible: 10 },
      desc: "Replace the two buoys with the same design. Gets the network back to full coverage fast, but the same cheap hardware will wear out the same way again before long.",
      label: "You repaired like-for-like" },
    upgrade: { title: "Upgrade to Sturdier Buoys", cost: 5500, months: 2,
      effects: { accessible: 15, evidence: 5 },
      desc: "Replace them with better-built, longer-lasting hardware. Costs more and takes longer to install, but the network's far less likely to fail the same way again.",
      label: "You upgraded to sturdier buoys" }
  },
  accessible_satellite: {
    pay: { title: "Pay the Increase", cost: 0, months: 0, monthly: 800,
      effects: {},
      desc: "Sign the new contract. Coverage stays exactly as reliable as it's always been, but the price could go up again.",
      label: "You paid the increase" },
    switchProv: { title: "Switch Providers", cost: 4000, months: 1, monthly: -600,
      effects: { accessible: 5, evidence: 4 },
      desc: "Move to a cheaper regional satellite provider. Saves money long-term, but there's a gap in coverage while the switch happens, and the new provider's network hasn't been tested here before.",
      label: "You switched providers" }
  }
};

/* ---------------- WORDS, NOT NUMBERS ---------------- */
function sizeWord(v) {
  const a = Math.abs(v);
  if (v > 0) return a >= 30 ? "Big boost to" : a >= 15 ? "Solid boost to" : a >= 6 ? "Small boost to" : "Slight boost to";
  return a >= 15 ? "Big hit to" : a >= 6 ? "Knock to" : "Slight knock to";
}
function speedWord(m) {
  return m === 0 ? "Immediate" : m === 1 ? "Fast" : m === 2 ? "Takes a couple of months" : "Slow to land";
}
function optionMeta(o) {
  const parts = [o.cost ? fmt(o.cost) : "No upfront cost", speedWord(o.months)];
  const fx = Object.keys(o.effects).filter(k => o.effects[k] !== 0)
    .sort((a, b) => Math.abs(o.effects[b]) - Math.abs(o.effects[a]))
    .map(k => k === "reliability" ? `${sizeWord(o.effects[k])} reliability (fewer boats stuck at the dock)` : `${sizeWord(o.effects[k])} ${TRACKER_LABELS[k]}`);
  if (o.income) fx.push(`Earns ${fmt(o.income)} a month`);
  if (o.monthly) fx.push(o.monthly > 0 ? `Monthly cost up ${fmt(o.monthly)}` : `Monthly cost down ${fmt(-o.monthly)}`);
  let meta = parts.concat(fx).join(" · ");
  if (o.note) meta += ` — ${o.note}`;
  return meta;
}

/* ---------------- STATE ---------------- */
function freshState() {
  return {
    screen: "cover", choices: {}, cash: START_BUDGET, monthly: 0,
    trackers: { attractive: 0, accessible: 0, affordable: 0, evidence: EVIDENCE_START, reliability: 0 },
    drift: null, month: 0, flags: {}, outcome: null, investorRoute: null,
    walk: null, pending: [], fleet: FLEET_START, fleetCap: 6, growth: 1, efficiency: 1,
    journeys: 0, income: {}
  };
}
let state = freshState();

// Money is in coins: fmt() gives HTML with a pixel coin, fmtText() gives plain words.
const COIN = '<i class="coin" aria-hidden="true"></i>';
function fmt(n) { return `<span class="money">${COIN}${Math.round(n).toLocaleString("en-GB")}<span class="sr">&nbsp;coins</span></span>`; }
function fmtText(n) { return Math.round(n).toLocaleString("en-GB") + " coins"; }
function revenue() { return Object.values(state.income).reduce((a, b) => a + b, 0); }
function netMonthly() { return revenue() - state.monthly; }
function clampT(v) { return Math.max(0, Math.min(100, v)); }
function bump(key, v) { state.trackers[key] = clampT(state.trackers[key] + v); }

/* ---------------- MONTHLY SIMULATION ---------------- */

// Small drift, self-limiting near the floor and ceiling.
function applyDrift() {
  const d = state.drift, t = state.trackers;
  Object.keys(d).forEach(key => {
    const rate = d[key];
    if (rate < 0 && t[key] > 10) t[key] = Math.max(10, t[key] + rate);
    if (rate > 0 && t[key] < 92) t[key] = Math.min(92, t[key] + rate);
  });
}

// Slow choices land a slice at a time rather than all at once.
function applyPending() {
  state.pending.forEach(p => { bump(p.key, p.perMonth); p.left -= 1; });
  state.pending = state.pending.filter(p => p.left > 0);
}

// The fleet grows towards its cap; journeys depend on fleet size, how often
// the boats are working (reliability, reach) and whether people choose them
// (attractive). Every journey adds to the track record, so more journeys = more Evidence.
function runFleet() {
  const t = state.trackers;
  const fleetBefore = state.fleet;
  state.fleet = Math.min(state.fleetCap, state.fleet + state.growth);
  // More boats means more routes run often enough to work as a network.
  bump("accessible", (state.fleet - fleetBefore) * ACCESS_PER_BOAT);
  // Hidden reliability: boats that keep breaking put people off and leave islands waiting.
  // Breakdowns put people off faster than good service wins them over.
  const pull = Math.min(0.4, RELIABILITY_PULL * (t.reliability - RELIABILITY_PIVOT) / 40);
  bump("attractive", pull); bump("accessible", pull);
  const availability = (t.reliability / 100) * (0.5 + 0.5 * t.accessible / 100);
  const demand = 0.3 + 0.7 * t.attractive / 100;
  const journeys = state.fleet * JOURNEYS_PER_BOAT * state.efficiency * availability * demand;
  state.journeys += journeys;
  bump("evidence", journeys / JOURNEYS_PER_EVIDENCE);
}

function applyOption(o) {
  state.cash -= o.cost;
  const monthlyBefore = state.monthly;
  if (o.monthly) state.monthly = Math.max(0, state.monthly + o.monthly);
  state.lastMonthlyChange = state.monthly - monthlyBefore;
  if (o.income) state.income[o.stream] = (state.income[o.stream] || 0) + o.income;
  Object.keys(o.effects).forEach(key => {
    const v = o.effects[key];
    if (!o.months) bump(key, v);
    else state.pending.push({ key, perMonth: v / o.months, left: o.months });
  });
}

// Delayed consequences of earlier choices. Each fires once.
function checkMidWalkEvents() {
  const f = state.flags, m = state.month;

  if (f.toldStory && !f.storyRepeated && m >= f.toldStoryMonth + 5) {
    state.cash -= 7000; bump("attractive", 15); f.storyRepeated = true;
    return { title: "Telling It Again", cost: 7000,
      text: "The first telling had worn off and fewer people were choosing the boats. The story needed refreshing, so you paid to tell it again." };
  }
  if (f.hiredPilots && !f.pilotRenewal && m >= f.hiredPilotsMonth + 4) {
    state.monthly += 1200; bump("attractive", -2); f.pilotRenewal = true;
    return { title: "Contracts Up for Renewal", cost: 0,
      text: "The mainland pilots' contracts are up. Some are heading home, and the ones willing to stay want more money. The boats keep moving, but the wage bill goes up and passengers notice the new voices on the radio." };
  }
  if (f.trainedPilots && !f.localPilots && m >= f.trainedPilotsMonth + 4) {
    state.monthly = Math.max(0, state.monthly - 500); bump("attractive", 6); bump("evidence", 5); state.growth = 1.0; f.localPilots = true;
    return { title: "Pilots From Here", cost: 0,
      text: "The first islanders have finished their pilot training. Passengers recognise the voice on the radio now, the new pilots know every reef on the route, and they log what they learn as they go. Local wages are lower than contract rates, too." };
  }
  // Never stockpiled: the specialist parts keep failing, and every failure means another flight.
  if (f.flewInTwice && !f.stockpiledParts && !f.thirdFailure && m >= f.flewInTwiceMonth + 3) {
    state.cash -= 14000; bump("reliability", -12); bump("attractive", -6); state.drift.reliability = -1.5; f.thirdFailure = true;
    return { title: "Grounded, Again", cost: 14000,
      text: "A third specialist part has failed, and the engineer you flew in twice is booked up for weeks. The fee goes up, the boat sits idle, and islanders are starting to say the robo-boats are only as good as the next flight in." };
  }
  if (f.builtBuffer && !f.bufferRestocked && m >= f.builtBufferMonth + 4) {
    state.cash -= 4000; bump("reliability", 8); f.bufferRestocked = true;
    return { title: "Restocking the Buffer", cost: 4000,
      text: "The parts buffer ran dry. A smaller top-up kept things moving." };
  }
  if (f.stockpiledParts && !f.stockpilePayoff && m >= f.stockpiledPartsMonth + 5) {
    bump("attractive", 6); bump("reliability", 6); bump("evidence", 5); f.stockpilePayoff = true;
    return { title: "Well Handled", cost: 0,
      text: "A boat broke down for the first time in months. The stockpiled parts meant it was back in the water the same day, and people noticed." };
  }
  if (f.trainedRepairers && !f.pharmacyUnlocked && m >= f.trainedRepairersMonth + 4) {
    state.income.repairs = 400;
    bump("evidence", 6); f.pharmacyUnlocked = true;
    return { title: "A New Idea", cost: 0,
      text: "Your growing team of repairers has started fixing fishermen's boats in the fleet's workshop on quiet days. A small, steady bit of income of its own." };
  }
  if (f.internalReview && !f.reviewLessons && m >= f.internalReviewMonth + 3) {
    bump("reliability", 6); bump("attractive", 2); f.reviewLessons = true;
    return { title: "Lessons From Year One", cost: 0,
      text: "The changes from your internal review are starting to show. Maintenance now happens where the breakdowns actually are, and the timetable fits when people actually travel." };
  }
  if (f.independentReview && !f.assessorsSaw && m >= f.independentReviewMonth + 3) {
    f.assessorsSaw = true;
    if (state.income.pharmacy) {
      state.income.pharmacy += 200;
      return { title: "What the Assessors Saw", cost: 0,
        text: "The independent assessment spotted something your team had missed: the cool boxes you fitted for the pharmacies are good enough for vaccines. The health service now pays for regular vaccine runs on top of the pharmacy supplies." };
    }
    bump("attractive", 6);
    return { title: "What the Assessors Saw", cost: 0,
      text: "The independent assessment found that fares were putting off the poorest islanders. You've brought in free travel for people who can't pay, and some of them are back on the boats." };
  }
  if (f.internalReview && !f.quayIdea && m >= f.internalReviewMonth + 5) {
    state.income.post = 200; f.quayIdea = true;
    return { title: "An Idea From the Quay", cost: 0,
      text: "One of the islanders your team talked to during the review came back with an idea: carry post and parcels between the islands on the regular runs. The postal service now pays a small monthly fee." };
  }
  if (f.lockedFuel && !f.fuelRegret && m >= f.lockedFuelMonth + 4) {
    bump("attractive", -4); f.fuelRegret = true;
    return { title: "The Market Corrects", cost: 0,
      text: "Global fuel prices have settled back down. You're still paying the fixed rate you locked in during the crisis, and people have noticed you're paying too much." };
  }
  if (f.repairedBuoys && !f.buoysFailedAgain && m >= f.repairedBuoysMonth + 2) {
    state.cash -= 2500; bump("accessible", -8); bump("attractive", -4); f.buoysFailedAgain = true;
    return { title: "Lost Contact, Again", cost: 2500,
      text: "Another buoy on the same stretch has gone quiet. Same cheap hardware, same salt water, same fix. A fishing crew found the boat again, but people are starting to notice the pattern." };
  }
  if (f.switchedProviders && !f.dataSale && m >= f.switchedProvidersMonth + 3) {
    state.income.data = 300; bump("evidence", 8); f.dataSale = true;
    return { title: "A Proving Ground", cost: 0,
      text: "Your new comms provider wants to license the fleet's journey data, and pay for it every month. Nusa Frontera has become part of their own expansion story." };
  }
  if (f.paidIncrease && !f.secondHike && m >= f.paidIncreaseMonth + 3) {
    state.monthly += 1000; bump("attractive", -10); f.secondHike = true;
    return { title: "The Bill Goes Up, Again", cost: 0,
      text: "The provider's learned you'll pay without pushing back. Another increase lands, and islanders are starting to ask why you keep saying yes." };
  }
  return null;
}

function passesInvestorCheck() {
  const t = state.trackers;
  return Object.keys(INVESTOR_THRESHOLDS).every(k => t[k] >= INVESTOR_THRESHOLDS[k]);
}

/* ---------------- ENDINGS ----------------
   Each loss is named after one of the study's tipping-point look-alikes.
   DEFINITIONS ARE PLACEHOLDERS — swap in the wording from "On the Edge". */

const TIPPING_POINT_DEFINITION = "A threshold beyond which change in a system becomes self-sustaining.";

const LOOKALIKES = {
  forcing: { name: "forcing",
    story: "For a while it looked like the robo-boats were working at scale. But the running costs never came down far enough for anyone except the fund to cover them. Once the grant money dried up, so did the solution.",
    definition: "Change that only holds while something outside the system keeps pushing it. Take the push away and the system slides back.",
    lesson: "Affordability is set early, by the running costs your design commits you to, and protected later by choices like locking in a fuel price or investing in solar. A system only the grant can afford hasn't tipped." },
  reverted: { name: "reverted growth",
    story: "Journeys climbed in the early months and it looked like the system had momentum. Then the breakdowns piled up, people drifted back to the old ferries, and the numbers slid back to where they started.",
    definition: "Growth that looks self-sustaining for a while, then falls back once conditions change.",
    lesson: "Reliability never showed up as a tracker, but it was there all along: every boat stuck at the dock made the service less attractive and less accessible. The slower, durable fixes, like training repairers or stockpiling parts, pay off more than a fast patch that keeps recurring." },
  blocked: { name: "a blocked tip",
    story: "The boats ran, the costs held and the routes were covered. But the service never became attractive enough: outside emergencies, islanders still chose the ferry. One missing condition held the whole system back.",
    definition: "Everything needed for change is in place except one thing, and that one thing holds the whole system back.",
    lesson: "People choose what they know. Bringing islanders in, by convening them or training them as pilots and repairers, makes the boats attractive for longer than publicity does." },
  component: { name: "a component threshold",
    story: "Parts of the system were ready. The boats worked and the money was there. But the fleet only ever served a handful of routes, and an investor won't back a network that doesn't reach most of the islands.",
    definition: "One part of a system crosses a threshold, but the system as a whole hasn't.",
    lesson: "Accessibility comes from the network and the fleet together. Sturdier infrastructure keeps routes open, and a bigger fleet runs them often enough to matter." },
  hype: { name: "hype",
    story: "Everyone on Ora had heard about the robo-boats. Fewer could tell the investor how many journeys they'd made, or what had changed because of them. The talk ran ahead of the proof.",
    definition: "Attention and expectation running ahead of what has actually been proven.",
    lesson: "Evidence comes from learning: reviewing what you've done, choices that bring islanders in or produce real data, and the journeys the fleet completes. Publicity and quick fixes add little to it." },
  lockin: { name: "lock-in",
    story: "The satellite link worked, but you said yes to every price rise. By the end, switching provider would have cost more than staying, and someone else was setting the terms for your running costs.",
    definition: "A system stuck on a path because leaving it has become too costly, whether or not it's the best path.",
    lesson: "Switching provider early is disruptive, but it keeps you in control of your costs, and the data you generate has value of its own." },
  window: { name: "a missed window",
    story: "The system was close. All three conditions were heading the right way. But the budget ran out a few months too soon, and the moment passed.",
    definition: "A stretch of time when tipping was possible. Windows close, and a system that isn't ready in time misses it.",
    lesson: "Cheaper design choices early on leave more runway for the moments that matter later." }
};

const TRACKER_TO_LOOKALIKE = { affordable: "forcing", attractive: "blocked", accessible: "component", evidence: "hype" };

// Which look-alike best describes this loss.
function lossLookalike() {
  const t = state.trackers;
  if (state.flags.secondHike) return "lockin";
  // Weakest condition relative to what the investor needs.
  const gaps = Object.keys(INVESTOR_THRESHOLDS)
    .map(k => ({ k, gap: t[k] - INVESTOR_THRESHOLDS[k] }))
    .sort((a, b) => a.gap - b.gap);
  // A condition far short of the mark names the loss outright.
  if (gaps[0].gap < -15) return TRACKER_TO_LOOKALIKE[gaps[0].k];
  // Otherwise, hidden reliability may have done the damage.
  if (t.reliability < 40 || state.flags.thirdFailure) return "reverted";
  if (gaps[0].gap < -5) return TRACKER_TO_LOOKALIKE[gaps[0].k];
  if (state.flags.buoysFailedAgain) return "component";
  return state.investorRoute ? TRACKER_TO_LOOKALIKE[gaps[0].k] : "window";
}

function shareText() {
  const cash = fmtText(Math.max(0, state.cash));
  const opening = state.outcome === "tip"
    ? `I tipped Nusa Frontera, with ${cash} unspent.`
    : `I didn't quite tip Nusa Frontera. What I built instead was what the research calls ${LOOKALIKES[lossLookalike()].name}.`;
  return `${opening}

Nusa Frontera is a short strategy game from the Frontier Tech Hub, an FCDO-funded programme that tests new technologies in developing countries. You fund a fleet of robotic boats for an island nation, and try to make them attractive, accessible and affordable enough to get the system past its tipping point: the threshold beyond which change keeps going without the grant.

It's built on our research into what real tipping points look like, and the things that only look like them.

Play it here: ${GAME_URL}`;
}

// After the tip: who pays the running costs once the grant ends. Built from
// the player's own end state, so the sums always add up: the revenue the player
// set up stays, and the investor's freight covers whatever is left.
// Emergency runs are always free; everyday trips are free unless the player chose fares.
const INCOME_LABELS = { pharmacy: "Pharmacy supplies", fares: "Fares for everyday trips", sellback: "Solar sell-back to the grid",
  repairs: "Repair work for fishing boats", charters: "Tourist charters", freight: "Fish freight",
  data: "Journey data licence", post: "Post and parcels" };

// Who the investor is depends on the Month 21 choice: the business the fleet already works for.
function investorStream() { return state.flags.charters ? "charters" : "freight"; }
const INVESTOR_WHO = { freight: "the fishing business", charters: "the resort company" };

function tipFunding() {
  const inv = investorStream();
  const own = Object.keys(state.income).filter(k => k !== inv && state.income[k] > 0)
    .map(k => ({ label: INCOME_LABELS[k], amount: state.income[k] }));
  const gross = state.monthly;
  const covered = own.reduce((a, s) => a + s.amount, 0);
  // The investor scales up their own line: at least what it already earns, and enough to close any gap.
  const scaled = Math.max(state.income[inv] || 0, gross - covered);
  const spare = Math.max(0, covered + scaled - gross);
  return { gross, own, inv, scaled, spare };
}

// Where the trackers start for a set of (possibly partial) design choices.
// Each choice sets one condition and nudges another the other way.
function startingTrackers(ch) {
  const opts = ["autonomy", "maintenance", "power", "comms"].filter(l => ch[l]).map(l => DESIGN[l].options[ch[l]]);
  const t = { evidence: EVIDENCE_START };
  opts.forEach(o => {
    ["attractive", "accessible", "affordable", "reliability"].forEach(k => { if (o[k + "Start"] != null) t[k] = o[k + "Start"]; });
  });
  opts.forEach(o => {
    ["attractive", "accessible", "affordable"].forEach(k => { if (o[k + "Adj"] && t[k] != null) t[k] += o[k + "Adj"]; });
  });
  return t;
}

// Applies the four design choices to the starting state.
function setupFromDesign() {
  const a = DESIGN.autonomy.options[state.choices.autonomy];
  const m = DESIGN.maintenance.options[state.choices.maintenance];
  const p = DESIGN.power.options[state.choices.power];
  const c = DESIGN.comms.options[state.choices.comms];
  state.setupCost = a.setup + m.setup + p.setup + c.setup;
  state.cash = START_BUDGET - state.setupCost;
  state.monthly = a.monthly + m.monthly + p.monthly + c.monthly;
  state.trackers = Object.assign({ attractive: 0, accessible: 0, affordable: 0, reliability: 0 }, startingTrackers(state.choices));
  state.fleet = FLEET_START;
  state.fleetCap = p.fleetCap;
  state.growth = a.growth;
  state.efficiency = m.efficiency;
  state.drift = {
    // Remote pilots reassure people, so the appeal fades more slowly than with no one at the controls.
    attractive: state.choices.autonomy === "remote" ? -0.05 : -0.15,
    // Specialist parts wear out with no local way to replace them, until a stockpile exists.
    reliability: state.choices.maintenance === "specialist" ? -1.0 : -0.4,
    // Buoys wear out in salt water; the network slowly loses reach unless it's looked after.
    affordable: -0.1, accessible: state.choices.comms === "buoys" ? -0.35 : -0.05, evidence: 0.1 };
}


/* ---------------- ONE MONTH OF TIME ----------------
   Pay running costs, then slow effects, drift, the fleet's journeys,
   then any delayed consequence. */
function stepMonth() {
  state.cash += netMonthly();
  state.month += 1;
  applyPending();
  applyDrift();
  runFleet();
  const notice = checkMidWalkEvents();
  return { notice, failed: state.cash <= 0 };
}

/* ---------------- DECISION POP-UPS ---------------- */
const POPUPS = {
  attractive_full: { badge: "Attractive", stake: "attractive", heading: "Word Is Getting Around, Slowly", body: [
    `The robo-boats are running. Journeys are happening. But out on the outer islands, people are still choosing the old ferries when they can, even when a robo-boat would get them there faster. One elder was overheard putting it plainly: <em>"I'll wait for the boat with a person on it."</em>`,
    `The boats aren't winning people over on their own. You've got a choice to make.`] },
  attractive_remote: { badge: "Attractive", stake: "attractive", heading: "Not Enough Hands on the Controls", body: [
    `People like knowing someone's at the controls. Bookings are up, and a few outer islands have started asking for regular runs. But your shore team is stretched. Boats are sitting at the dock waiting for a pilot to come free, and the pilots on shift are working long hours.`,
    `One pilot, at the end of a double shift, put it simply: <em>"I can steer three at once. I can't steer six."</em>`,
    `The demand is there. The capacity to meet it isn't.`] },
  reliability_specialist: { badge: "Reliability", stake: "reliability", heading: "The Specialist Problem", body: [
    `Two boats are dead in the water. Not broken beyond repair, just broken beyond local repair. The parts that failed are the clever kind: precision-milled, imported, the sort of thing Nusa Frontera's boatyards have never had cause to stock. One repairer put it bluntly: <em>"I know boats. I don't know this."</em>`,
    `Every day they sit idle is a day the outer islands are one boat short.`] },
  reliability_islander: { badge: "Reliability", stake: "reliability", heading: "Too Many Boats, Not Enough Hands", body: [
    `Nothing's catastrophically broken, that's not really how these boats fail. It's smaller things, constantly: a worn belt here, a loose fitting there, a hull that needs recaulking. There are more boats now than there were a few months ago, and the same handful of people are being asked to fix all of them.`] },
  reliability_repeat: { badge: "Reliability", stake: "reliability", heading: "The Specialist Problem, Again", body: [
    `Another boat's down for exactly the same reason. Flying someone in worked last time, it'll work again. But it isn't cheaper the second time, and it isn't teaching the islands anything about how to fix this themselves.`] },
  review: { badge: "Evidence", stake: "evidence", heading: "A Year on the Water", body: [
    `Twelve months in. The fund's board wants a report on the first year, and so do you. What has the fleet actually achieved, what's gone wrong, and what should change?`,
    `How you answer will shape what you learn, and who believes it.`] },
  customers: { badge: "Revenue", stake: "revenue", heading: "First Customers", body: [
    `Word has got around that the robo-boats run to a timetable, reach the outer islands, and turn up. People who aren't patients are starting to ask whether they can use them too.`,
    `Every coin the fleet earns is one the grant doesn't have to find. But the boats only have so much room.`] },
  growth: { badge: "Revenue", stake: "revenue", heading: "Room to Grow", body: [
    `The fleet has become part of island life. Now businesses want in, and they're offering real money for the use of your boats.`,
    `More revenue brings the system closer to paying for itself. But every boat doing something else is a boat not doing what it was built for.`] },
  affordable_diesel: { badge: "Affordable", stake: "affordable", heading: "The Fuel Bill", body: [
    `The fuel invoice this month is nearly double last month's. A shipping disruption an ocean away has pushed prices up across the region, and Nusa Frontera's small fleet is exposed to every shift in a market it has no control over.`] },
  affordable_solar: { badge: "Affordable", stake: "affordable", heading: "Hit the Ceiling", body: [
    `The fleet's hit its limit. Every boat that can be charged is, and demand for robo-boat journeys is outstripping what the current solar setup can support. Islanders are starting to notice the boats sitting idle.`] },
  accessible_buoys: { badge: "Accessible", stake: "accessible", heading: "Lost Contact", body: [
    `Three robo-boats have lost contact. Two buoys on the eastern route have simply stopped transmitting. A fishing crew eventually spots one drifting near a reef and radios it in. It could easily have gone worse.`] },
  accessible_satellite: { badge: "Accessible", stake: "accessible", heading: "The Bill Is Going Up", body: [
    `Your provider's raising rates. The regional data contract is up for renewal, and the new terms would push your monthly comms cost up significantly.`] }
};

const INVESTOR = {
  heading: "A Question of Proof",
  pitch: {
    freight: `The fishing supply business that's been towing its catch behind your boats wants to become a major investor. More boats, more pontoons, and a freight contract big enough to pay for the whole network, emergency runs included.`,
    charters: `The resort company on Kalu wants to become a major investor. More boats, so charters no longer take boats off the routes, and enough tourist revenue to pay for the whole network, emergency runs included.`
  },
  ask: `Before they commit, they want proof that it works, and that it will keep working at a bigger scale.`,
  // Echoes the choice made at the Year One Review.
  echo: {
    independent: `They've read the independent impact assessment from the end of year one. It helped get them to the table, but it's a year old, and they want to know what's happened since.`,
    internal: `They've seen your internal review from the end of year one. It's useful, but it's your own account of your own project, and they want something more.`
  },
  options: {
    study: { title: "Commission a University Study", cost: UNIVERSITY_STUDY_COST,
      desc: "Economists model whether the network can pay its way at a bigger scale. It gives an investor confidence in the numbers.",
      helps: "Boosts Affordable · Small boost to Accessible" },
    community: { title: "Let the Community Make the Case", cost: 0,
      desc: "Islanders show, in their own words and their own data, how they use the boats and what they need from them. It gives an investor confidence in the demand.",
      helps: "Boosts Attractive · Small boost to Accessible" }
  }
};

function tableFor(stage) {
  const c = state.choices;
  return {
    attractive: c.autonomy === "remote" ? "attractive_remote" : "attractive_full",
    reliability: c.maintenance === "specialist" ? "reliability_specialist" : "reliability_islander",
    reliability_repeat: "reliability_repeat",
    review: "review",
    customers: "customers",
    growth: "growth",
    affordable: c.power === "diesel" ? "affordable_diesel" : "affordable_solar",
    accessible: c.comms === "buoys" ? "accessible_buoys" : "accessible_satellite"
  }[stage];
}

const FIRST_DECISION = { months: 3, stage: "attractive" };

// Applies a pop-up choice. Returns what to say, how many months run before
// the next decision, and which stage comes next ("investor" at the end).
// Timeline: attractive m3, reliability m7 (repeat m9), first customers m10,
// review m12, affordable m15, accessible m19, room to grow m21, investor m24.
function decide(stage, choice) {
  const o = OPTIONS[tableFor(stage)][choice];
  const f = state.flags, m = state.month;
  applyOption(o);
  if (choice === "convene") state.drift.attractive = -0.05;
  if (choice === "story") { f.toldStory = true; f.toldStoryMonth = m; }
  if (choice === "trainPilots") { f.trainedPilots = true; f.trainedPilotsMonth = m; }
  if (choice === "hirePilots") { state.growth = 1.2; f.hiredPilots = true; f.hiredPilotsMonth = m; }
  if (stage === "reliability" && choice === "flyin") f.flewIn = true;
  if (stage === "reliability_repeat" && choice === "flyin") { f.flewInTwice = true; f.flewInTwiceMonth = m; }
  if (choice === "stockpile") { f.stockpiledParts = true; f.stockpiledPartsMonth = m; state.drift.reliability = -0.15; }
  if (choice === "train") { state.drift.attractive += 0.08; state.drift.reliability = -0.15; f.trainedRepairers = true; f.trainedRepairersMonth = m; }
  if (choice === "buffer") { f.builtBuffer = true; f.builtBufferMonth = m; }
  if (choice === "internal") { f.internalReview = true; f.internalReviewMonth = m; }
  if (choice === "independent") { f.independentReview = true; f.independentReviewMonth = m; }
  if (choice === "lockin") { f.lockedFuel = true; f.lockedFuelMonth = m; }
  if (choice === "expand") state.fleetCap += 4;
  if (choice === "fees") f.passengerFees = true;
  if (choice === "freight") f.freightTrial = true;
  if (choice === "charters") f.charters = true;
  if (choice === "repair") { f.repairedBuoys = true; f.repairedBuoysMonth = m; }
  if (choice === "pay") { f.paidIncrease = true; f.paidIncreaseMonth = m; }
  if (choice === "switchProv") { f.switchedProviders = true; f.switchedProvidersMonth = m; }
  const next = {
    attractive: [4, "reliability"],
    reliability: f.flewIn && stage === "reliability" ? [2, "reliability_repeat"] : [3, "customers"],
    reliability_repeat: [1, "customers"],
    customers: [2, "review"],
    review: [3, "affordable"],
    affordable: [4, "accessible"],
    accessible: [2, "growth"],
    growth: [3, "investor"]
  }[stage];
  return { label: o.label, months: next[0], next: next[1], failed: state.cash <= 0 };
}

function investorBody() {
  const echo = INVESTOR.echo[state.flags.independentReview ? "independent" : "internal"];
  return [INVESTOR.pitch[investorStream()], echo, INVESTOR.ask];
}

function decideInvestor(choice) {
  if (choice === "study") state.cash -= UNIVERSITY_STUDY_COST;
  if (state.cash <= 0) { state.outcome = "fail"; state.investorRoute = null; return; }
  state.investorRoute = choice;
  Object.entries(PROOF_BOOST[choice]).forEach(([k, v]) => bump(k, v));
  state.outcome = passesInvestorCheck() ? "tip" : "fail";
}

// Outer islands the network reaches, nearest first. Accessible of about 40 reaches
// one island; each further 12 points or so opens another, up to all five.
function islandsReached() {
  return Math.max(1, Math.min(5, Math.floor((state.trackers.accessible - 28) / 12)));
}

if (typeof module !== "undefined") module.exports = {};
