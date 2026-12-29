// What the console tells about itself, see app/src/engine/feed.js in stagewire-console. The first message is
// whole. After that only what is different comes, and null is something that is gone.

export type Cue = { no: number; name: string }
export type Executor = {
	name: string
	used: boolean
	kind: string
	on: boolean
	locked: boolean
	cue: Cue | null
	next: Cue | null
	cues: number[]
	buttons: string[]
	fader?: number
	text?: string
}
export type Group = { name: string; count: number; on: boolean }
export type Preset = {
	type: string
	no: number
	name: string
	on: boolean
	used: boolean
	how: string
	colour?: string
}
export type DeskState = {
	version: number
	show: string
	master: number
	blackout: boolean
	bpm: number
	speed: number
	size: number
	page: number
	pages: number
	faders: number
	keys: number
	locked: boolean
	blind: boolean
	highlight: boolean
	lowlight: boolean
	stepping: boolean
	selected: number
	selection: string
	values: boolean
	undo: boolean
	// A console from before 29 December 2026 does not say these
	redo?: boolean
	undoText?: string // what Undo takes back
	redoText?: string // what Redo does again
	parked?: number // how many fixtures. A console from before 29 December 2026 does not say it
}
export type Pad = { screen: boolean; armed: string; line: string; text: string; bad: boolean; asks: string }
export type Timecode = {
	source: string
	armed: boolean
	recording: boolean
	running: boolean
	lock: string
}
export type Kind = 'executors' | 'groups' | 'presets'
export type News = {
	full?: boolean
	state?: Partial<DeskState>
	pad?: Partial<Pad>
	timecode?: Partial<Timecode>
	executors?: Record<string, Executor | null>
	groups?: Record<string, Group | null>
	presets?: Record<string, Preset | null>
}

/** Where a key finds its executor: by its number, or by its place on the page that is shown */
export type Where = 'number' | 'fader' | 'button'

const FIRST_KEY = 101

export class Desk {
	state: DeskState = {
		version: 0,
		show: '',
		master: 100,
		blackout: false,
		bpm: 120,
		speed: 50,
		size: 100,
		page: 1,
		pages: 1,
		faders: 8,
		keys: 16,
		locked: false,
		blind: false,
		highlight: false,
		lowlight: false,
		stepping: false,
		selected: 0,
		selection: '',
		values: false,
		undo: false,
	}
	pad: Pad = { screen: false, armed: '', line: '', text: '', bad: false, asks: '' }
	timecode: Timecode = { source: 'off', armed: false, recording: false, running: false, lock: 'none' }
	executors = new Map<number, Executor>()
	groups = new Map<number, Group>()
	presets = new Map<number, Preset>()

	take(news: News): void {
		Object.assign(this.state, news.state)
		Object.assign(this.pad, news.pad)
		Object.assign(this.timecode, news.timecode)
		this.#items(this.executors, news.executors, news.full)
		this.#items(this.groups, news.groups, news.full)
		this.#items(this.presets, news.presets, news.full)
	}
	#items<T>(have: Map<number, T>, items: Record<string, T | null> | undefined, full = false): void {
		if (full) have.clear()
		for (const [id, item] of Object.entries(items ?? {})) {
			if (item === null) have.delete(Number(id))
			else have.set(Number(id), item)
		}
	}

	executorId(where: Where, number: number): number {
		if (where === 'fader') return (this.state.page - 1) * this.state.faders + number
		if (where === 'button') return FIRST_KEY - 1 + (this.state.page - 1) * this.state.keys + number
		return number
	}
	/** Presets go by the number that the screen shows on them, so a page of keys fits another show too */
	presetId(type: string, no: number): number | undefined {
		for (const [id, preset] of this.presets) if (preset.type === type && preset.no === no) return id
		return undefined
	}
}
