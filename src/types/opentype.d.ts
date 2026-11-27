declare module 'opentype.js' {
  export interface PathCommand { type: 'M' | 'L' | 'C' | 'Q' | 'Z'; x: number; y: number; x1: number; y1: number; x2: number; y2: number }
  export interface Path { commands: PathCommand[] }
  export interface Font {
    unitsPerEm: number
    getPath(text: string, x: number, y: number, fontSize: number, options?: object): Path
    getAdvanceWidth(text: string, fontSize: number, options?: object): number
    charToGlyphIndex(ch: string): number
  }
  export function parse(buffer: ArrayBuffer): Font
}
