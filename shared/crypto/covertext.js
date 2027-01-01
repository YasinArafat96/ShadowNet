/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 3  ·  STEGANOGRAPHIC COVER TEXT ("CIPHER-TO-CHATTER")           ║
   ║  Every 4 bits of ciphertext choose 1 word out of 16. Eight words make    ║
   ║  one innocent sentence, so one sentence carries 32 bits. Reading the     ║
   ║  words back gives exactly the same ciphertext.                           ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const w = (s) => s.split('|');

export const THEMES = {
  itinerary: {
    label: 'Diplomatic itinerary',
    slots: [
      w('ambassador|consul|attaché|envoy|minister|chargé|undersecretary|legate|delegate|commissioner|governor|registrar|secretary|chancellor|inspector|adviser'),
      w('Lisbon|Vienna|Geneva|Istanbul|Muscat|Tallinn|Prague|Dhaka|Nairobi|Kyoto|Oslo|Valletta|Colombo|Quito|Riga|Tunis'),
      w('brief|formal|private|quiet|cordial|late|seasonal|belated|routine|courtesy|modest|public|ceremonial|working|delayed|social'),
      w('luncheon|reception|audience|concert|banquet|briefing|gallery tour|tea|supper|garden party|recital|breakfast|regatta|exhibition|hearing|roundtable'),
      w('Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|the first|the second|the third|the fifth|the ninth|the tenth|the twelfth|the twentieth|the last day'),
      w('grey|navy|linen|woollen|velvet|cotton|striped|tailored|ivory|charcoal|silk|tweed|plain|maroon|olive|borrowed'),
      w('umbrella|briefcase|fountain pen|guidebook|camera|scarf|raincoat|notebook|walking stick|passport case|newspaper|travel clock|chess set|hat|gloves|spectacles'),
      w('station|harbour|terminal|embassy|hotel lobby|museum|library|opera house|ferry dock|customs hall|courtyard|cathedral|tram stop|old bridge|botanical garden|post office'),
    ],
    forms: [
      'The {0} travels to {1} on {4} for a {2} {3}, bringing a {5} {6} from the {7}.',
      'On {4} the {0} left a {5} {6} at the {7} after the {2} {3} in {1}.',
    ],
  },
  culinary: {
    label: 'Restaurant review',
    slots: [
      w('duck|lamb|trout|aubergine|lentil|prawn|mushroom|chicken|beef|pumpkin|mussel|hilsa|squash|halloumi|quail|crab'),
      w('saffron|ginger|fennel|thyme|mustard|cardamom|lemon|chilli|garlic|sesame|cumin|basil|tamarind|coriander|juniper|pepper'),
      w('risotto|curry|tart|broth|stew|pie|salad|terrine|noodles|biryani|casserole|soup|flatbread|gratin|dumplings|kebab'),
      w('tender|smoky|bright|delicate|bold|heavy|crisp|silky|rustic|fragrant|salty|gentle|earthy|zesty|overdone|buttery'),
      w('waiter|sommelier|chef|hostess|baker|owner|barman|cashier|manager|pianist|apprentice|cook|florist|butcher|fishmonger|doorman'),
      w('cheerful|sleepy|attentive|gruff|charming|hurried|patient|shy|proud|witty|solemn|gracious|distracted|talkative|polite|curious'),
      w('plum|coffee|almond|honey|cherry|fig|pistachio|vanilla|mango|walnut|orange|pear|chocolate|quince|date|coconut'),
      w('pudding|sorbet|cake|custard|macaron|pastry|brittle|mousse|crumble|parfait|fritter|jelly|biscuit|truffle|soufflé|strudel'),
    ],
    forms: [
      'The {0} {2} with {1} was {3}, and the {5} {4} suggested the {6} {7}.',
      'A {5} {4} served the {6} {7} before the {3} {0} {2} scented with {1}.',
    ],
  },
  cargo: {
    label: 'Cargo manifest',
    slots: [
      w('Aurora|Meridian|Halcyon|Kestrel|Borealis|Calypso|Marigold|Argonaut|Padma|Solstice|Triton|Wayfarer|Corsair|Nightingale|Odyssey|Penelope'),
      w('Rotterdam|Chittagong|Hamburg|Busan|Antwerp|Santos|Jebel Ali|Piraeus|Durban|Gdansk|Valencia|Karachi|Oakland|Genoa|Mombasa|Yokohama'),
      w('twelve|fourteen|sixteen|eighteen|twenty|twenty-two|thirty|thirty-six|forty|forty-five|fifty|sixty|seventy|eighty|ninety|one hundred'),
      w('crates|pallets|barrels|drums|sacks|bales|cartons|coils|cases|bundles|tubs|reels|trays|kegs|boxes|rolls'),
      w('tea|jute|ceramic tile|copper wire|raw cotton|bicycles|olive oil|printer paper|rubber|marble|seed potatoes|sewing thread|tinned fish|glassware|timber|light bulbs'),
      w('sealed|damp|labelled|weighed|chilled|inspected|stacked|insured|bonded|repacked|counted|delayed|cleared|wrapped|dusty|reserved'),
      w('north|south|east|west|upper|lower|inner|outer|old|new|grain|coal|fish|timberyard|express|container'),
      w('dawn|sunrise|mid-morning|noon|early afternoon|mid-afternoon|dusk|sunset|nightfall|midnight|high tide|low tide|shift change|the first bell|closing|roll call'),
    ],
    forms: [
      'MV {0} out of {1} lists {2} {5} {3} of {4}, due at the {6} dock by {7}.',
      'By {7} the {6} dock had received {2} {5} {3} of {4} from {1} aboard MV {0}.',
    ],
  },
};


// Ciphertext is written as fixed-width numbers: 512 hex digits each.
const WIDTH = 512;

export function toCoverText(blocks, themeName = 'cargo') {
  const t = THEMES[themeName];
  const digits = blocks.map((b) => b.a.padStart(WIDTH, '0') + b.b.padStart(WIDTH, '0')).join('');
  const out = [];
  for (let at = 0; at < digits.length; at += 8) {
    const words = Array.from(digits.substr(at, 8), (d, i) => t.slots[i][parseInt(d, 16)]);
    out.push(t.forms[(at / 8) % t.forms.length].replace(/\{(\d)\}/g, (_, i) => words[i]));
  }
  return out;
}

const readers = {};
function readersFor(name) {
  return (readers[name] ??= THEMES[name].forms.map((form) => {
    const order = [];
    const esc = (s) => s.replace(/[.*+?^$()[\]\\|]/g, '\\$&');
    const pattern = form.split(/(\{\d\})/).map((part) => {
      const m = part.match(/^\{(\d)\}$/);
      if (!m) return esc(part);
      order.push(+m[1]);
      return '(' + [...THEMES[name].slots[m[1]]].sort((a, b) => b.length - a.length).join('|') + ')';
    }).join('');
    return { re: new RegExp('^' + pattern + '$'), order };
  }));
}

export function fromCoverText(sentences, themeName = 'cargo') {
  const forms = readersFor(themeName), slots = THEMES[themeName].slots;
  const digits = sentences.map((s, n) => {
    const { re, order } = forms[n % forms.length];
    const m = s.match(re);
    if (!m) throw new Error('This sentence was not written by ShadowNet');
    const d = [];
    order.forEach((slot, i) => { d[slot] = slots[slot].indexOf(m[i + 1]).toString(16); });
    return d.join('');
  }).join('');
  const strip = (h) => h.replace(/^0+(?=.)/, '');
  const blocks = [];
  for (let at = 0; at < digits.length; at += WIDTH * 2) blocks.push({ a: strip(digits.substr(at, WIDTH)), b: strip(digits.substr(at + WIDTH, WIDTH)) });
  return blocks;
}
