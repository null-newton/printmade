/**
 * A name in three codes. Each character becomes a list of marks:
 * - Morse: '.' and '-' (International Morse, ITU-R M.1677);
 * - Braille: the raised dots of a six-dot cell, numbered 1–3 down the left and
 *   4–6 down the right (Unified English Braille, grade 1, letters and digits);
 * - Binary: the 8 bits of the character's code (Latin-1, as typed).
 * Accented letters fall back to their plain letter for Morse and braille.
 */

export type Code = 'morse' | 'braille' | 'binary'

export const MORSE: Record<string, string> = {
  a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--',
  n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '&': '.-...', "'": '.----.', '@': '.--.-.', ':': '---...', ',': '--..--', '.': '.-.-.-', '!': '-.-.--', '?': '..--..', '-': '-....-', '+': '.-.-.', '/': '-..-.', '=': '-...-',
}

/** Dots of a, b, … j; k–t add dot 3, u–z (but w) add dots 3 and 6. */
const BRAILLE_AJ = ['1', '12', '14', '145', '15', '124', '1245', '125', '24', '245']
const BRAILLE: Record<string, string> = {}
'abcdefghij'.split('').forEach((c, i) => { BRAILLE[c] = BRAILLE_AJ[i] })
'klmnopqrst'.split('').forEach((c, i) => { BRAILLE[c] = BRAILLE_AJ[i] + '3' })
'uvxyz'.split('').forEach((c, i) => { BRAILLE[c] = BRAILLE_AJ[i] + '36' })
BRAILLE.w = '2456'
Object.assign(BRAILLE, { "'": '3', ',': '2', '.': '256', '!': '235', '?': '236', '-': '36', '&': '12346' })
const NUMBER_SIGN = '3456'

const plain = (c: string) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** One printed character with its code; `marks` is empty when the code has nothing for it. */
export interface Glyph { char: string; marks: string; sign?: boolean }

/** Words of `text`, each a list of glyphs in `code`. Braille digits get the number sign first. */
export function encode(text: string, code: Code): Glyph[][] {
  return text.trim().split(/\s+/).filter(Boolean).map((word) => {
    const out: Glyph[] = []
    let inNumber = false
    for (const ch of word) {
      const p = plain(ch)
      if (code === 'morse') out.push({ char: ch, marks: MORSE[p] ?? '' })
      else if (code === 'binary') {
        const n = ch.codePointAt(0)!
        out.push({ char: ch, marks: n < 256 ? n.toString(2).padStart(8, '0') : '' })
      } else {
        const digit = /\d/.test(p)
        if (digit && !inNumber) out.push({ char: '#', marks: NUMBER_SIGN, sign: true })
        inNumber = digit
        out.push({ char: ch, marks: digit ? BRAILLE_AJ[(Number(p) + 9) % 10] : BRAILLE[p] ?? '' })
      }
    }
    return out
  })
}

/** The whole text as plain code, for the line under the design ("-. .. -.-. ---"). */
export function codeLine(words: Glyph[][], code: Code) {
  if (code === 'morse') return words.map((w) => w.map((g) => g.marks.replace(/\./g, '·').replace(/-/g, '–')).join(' ')).join('  /  ')
  if (code === 'binary') return words.map((w) => w.map((g) => g.marks).join(' ')).join('  ')
  return words.map((w) => w.map((g) => String.fromCodePoint(0x2800 + [...g.marks].reduce((a, d) => a | (1 << (Number(d) - 1)), 0))).join('')).join(' ')
}
