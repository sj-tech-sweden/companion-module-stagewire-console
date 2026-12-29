import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ConsoleInstance from './main.js'
import type { Where } from './desk.js'
import { numberField, presetFields, whereFields, type WhereOptions } from './fields.js'
import { BLACK, contrast, DIM, EMPTY, GREEN, GREY, ORANGE, PURPLE, RED, WHITE, YELLOW, fromHex } from './colours.js'

export type FeedbackSchemas = {
	executor_look: { type: 'advanced'; options: WhereOptions & { button: number } }
	executor_level: { type: 'advanced'; options: WhereOptions }
	group_look: { type: 'advanced'; options: { number: number } }
	preset_look: { type: 'advanced'; options: { type: string; number: number } }
	display: { type: 'advanced'; options: { what: string } }
	executor_on: { type: 'boolean'; options: WhereOptions }
	group_on: { type: 'boolean'; options: { number: number } }
	preset_on: { type: 'boolean'; options: { type: string; number: number } }
	armed: { type: 'boolean'; options: { what: string } }
	state: { type: 'boolean'; options: { what: string } }
}

const STATES = {
	blackout: 'Blackout is on',
	blind: 'Blind is on',
	highlight: 'Highlight is on',
	lowlight: 'The others are dimmed',
	stepping: 'It goes through the selection one by one',
	locked: 'The show is locked',
	selected: 'Something is selected',
	values: 'There are values to store or clear',
	undo: 'There is something to undo',
	redo: 'There is something to do again',
	parked: 'Something is parked',
	asks: 'The console asks something',
	armed: 'Timecode is armed',
	recording: 'Timecode is recorded',
	running: 'The timecode runs',
}
const DISPLAYS = {
	line: 'What is typed',
	message: 'What the console says',
	selection: 'What is selected',
	page: 'The page',
	master: 'The master',
	bpm: 'The tempo',
	show: 'The show',
}
const choices = (names: Record<string, string>) => Object.entries(names).map(([id, label]) => ({ id, label }))

export function feedbacks(self: ConsoleInstance): CompanionFeedbackDefinitions<FeedbackSchemas> {
	const { desk } = self
	const executor = ({ where, number }: WhereOptions) => desk.executors.get(desk.executorId(where as Where, number))
	const preset = ({ type, number }: { type: string; number: number }) =>
		desk.presets.get(desk.presetId(type, number) ?? -1)
	const nothing = { text: '', color: DIM, bgcolor: BLACK }

	return {
		executor_look: {
			type: 'advanced',
			name: 'Executor: its name, cue and colour',
			description: 'Fills the whole key, and changes with the show',
			options: [...whereFields(), numberField('button', 'Button', 1, 4)],
			callback: ({ options }) => {
				const x = executor(options)
				if (!self.connected || !x) return nothing
				const id = desk.executorId(options.where as Where, options.number)
				if (!x.used) return { text: `${id}`, color: DIM, bgcolor: BLACK }
				const cue = x.cues.length > 1 ? (x.cue ?? x.next) : null
				const lines = [x.name || `${id}`, cue ? `${cue.no} ${cue.name}` : x.kind === 'cues' ? '' : (x.text ?? '')]
				if (options.button > 1) lines[1] = x.buttons[options.button - 1] ?? ''
				return { text: lines.filter(Boolean).join('\n'), color: x.on ? BLACK : WHITE, bgcolor: x.on ? GREEN : EMPTY }
			},
		},
		executor_level: {
			type: 'advanced',
			name: 'Executor: its name and where the fader is',
			description: 'For the dials of a Stream Deck +',
			options: [...whereFields(false)],
			callback: ({ options }) => {
				const x = executor(options)
				if (!self.connected || !x) return nothing
				if (!x.used)
					return { text: `${desk.executorId(options.where as Where, options.number)}`, color: DIM, bgcolor: BLACK }
				return { text: `${x.name}\n${x.text ?? ''}`, color: x.on ? BLACK : WHITE, bgcolor: x.on ? GREEN : EMPTY }
			},
		},
		group_look: {
			type: 'advanced',
			name: 'Group: its name and colour',
			options: [numberField('number', 'Group', 1, 9999)],
			callback: ({ options }) => {
				const group = desk.groups.get(options.number)
				if (!self.connected || !group) return nothing
				return { text: group.name, color: group.on ? BLACK : WHITE, bgcolor: group.on ? YELLOW : EMPTY }
			},
		},
		preset_look: {
			type: 'advanced',
			name: 'Look, preset, effect or fade time: its name and colour',
			options: [...presetFields()],
			callback: ({ options }) => {
				const p = preset(options)
				if (!self.connected || !p) return nothing
				if (p.colour) {
					const bgcolor = fromHex(p.colour)
					return { text: p.on || p.used ? `▶ ${p.name}` : p.name, color: contrast(bgcolor), bgcolor }
				}
				if (p.on) return { text: p.name, color: BLACK, bgcolor: GREEN }
				if (p.used) return { text: p.name, color: WHITE, bgcolor: RED }
				return { text: p.name, color: WHITE, bgcolor: p.type === 'effect' ? PURPLE : EMPTY }
			},
		},
		display: {
			type: 'advanced',
			name: 'Show what the console says',
			options: [{ id: 'what', type: 'dropdown', label: 'What', default: 'line', choices: choices(DISPLAYS) }],
			callback: ({ options }) => {
				const { state, pad } = desk
				if (!self.connected) return { text: 'No console', color: WHITE, bgcolor: RED }
				const plain = (text: string) => ({ text, color: WHITE, bgcolor: BLACK })
				switch (options.what) {
					case 'line':
						return plain(pad.line || '_')
					case 'message':
						return {
							text: self.message,
							color: self.bad || pad.asks ? BLACK : WHITE,
							bgcolor: self.bad ? ORANGE : pad.asks ? YELLOW : BLACK,
						}
					case 'selection':
						return {
							text: state.selection || 'Nothing selected',
							color: state.selected ? YELLOW : GREY,
							bgcolor: BLACK,
						}
					case 'page':
						return plain(`Page\n${state.page}`)
					case 'master':
						return plain(`Master\n${Math.round(state.master)} %`)
					case 'bpm':
						return plain(`${Math.round(state.bpm)}\nBPM`)
					default:
						return plain(state.show)
				}
			},
		},
		executor_on: {
			type: 'boolean',
			name: 'Executor: is on',
			options: [...whereFields()],
			defaultStyle: { color: BLACK, bgcolor: GREEN },
			callback: ({ options }) => self.connected && !!executor(options)?.on,
		},
		group_on: {
			type: 'boolean',
			name: 'Group: is selected',
			options: [numberField('number', 'Group', 1, 9999)],
			defaultStyle: { color: BLACK, bgcolor: YELLOW },
			callback: ({ options }) => self.connected && !!desk.groups.get(options.number)?.on,
		},
		preset_on: {
			type: 'boolean',
			name: 'Look, preset, effect or fade time: is on or in use',
			options: [...presetFields()],
			defaultStyle: { color: BLACK, bgcolor: GREEN },
			callback: ({ options }) => {
				const p = preset(options)
				return self.connected && !!p && (p.on || p.used)
			},
		},
		armed: {
			type: 'boolean',
			name: 'Keypad: Store, Edit or Delete waits for a target',
			options: [
				{
					id: 'what',
					type: 'dropdown',
					label: 'What',
					default: 'store',
					choices: choices({ store: 'Store', edit: 'Edit', delete: 'Delete', any: 'Any of them' }),
				},
			],
			defaultStyle: { color: BLACK, bgcolor: ORANGE },
			callback: ({ options }) =>
				self.connected && (options.what === 'any' ? !!desk.pad.armed : desk.pad.armed === options.what),
		},
		state: {
			type: 'boolean',
			name: 'Console: something is on',
			options: [{ id: 'what', type: 'dropdown', label: 'What', default: 'blackout', choices: choices(STATES) }],
			defaultStyle: { color: BLACK, bgcolor: YELLOW },
			callback: ({ options }) => {
				if (!self.connected) return false
				if (options.what === 'asks') return !!desk.pad.asks
				const from: Record<string, unknown> = {
					...desk.state,
					armed: desk.timecode.source !== 'off' && desk.timecode.armed,
					recording: desk.timecode.recording,
					running: desk.timecode.running,
				}
				return !!from[options.what]
			},
		},
	}
}
