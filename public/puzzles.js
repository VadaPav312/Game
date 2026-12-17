// Daily word pairs: far apart, but bridgeable in a few hops.
// Order is shuffled deterministically; one pair per calendar day.
export const PAIRS = [
  ["volcano", "library"], ["penguin", "guitar"], ["coffee", "moon"], ["dragon", "spreadsheet"],
  ["pirate", "piano"], ["cactus", "snowman"], ["pizza", "astronaut"], ["tornado", "wedding"],
  ["honey", "lawyer"], ["shark", "birthday"], ["castle", "smartphone"], ["banana", "detective"],
  ["rainbow", "dentist"], ["ninja", "garden"], ["robot", "grandma"], ["desert", "jazz"],
  ["candle", "ocean"], ["vampire", "breakfast"], ["umbrella", "pyramid"], ["tiger", "teacup"],
  ["clock", "jungle"], ["mirror", "football"], ["wizard", "taxi"], ["lemon", "thunder"],
  ["skeleton", "bakery"], ["igloo", "circus"], ["diamond", "potato"], ["owl", "skyscraper"],
  ["spider", "orchestra"], ["cloud", "hamburger"], ["knight", "laptop"], ["mushroom", "rocket"],
  ["anchor", "carnival"], ["ghost", "supermarket"], ["feather", "volcano"], ["cheese", "galaxy"],
  ["zombie", "ballet"], ["kangaroo", "chess"], ["bubble", "prison"], ["compass", "chocolate"],
  ["glacier", "popcorn"], ["mermaid", "tractor"], ["lighthouse", "sandwich"], ["dinosaur", "perfume"],
  ["tooth", "satellite"], ["parrot", "bank"], ["snail", "olympics"], ["crown", "bicycle"],
  ["paint", "submarine"], ["frog", "royalty"], ["ice", "president"], ["rain", "museum"],
  ["camel", "computer"], ["pencil", "earthquake"], ["sock", "planet"], ["lion", "violin"],
  ["bread", "battery"], ["cherry", "hurricane"], ["key", "elephant"], ["hat", "ocean"],
  ["wolf", "cupcake"], ["bridge", "unicorn"], ["salt", "superhero"], ["horse", "television"],
  ["mountain", "lipstick"], ["egg", "spaceship"], ["tea", "volleyball"], ["bee", "skyscraper"],
  ["moon", "sandwich"], ["fire", "library"], ["star", "potato"], ["night", "pancake"],
];

export const EPOCH = new Date(2026, 11, 16); // Puzzle #1 = 16 Dec 2026 (local time)

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ORDER = (() => {
  const idx = PAIRS.map((_, i) => i);
  const r = mulberry32(20261216);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
})();

export function dayNumber(d = new Date()) {
  const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((local - EPOCH) / 86400000) + 1;
}

export function puzzleFor(n) {
  const i = ((n - 1) % PAIRS.length + PAIRS.length) % PAIRS.length;
  const [start, target] = PAIRS[ORDER[i]];
  return { n, start, target };
}
