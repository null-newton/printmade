/**
 * The 118 elements: symbol, English name, standard atomic weight (IUPAC, abridged;
 * for elements without one, the mass number of the longest-lived isotope in brackets)
 * and a family for colouring. Dutch names are given where they differ.
 */

export type Family = 'alkali' | 'alkaline' | 'transition' | 'post' | 'metalloid' | 'nonmetal' | 'halogen' | 'noble' | 'lanthanide' | 'actinide' | 'unknown'

export interface Element { n: number; symbol: string; name: string; nl: string; mass: string; family: Family }

const RAW = `H Hydrogen 1.008 nonmetal Waterstof
He Helium 4.0026 noble
Li Lithium 6.94 alkali
Be Beryllium 9.0122 alkaline
B Boron 10.81 metalloid Boor
C Carbon 12.011 nonmetal Koolstof
N Nitrogen 14.007 nonmetal Stikstof
O Oxygen 15.999 nonmetal Zuurstof
F Fluorine 18.998 halogen Fluor
Ne Neon 20.180 noble
Na Sodium 22.990 alkali Natrium
Mg Magnesium 24.305 alkaline
Al Aluminium 26.982 post
Si Silicon 28.085 metalloid Silicium
P Phosphorus 30.974 nonmetal Fosfor
S Sulfur 32.06 nonmetal Zwavel
Cl Chlorine 35.45 halogen Chloor
Ar Argon 39.95 noble
K Potassium 39.098 alkali Kalium
Ca Calcium 40.078 alkaline
Sc Scandium 44.956 transition
Ti Titanium 47.867 transition Titaan
V Vanadium 50.942 transition
Cr Chromium 51.996 transition Chroom
Mn Manganese 54.938 transition Mangaan
Fe Iron 55.845 transition IJzer
Co Cobalt 58.933 transition Kobalt
Ni Nickel 58.693 transition Nikkel
Cu Copper 63.546 transition Koper
Zn Zinc 65.38 transition Zink
Ga Gallium 69.723 post
Ge Germanium 72.630 metalloid
As Arsenic 74.922 metalloid Arseen
Se Selenium 78.971 nonmetal Seleen
Br Bromine 79.904 halogen Broom
Kr Krypton 83.798 noble
Rb Rubidium 85.468 alkali
Sr Strontium 87.62 alkaline
Y Yttrium 88.906 transition
Zr Zirconium 91.224 transition Zirkonium
Nb Niobium 92.906 transition
Mo Molybdenum 95.95 transition Molybdeen
Tc Technetium [98] transition
Ru Ruthenium 101.07 transition
Rh Rhodium 102.91 transition
Pd Palladium 106.42 transition
Ag Silver 107.87 transition Zilver
Cd Cadmium 112.41 transition
In Indium 114.82 post
Sn Tin 118.71 post
Sb Antimony 121.76 metalloid Antimoon
Te Tellurium 127.60 metalloid Telluur
I Iodine 126.90 halogen Jood
Xe Xenon 131.29 noble
Cs Caesium 132.91 alkali Cesium
Ba Barium 137.33 alkaline
La Lanthanum 138.91 lanthanide Lanthaan
Ce Cerium 140.12 lanthanide
Pr Praseodymium 140.91 lanthanide
Nd Neodymium 144.24 lanthanide
Pm Promethium [145] lanthanide
Sm Samarium 150.36 lanthanide
Eu Europium 151.96 lanthanide
Gd Gadolinium 157.25 lanthanide
Tb Terbium 158.93 lanthanide
Dy Dysprosium 162.50 lanthanide
Ho Holmium 164.93 lanthanide
Er Erbium 167.26 lanthanide
Tm Thulium 168.93 lanthanide
Yb Ytterbium 173.05 lanthanide
Lu Lutetium 174.97 lanthanide
Hf Hafnium 178.49 transition
Ta Tantalum 180.95 transition Tantaal
W Tungsten 183.84 transition Wolfraam
Re Rhenium 186.21 transition Renium
Os Osmium 190.23 transition
Ir Iridium 192.22 transition
Pt Platinum 195.08 transition Platina
Au Gold 196.97 transition Goud
Hg Mercury 200.59 transition Kwik
Tl Thallium 204.38 post
Pb Lead 207.2 post Lood
Bi Bismuth 208.98 post Bismut
Po Polonium [209] post
At Astatine [210] halogen Astaat
Rn Radon [222] noble
Fr Francium [223] alkali
Ra Radium [226] alkaline
Ac Actinium [227] actinide
Th Thorium 232.04 actinide
Pa Protactinium 231.04 actinide
U Uranium 238.03 actinide Uraan
Np Neptunium [237] actinide
Pu Plutonium [244] actinide
Am Americium [243] actinide
Cm Curium [247] actinide
Bk Berkelium [247] actinide
Cf Californium [251] actinide
Es Einsteinium [252] actinide
Fm Fermium [257] actinide
Md Mendelevium [258] actinide
No Nobelium [259] actinide
Lr Lawrencium [266] actinide
Rf Rutherfordium [267] transition
Db Dubnium [268] transition
Sg Seaborgium [269] transition
Bh Bohrium [270] transition
Hs Hassium [269] transition
Mt Meitnerium [278] unknown
Ds Darmstadtium [281] unknown
Rg Roentgenium [282] unknown
Cn Copernicium [285] unknown
Nh Nihonium [286] unknown
Fl Flerovium [289] unknown
Mc Moscovium [290] unknown
Lv Livermorium [293] unknown
Ts Tennessine [294] unknown
Og Oganesson [294] unknown`

export const ELEMENTS: Element[] = RAW.split('\n').map((line, i) => {
  const [symbol, name, mass, family, nl] = line.split(' ')
  return { n: i + 1, symbol, name, nl: nl ?? name, mass, family: family as Family }
})

const BY_SYMBOL = new Map(ELEMENTS.map((e) => [e.symbol.toLowerCase(), e]))

/** One tile of a spelled word: an element, or a plain character no element covers. */
export type Tile = { element: Element } | { char: string }

/**
 * Spell each word with element symbols, using as few tiles as possible; letters no
 * symbol covers (J, Q, …) become plain tiles, and are avoided where another split exists.
 */
export function spell(text: string): Tile[][] {
  return text.split(/\s+/).filter(Boolean).map((word) => {
    const w = word.normalize('NFD').replace(/[̀-ͯ]/g, '')
    const lower = w.toLowerCase()
    const n = lower.length
    // cost: plain tiles weigh 100, element tiles 1
    const cost = new Array<number>(n + 1).fill(Infinity)
    const prev = new Array<{ from: number; tile: Tile } | null>(n + 1).fill(null)
    cost[0] = 0
    for (let i = 0; i < n; i++) {
      if (cost[i] === Infinity) continue
      for (const len of [2, 1]) {
        const el = BY_SYMBOL.get(lower.slice(i, i + len))
        if (el && i + len <= n && cost[i] + 1 < cost[i + len]) { cost[i + len] = cost[i] + 1; prev[i + len] = { from: i, tile: { element: el } } }
      }
      if (cost[i] + 100 < cost[i + 1]) { cost[i + 1] = cost[i] + 100; prev[i + 1] = { from: i, tile: { char: w[i] } } }
    }
    const tiles: Tile[] = []
    for (let k = n; k > 0 && prev[k]; k = prev[k]!.from) tiles.unshift(prev[k]!.tile)
    return tiles
  })
}
