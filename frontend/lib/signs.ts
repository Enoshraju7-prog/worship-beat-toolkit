// Which song gets which picture. Every song in the list has one of its own, on every device, and keeps it.
import { ART, SIGNS, type SignName } from "./sign-art.ts";

/** A word in the name can ask for a picture: the song "Priyathama" gets the heart. With "-" at the end it is every word that begins like this.
    English, and Telugu in Latin letters, because that is how the songs are called. The upper lines come first */
export const FITS = `
  star comet bell tree bauble: christmas- xmas- star stars nakshatra- putta- putte- puttina- janmin-
  lion: lion- simha-
  sheep: lamb- sheep- shepherd- gorre- kapari-
  heart: love- heart- prema- priya- hrudaya-
  crown: king- crown- raj- kireeta-
  rainbow: rainbow- promise- covenant- vagdan- vaagdan- nibandhan-
  gift cloud: gift- bless- deeven- kanuka- ashirv- aasheerv-
  cloud umbrella drop: rain cloud- varsha- vaana megha-
  boat: boat- ship naava- padava-
  wave fish: sea ocean- river- wave- nadi samudra- sandra-
  flame: fire- flame- agni-
  candle lantern lighthouse bulb: light- lamp- velug- deepa- jyoth- jyoti-
  mountain: mountain- hill hills zion- konda- parvata- parvatha- seeyon-
  flower tulip: flower- rose lily puvv- pushpa- poola- roja
  grapes: vine- grape- draksha-
  wheat sprout: harvest- seed- panta- vitta-
  tree palm: tree- chettu- vruksha-
  bird feather: dove- bird- spirit- angel- pavura- pakshi- guvva- aatma- athma- atma- dhootha- dootha-
  shield: shield- battle- war kedem- yuddha-
  flag trumpet: victory- banner- vijaya- jaya- jenda-
  jug drop: water- potter- vessel- jala- neeru- paatra- kummari-
  tent: tent tents tabernacle- gudara-
  house: house- home- temple- illu intilo gudi mandira- aalaya- alaya-
  book scroll: word bible- vakya- vaakya- lekhana-
  gem: gem- jewel- gold- treasure- pearl- rathna- ratna- muthya- bangara-
  planet: world- earth- creation- loka- bhoomi- bhumi- srushti- jagat-
  bolt: power- thunder- lightning- shakthi- shakti- merup- pidug-
  hourglass: time- year- samaya- kaala- samvatsara- nuthana-
  drum conga tambourine: drum- dance- dappu- naatya- nrutya-
  harp trumpet tambourine: praise- psalm- worship- hallelu- stuthi- sthuthi- stothra- sthothra- aaradhan- aradhan- keerthan-
  note notes mic headphones: song- sing singing- melody- paata- paadu- paadi- geetha- sangeetha-
`.trim().split("\n").map((line) => line.split(":").map((part) => part.trim().split(/ +/)) as [SignName[], string[]]);

/** the pictures that suit a name, the best one first */
export function wishes(name: string): SignName[] {
  const words: string[] = name.toLowerCase().match(/[a-z]+/g) ?? [];
  return FITS.flatMap(([pictures, begins]) => (words.some((w) => begins.some((b) => (b.endsWith("-") ? w.startsWith(b.slice(0, -1)) : w === b))) ? pictures : []));
}

/** always the same number for the same song */
const number = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The list again, and every song in it has a picture that no other song has. Who had one keeps it. all = the newest song first.
    First come the songs whose name asks for a picture, then the others, and the older song comes before the newer one */
export function signed<T extends { id: string; name: string; made?: { name: string }; sign?: string }>(all: T[]): T[] {
  const list = all.map((e) => ({ ...e })), known = (e: T) => !!e.sign && e.sign in ART, taken = new Set(list.filter(known).map((e) => e.sign)), open = list.filter((e) => !known(e)).reverse();
  const give = (e: T, sign: SignName) => ((e.sign = sign), taken.add(sign)), free = () => SIGNS.filter((s) => !taken.has(s));
  const rest = open.filter((e) => { const wish = wishes(e.made?.name || e.name).find((s) => !taken.has(s)); return wish ? (give(e, wish), false) : true; });
  for (const e of rest) { const from = free().length ? free() : SIGNS; give(e, from[number(e.id) % from.length]); }
  return list;
}
