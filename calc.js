/* US Moving Cost Calculator — estimation model
 * Pure functions, no DOM. Loaded by index.html and by the QA suite.
 * All amounts are USD. Ranges are planning estimates, not quotes.
 */
(function (root) {
  'use strict';

  // State / DC centroids (lat, lon). Used to approximate driving miles.
  var STATES = {
    AL: { name: 'Alabama', lat: 32.806671, lon: -86.791130 },
    AK: { name: 'Alaska', lat: 61.370716, lon: -152.404419 },
    AZ: { name: 'Arizona', lat: 33.729759, lon: -111.431221 },
    AR: { name: 'Arkansas', lat: 34.969704, lon: -92.373123 },
    CA: { name: 'California', lat: 36.116203, lon: -119.681564 },
    CO: { name: 'Colorado', lat: 39.059811, lon: -105.311104 },
    CT: { name: 'Connecticut', lat: 41.597782, lon: -72.755371 },
    DE: { name: 'Delaware', lat: 39.318523, lon: -75.507141 },
    DC: { name: 'District of Columbia', lat: 38.897438, lon: -77.026817 },
    FL: { name: 'Florida', lat: 27.766279, lon: -81.686783 },
    GA: { name: 'Georgia', lat: 33.040619, lon: -83.643074 },
    HI: { name: 'Hawaii', lat: 21.094318, lon: -157.498337 },
    ID: { name: 'Idaho', lat: 44.240459, lon: -114.478828 },
    IL: { name: 'Illinois', lat: 40.349457, lon: -88.986137 },
    IN: { name: 'Indiana', lat: 39.849426, lon: -86.258278 },
    IA: { name: 'Iowa', lat: 42.011539, lon: -93.210526 },
    KS: { name: 'Kansas', lat: 38.526600, lon: -96.726486 },
    KY: { name: 'Kentucky', lat: 37.668140, lon: -84.670067 },
    LA: { name: 'Louisiana', lat: 31.169546, lon: -91.867805 },
    ME: { name: 'Maine', lat: 44.693947, lon: -69.381927 },
    MD: { name: 'Maryland', lat: 39.063946, lon: -76.802101 },
    MA: { name: 'Massachusetts', lat: 42.230171, lon: -71.530106 },
    MI: { name: 'Michigan', lat: 43.326618, lon: -84.536095 },
    MN: { name: 'Minnesota', lat: 45.694454, lon: -93.900192 },
    MS: { name: 'Mississippi', lat: 32.741646, lon: -89.678696 },
    MO: { name: 'Missouri', lat: 38.456085, lon: -92.288368 },
    MT: { name: 'Montana', lat: 46.921925, lon: -110.454353 },
    NE: { name: 'Nebraska', lat: 41.125370, lon: -98.268082 },
    NV: { name: 'Nevada', lat: 38.313515, lon: -117.055374 },
    NH: { name: 'New Hampshire', lat: 43.452492, lon: -71.563896 },
    NJ: { name: 'New Jersey', lat: 40.298904, lon: -74.521011 },
    NM: { name: 'New Mexico', lat: 34.840515, lon: -106.248482 },
    NY: { name: 'New York', lat: 42.165726, lon: -74.948051 },
    NC: { name: 'North Carolina', lat: 35.630066, lon: -79.806419 },
    ND: { name: 'North Dakota', lat: 47.528912, lon: -99.784012 },
    OH: { name: 'Ohio', lat: 40.388783, lon: -82.764915 },
    OK: { name: 'Oklahoma', lat: 35.565342, lon: -96.928917 },
    OR: { name: 'Oregon', lat: 44.572021, lon: -122.070938 },
    PA: { name: 'Pennsylvania', lat: 40.590752, lon: -77.209755 },
    RI: { name: 'Rhode Island', lat: 41.680893, lon: -71.511780 },
    SC: { name: 'South Carolina', lat: 33.856892, lon: -80.945007 },
    SD: { name: 'South Dakota', lat: 44.299782, lon: -99.438828 },
    TN: { name: 'Tennessee', lat: 35.747845, lon: -86.692345 },
    TX: { name: 'Texas', lat: 31.054487, lon: -97.563461 },
    UT: { name: 'Utah', lat: 40.150032, lon: -111.862434 },
    VT: { name: 'Vermont', lat: 44.045876, lon: -72.710686 },
    VA: { name: 'Virginia', lat: 37.769337, lon: -78.169968 },
    WA: { name: 'Washington', lat: 47.400902, lon: -121.490494 },
    WV: { name: 'West Virginia', lat: 38.491226, lon: -80.954453 },
    WI: { name: 'Wisconsin', lat: 44.268543, lon: -89.616508 },
    WY: { name: 'Wyoming', lat: 42.755966, lon: -107.302490 }
  };

  // Straight-line centroid distance is shorter than the drive. 1.18 is a
  // deliberately conservative road factor for US interstates; it errs low on
  // cross-country routes, which keeps the low end of each range honest.
  var ROAD_FACTOR = 1.18;

  var HOME = {
    studio: { label: 'Studio', weight: 2200, truck: '10ft', container: ['12ft'], crew: 2, hours: 3, rate2: 140 },
    '1br':   { label: '1 bedroom', weight: 3200, truck: '15ft', container: ['12ft'], crew: 2, hours: 4, rate2: 145 },
    '2br':   { label: '2 bedrooms', weight: 5000, truck: '20ft', container: ['16ft'], crew: 3, hours: 5, rate3: 190 },
    '3br':   { label: '3 bedrooms', weight: 8000, truck: '26ft', container: ['16ft', '8ft'], crew: 3, hours: 7, rate3: 195 },
    '4br':   { label: '4+ bedrooms', weight: 11500, truck: '26ft x2', container: ['16ft', '16ft'], crew: 4, hours: 9, rate4: 250 }
  };

  // One-way rental: daily base already includes the first day; per-mile rate
  // follows the size of the truck. Fuel is calculated separately.
  var TRUCK = {
    '10ft':    { base: 250, perMile: 0.62, mpg: 12, units: 1 },
    '15ft':    { base: 400, perMile: 0.82, mpg: 10, units: 1 },
    '20ft':    { base: 550, perMile: 0.98, mpg: 8,  units: 1 },
    '26ft':    { base: 750, perMile: 1.12, mpg: 6,  units: 1 },
    '26ft x2': { base: 1500, perMile: 1.90, mpg: 7,  units: 2 }
  };

  var GAS_PER_GALLON = 3.40;     // 2026 US average, regular grade
  var TOLLS_PER_MILE = 0.04;
  var SUPPLIES = 180;            // boxes, tape, pads
  var LABOR_RATE = 40;           // per mover-hour, hired loading help
  var CONTAINER_BASE = 1450;     // delivery, pickup, first month, one container
  var CONTAINER_PER_MILE = 1.65; // long-distance transport for the first container
  var STORAGE_MONTH = { studio: 80, '1br': 120, '2br': 170, '3br': 240, '4br': 320 };

  function toRad(d) { return d * Math.PI / 180; }

  function distanceMiles(origin, dest) {
    if (origin === dest) return 0;
    var a = STATES[origin], b = STATES[dest];
    if (!a || !b) return NaN;
    var R = 3958.8;
    var dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    var raw = R * c * ROAD_FACTOR;
    if (origin === 'AK' || dest === 'AK') raw = Math.max(raw, 2400);
    if (origin === 'HI' || dest === 'HI') raw = Math.max(raw, 2450);
    return Math.max(0, Math.round(raw / 10) * 10);
  }

  function band(miles) {
    if (miles < 50) return { key: 'local', label: 'Local', note: 'under 50 miles' };
    if (miles <= 500) return { key: 'regional', label: 'Regional', note: '50–500 miles' };
    if (miles <= 1500) return { key: 'cross', label: 'Cross-country', note: '500–1,500 miles' };
    return { key: 'coast', label: 'Coast-to-coast', note: '1,500+ miles' };
  }

  // Rate per pound rises with distance because the linehaul share grows while
  // loading/unloading stay flat. Fitted to published 2026 tariff bands.
  function ratePerLb(miles) {
    if (miles <= 250) return 0.60;
    if (miles <= 500) return 0.60;
    if (miles <= 1000) return 0.78;
    if (miles <= 1500) return 0.92;
    if (miles <= 2000) return 1.05;
    if (miles <= 2500) return 1.15;
    return 1.26;
  }

  // Big shipments get a volume break on the per-pound rate.
  function weightFactor(lbs) {
    if (lbs >= 11000) return 0.82;
    if (lbs >= 8000) return 0.88;
    return 1;
  }

  function seasonMultiplier(season, miles) {
    // Summer (May–Sep) is peak: carriers book out and add 10–20%.
    return season === 'peak' ? 1.12 : 1.0;
  }

  function r10(n) { return Math.round(n / 10) * 10; }

  function partsTotal(parts) {
    return parts.reduce(function (s, p) { return s + p.amount; }, 0);
  }

  function withRange(mid, spreadLow, spreadHigh) {
    var low = mid * (1 - spreadLow), high = mid * (1 + spreadHigh);
    return { low: r10(low), mid: r10(mid), high: r10(high) };
  }

  function localHourly(home, season) {
    var h = HOME[home];
    var crewRate = h.crew === 2 ? h.rate2 : (h.crew === 3 ? h.rate3 : h.rate4);
    var base = crewRate * h.hours;
    var truckFee = h.crew >= 4 ? 260 : 160;
    var mult = season === 'peak' ? 1.08 : 1.0;
    return (base + truckFee) * mult;
  }

  function estimate(input) {
    var origin = (input.origin || '').toUpperCase();
    var dest = (input.dest || '').toUpperCase();
    var home = HOME[input.home] ? input.home : '2br';
    var h = HOME[home];
    var season = input.season === 'peak' ? 'peak' : 'off';
    var opts = input.options || {};

    var miles = distanceMiles(origin, dest);
    if (!isFinite(miles)) miles = 0;
    if (origin && dest && origin === dest) miles = 0;
    var b = band(miles);
    var isLocal = b.key === 'local';
    var mult = seasonMultiplier(season, miles);
    var storageCost = opts.storage ? STORAGE_MONTH[home] : 0;
    var autoMid = opts.auto ? 650 + miles * 0.32 : 0;

    // ---- Full-service movers -------------------------------------------
    var fullParts = [];
    if (isLocal) {
      var localBase = localHourly(home, 'off') / (season === 'peak' ? 1.08 : 1);
      fullParts.push({ label: 'Crew and truck, ' + h.crew + ' movers, ' + h.hours + ' hours', amount: r10(localBase) });
      if (season === 'peak') fullParts.push({ label: 'Weekend / peak scheduling', amount: r10(localBase * 0.08) });
    } else {
      var effRate = ratePerLb(miles) * weightFactor(h.weight);
      var linehaulBase = h.weight * effRate;
      fullParts.push({
        label: 'Linehaul: ' + h.weight.toLocaleString('en-US') + ' lb over ' + miles.toLocaleString('en-US') + ' mi',
        amount: r10(linehaulBase)
      });
      if (season === 'peak') fullParts.push({ label: 'Peak-season surcharge (May–Sep)', amount: r10(linehaulBase * (mult - 1)) });
    }
    if (opts.packing) {
      fullParts.push({ label: 'Full packing by the crew', amount: r10(isLocal ? (h.weight / 1000) * 170 : h.weight * 0.16) });
    }
    if (opts.storage) fullParts.push({ label: 'Storage-in-transit, 1 month', amount: storageCost });
    if (opts.auto) fullParts.push({ label: 'Vehicle transport (open carrier)', amount: r10(autoMid) });
    var fullMid = partsTotal(fullParts);
    var full = withRange(fullMid, 0.12, 0.22);
    full.parts = fullParts;

    // ---- Portable container (PODS-style) --------------------------------
    var cParts = [];
    var containers = h.container;
    var preMid = CONTAINER_BASE + miles * CONTAINER_PER_MILE;
    cParts.push({ label: 'Container + delivery/pickup (' + containers.join(' + ') + ')', amount: CONTAINER_BASE });
    cParts.push({ label: 'Long-distance transport, ' + miles.toLocaleString('en-US') + ' mi', amount: r10(miles * CONTAINER_PER_MILE) });
    for (var i = 1; i < containers.length; i++) {
      var extra = r10(CONTAINER_BASE * 0.55 + miles * CONTAINER_PER_MILE * 0.85);
      preMid += extra;
      cParts.push({ label: 'Second container (' + containers[i] + ')', amount: extra });
    }
    if (season === 'peak') cParts.push({ label: 'Peak-season surcharge', amount: r10(preMid * (mult - 1)) });
    if (opts.packing) cParts.push({ label: 'Hired packing crew', amount: r10((h.weight / 1000) * 150) });
    if (opts.storage) cParts.push({ label: 'Warehouse storage, 1 month', amount: storageCost });
    if (opts.auto) cParts.push({ label: 'Vehicle transport (open carrier)', amount: r10(autoMid) });
    var containerMid = partsTotal(cParts);
    var container = withRange(containerMid, 0.10, 0.20);
    container.parts = cParts;

    // ---- DIY truck rental ---------------------------------------------
    var t = TRUCK[h.truck];
    var tParts = [];
    var truckRental, fuel, tolls;
    if (isLocal) {
      var localMiles = Math.max(miles, 15);
      var dayRate = { '10ft': 40, '15ft': 45, '20ft': 55, '26ft': 70, '26ft x2': 140 }[h.truck] || 55;
      truckRental = (dayRate + localMiles * (t.perMile * 0.55) * t.units) * (season === 'peak' ? 1.05 : 1);
      fuel = (localMiles * 2 / t.mpg) * GAS_PER_GALLON * t.units;
      tolls = 0;
    } else {
      truckRental = (t.base + miles * t.perMile) * mult;
      fuel = (miles / t.mpg) * GAS_PER_GALLON * t.units;
      tolls = miles * TOLLS_PER_MILE;
    }
    // Hired crews load faster than a DIY crew's own estimate, so hours run 80%.
    var labor = h.crew * (h.hours * 0.8) * LABOR_RATE * 2;
    tParts.push({ label: 'One-way rental (' + h.truck + ')', amount: r10(truckRental) });
    tParts.push({ label: 'Fuel, ' + Math.round(miles) + ' mi', amount: r10(fuel) });
    if (tolls > 0) tParts.push({ label: 'Tolls', amount: r10(tolls) });
    tParts.push({ label: 'Hired loading + unloading help', amount: r10(labor) });
    tParts.push({ label: 'Boxes, tape, pads', amount: SUPPLIES });
    if (opts.storage) tParts.push({ label: 'Self-storage, 1 month', amount: storageCost });
    if (opts.auto) tParts.push({ label: 'Vehicle transport (open carrier)', amount: r10(autoMid) });
    var diyMid = partsTotal(tParts);
    var diy = withRange(diyMid, 0.14, 0.26);
    diy.parts = tParts;

    // ---- Hidden fees checklist ----------------------------------------
    var hidden = [
      { id: 'stairs', label: 'Stair or elevator carry', low: 100, high: 350, on: true,
        note: 'Per flight at either end. Walk-ups above the 2nd floor are the most common surprise.' },
      { id: 'longcarry', label: 'Long carry', low: 75, high: 250, on: true,
        note: 'If the truck cannot park within about 75 feet of the door.' },
      { id: 'shuttle', label: 'Shuttle truck', low: 250, high: 600, on: false,
        note: 'Needed when a 53-foot trailer cannot reach your street — common in city centers and rural driveways.' },
      { id: 'bulky', label: 'Bulky or specialty items', low: 100, high: 600, on: false,
        note: 'Piano, safe, pool table, gym equipment. Pianos alone run $300–$600.' },
      { id: 'materials', label: 'Packing materials', low: 120, high: 450, on: true,
        note: 'Boxes, tape, stretch wrap, mattress bags. Cheaper bought yourself.' },
      { id: 'fuel', label: 'Fuel surcharge', low: 0, high: 0, on: false,
        note: 'Usually 5–15% of the linehaul and already inside interstate quotes — ask if it is.' },
      { id: 'valuation', label: 'Valuation / extra coverage', low: 50, high: 300, on: true,
        note: 'Basic carrier liability pays about 60 cents per pound per item. Full-value protection costs more.' },
      { id: 'tolls', label: 'Tolls, permits and parking', low: 30, high: 200, on: false,
        note: 'City permits, meter bags, bridge tolls. Rarely in the original quote.' },
      { id: 'appliance', label: 'Appliance disconnect / reconnect', low: 50, high: 250, on: false,
        note: 'Washer hoses, gas dryers and refrigerators are often priced separately.' },
      { id: 'datechange', label: 'Date change or storage-in-transit', low: 100, high: 400, on: false,
        note: 'Peak-season delivery windows run 2–14 days. Holding your goods costs per month.' }
    ];

    var cheapest = 'diy';
    if (container.mid < diy.mid) cheapest = 'container';
    if (full.mid < diy.mid && full.mid < container.mid) cheapest = 'full';

    return {
      miles: miles,
      band: b,
      home: home,
      homeLabel: h.label,
      crewLabel: h.crew + ' movers × ' + h.hours + ' hours at $' + (h.crew === 2 ? h.rate2 : (h.crew === 3 ? h.rate3 : h.rate4)) + '/hr',
      weight: h.weight,
      containers: containers,
      truck: h.truck,
      season: season,
      options: { diy: diy, container: container, full: full },
      cheapest: cheapest,
      auto: opts.auto ? { low: r10(autoMid * 0.85), mid: r10(autoMid), high: r10(autoMid * 1.3) } : null,
      hidden: hidden,
      savingsVsFull: {
        diy: Math.max(0, full.mid - diy.mid),
        container: Math.max(0, full.mid - container.mid)
      }
    };
  }

  function money(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
  }

  root.MovingCost = {
    STATES: STATES,
    HOME: HOME,
    distanceMiles: distanceMiles,
    band: band,
    ratePerLb: ratePerLb,
    estimate: estimate,
    money: money
  };
})(typeof window !== 'undefined' ? window : this);
