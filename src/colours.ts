import { combineRgb } from '@companion-module/base'

// The same meanings as on the screen: yellow is selected, red is in the programmer, green runs, purple is an effect
export const BLACK = combineRgb(0, 0, 0)
export const WHITE = combineRgb(255, 255, 255)
export const GREY = combineRgb(150, 150, 150)
export const DIM = combineRgb(80, 80, 80)
export const EMPTY = combineRgb(38, 42, 50)
export const GREEN = combineRgb(60, 200, 100)
export const YELLOW = combineRgb(255, 210, 40)
export const RED = combineRgb(190, 30, 40)
export const ORANGE = combineRgb(255, 140, 30)
export const PURPLE = combineRgb(84, 50, 130)
export const BLUE = combineRgb(30, 80, 150)

export const fromHex = (hex: string): number => parseInt(hex.slice(1), 16)
export function contrast(colour: number): number {
	const light = 0.299 * (colour >> 16) + 0.587 * ((colour >> 8) & 255) + 0.114 * (colour & 255)
	return light > 110 ? BLACK : WHITE
}
