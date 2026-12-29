import type { CompanionActionDefinitions, CompanionInputFieldDropdown } from '@companion-module/base'
import type ConsoleInstance from './main.js'
import type { Where } from './desk.js'
import { numberField, presetFields, whereFields, type WhereOptions } from './fields.js'

type Down = 'down' | 'up'
export type ActionSchemas = {
	executor_key: { options: WhereOptions & { button: number; way: Down } }
	executor_do: { options: WhereOptions & { what: 'go' | 'back' | 'off' } }
	executor_cue: { options: WhereOptions & { cue: number } }
	executor_fader: { options: WhereOptions & { value: number } }
	executor_fader_step: { options: WhereOptions & { by: number } }
	page: { options: { what: 'next' | 'previous' | 'to'; page: number } }
	group: { options: { number: number } }
	preset_key: { options: { type: string; number: number; way: Down } }
	pad: { options: { key: string } }
	tool: { options: { what: string } }
	park: { options: { what: 'park' | 'unpark' | 'all'; type: string } }
	value_step: { options: { attr: string; by: number } }
	master: { options: { value: number } }
	master_step: { options: { by: number } }
	blackout: { options: { what: 'toggle' | 'on' | 'off' } }
	lock: { options: { what: 'toggle' | 'on' | 'off' } }
	tap: { options: Record<string, never> }
	bpm: { options: { value: number } }
	effects: { options: { what: 'speed' | 'size'; value: number } }
	timecode: { options: { what: string } }
}

const way: CompanionInputFieldDropdown<'way'> = {
	id: 'way',
	type: 'dropdown',
	label: 'The key goes',
	default: 'down',
	choices: [
		{ id: 'down', label: 'Down' },
		{ id: 'up', label: 'Up' },
	],
	description: 'Put this on the press with Down and on the release with Up, so that flash and hold work',
}
const toggle: CompanionInputFieldDropdown<'what'> = {
	id: 'what',
	type: 'dropdown',
	label: 'What',
	default: 'toggle',
	choices: [
		{ id: 'toggle', label: 'On or off' },
		{ id: 'on', label: 'On' },
		{ id: 'off', label: 'Off' },
	],
}

export const PAD_KEYS = [
	{ id: 'store', label: 'Store' },
	{ id: 'edit', label: 'Edit' },
	{ id: 'delete', label: 'Delete' },
	...[...'0123456789'].map((digit) => ({ id: digit, label: digit })),
	{ id: '.', label: '.' },
	{ id: 'thru', label: 'Thru' },
	{ id: '+', label: '+' },
	{ id: '-', label: '-' },
	{ id: 'at', label: 'At' },
	{ id: 'full', label: 'Full' },
	{ id: 'group', label: 'Group' },
	{ id: 'back', label: 'Backspace' },
	{ id: 'clear', label: 'Clear' },
	{ id: 'enter', label: 'Enter' },
	{ id: 'blind', label: 'Blind' },
]
// A command and what goes with it
const TOOLS: Record<string, { name: string; command: string; args?: Record<string, unknown> }> = {
	undo: { name: 'Undo', command: 'undo' },
	redo: { name: 'Redo', command: 'redo' },
	highlight: { name: 'Highlight', command: 'highlight' },
	lowlight: { name: 'Dim the others', command: 'lowlight' },
	next: { name: 'Next fixture', command: 'step', args: { by: 1 } },
	previous: { name: 'Previous fixture', command: 'step', args: { by: -1 } },
	whole: { name: 'The whole selection again', command: 'step', args: { by: 0 } },
	clearAll: { name: 'Clear everything at once', command: 'clearAll' },
	effectOff: { name: 'Effects off', command: 'effectOff' },
	allOff: { name: 'All executors off', command: 'allOff' },
}
const PARKS = {
	all: 'Everything',
	dimmer: 'Dimmer',
	colour: 'Colour',
	position: 'Position',
	gobo: 'Gobo',
	beam: 'Beam',
}
const ATTRS = {
	dim: 'Dimmer',
	pan: 'Pan',
	tilt: 'Tilt',
	r: 'Red',
	g: 'Green',
	b: 'Blue',
	uv: 'UV',
	zoom: 'Zoom',
	focus: 'Focus',
	strobe: 'Strobe',
}
const TIMECODE = {
	play: 'Play its own clock',
	pause: 'Pause its own clock',
	playPause: 'Play or pause its own clock',
	arm: 'Arm or disarm',
	record: 'Record or stop',
}
const choices = (names: Record<string, string>) => Object.entries(names).map(([id, label]) => ({ id, label }))
const clamp = (value: number) => Math.min(100, Math.max(0, value))

export function actions(self: ConsoleInstance): CompanionActionDefinitions<ActionSchemas> {
	const { desk } = self
	const find = ({ where, number }: WhereOptions) => desk.executorId(where as Where, number)
	// Which one a key went down on. The page, or a preset's place, can be another one when it comes up.
	const down = new Map<string, { id: number; visit: number }>()
	function press(key: string, kind: string, id: number | undefined, isDown: boolean, more = {}): void {
		if (isDown) {
			if (id === undefined) return self.complain('There is no such preset')
			if (self.send({ type: 'tap', kind, id, down: true, ...more })) down.set(key, { id, visit: self.visit })
			return
		}
		const was = down.get(key)
		down.delete(key)
		if (was?.visit === self.visit) self.send({ type: 'tap', kind, id: was.id, down: false, ...more })
	}
	// Turning goes faster than the answers come, so it goes on from what was sent last
	const turned = new Map<string, { value: number; at: number }>()
	function turn(key: string, now: number, by: number): number {
		const last = turned.get(key)
		const value = clamp((last && Date.now() - last.at < 500 ? last.value : now) + by)
		turned.set(key, { value, at: Date.now() })
		return value
	}
	const wanted = (what: string, now: boolean) => (what === 'toggle' ? !now : what === 'on')

	return {
		executor_key: {
			name: 'Executor: press a button',
			description: 'While Store, Edit or Delete is lit, the executor is the target instead',
			options: [...whereFields(), numberField('button', 'Button', 1, 4), way],
			callback: ({ options, controlId }) => {
				const key = `${controlId} ${options.where} ${options.number} ${options.button}`
				press(key, 'executors', find(options), options.way === 'down', { button: options.button - 1 })
			},
		},
		executor_do: {
			name: 'Executor: go, back or off',
			description: 'Does this whatever its buttons are set up for',
			options: [
				...whereFields(),
				{
					id: 'what',
					type: 'dropdown',
					label: 'What',
					default: 'go',
					choices: choices({ go: 'Go', back: 'Go back', off: 'Off' }),
				},
			],
			callback: ({ options }) => {
				const exec = find(options)
				if (!desk.executors.get(exec)?.used) return self.complain(`Executor ${exec} is empty`)
				self.command(options.what, { exec })
			},
		},
		executor_cue: {
			name: 'Executor: go to a cue',
			options: [...whereFields(), numberField('cue', 'Cue', 1, 9999, 1, 0.1)],
			callback: ({ options }) => {
				const exec = find(options)
				const cue = desk.executors.get(exec)?.cues.indexOf(options.cue) ?? -1
				if (cue < 0) return self.complain(`Executor ${exec} has no cue ${options.cue}`)
				self.command('goto', { exec, cue })
			},
		},
		executor_fader: {
			name: 'Executor: put the fader somewhere',
			options: [...whereFields(false), numberField('value', 'Percent', 0, 100, 100)],
			callback: ({ options }) => {
				const exec = find(options)
				if (desk.executors.get(exec)?.fader === undefined) return self.complain(`Executor ${exec} has no fader`)
				turned.delete(`x${exec}`)
				self.command('fader', { exec, value: options.value })
			},
		},
		executor_fader_step: {
			name: 'Executor: move the fader a bit',
			description: 'For the dials of a Stream Deck +',
			options: [...whereFields(false), numberField('by', 'By, in percent', -100, 100, 2)],
			callback: ({ options }) => {
				const exec = find(options)
				const now = desk.executors.get(exec)
				if (now?.fader === undefined || !now.used) return self.complain(`Executor ${exec} is empty`)
				self.command('fader', { exec, value: turn(`x${exec}`, now.fader, options.by) })
			},
		},
		page: {
			name: 'Executors: page',
			options: [
				{
					id: 'what',
					type: 'dropdown',
					label: 'What',
					default: 'next',
					choices: choices({ next: 'Next page', previous: 'Previous page', to: 'Go to page' }),
				},
				{ ...numberField('page', 'Page', 1, 99), isVisibleExpression: '$(options:what) == "to"' },
			],
			callback: ({ options }) => {
				const now = desk.state.page
				self.command('page', { to: { next: now + 1, previous: now - 1, to: options.page }[options.what] - 1 })
			},
		},
		group: {
			name: 'Group: select',
			description: 'While Store, Edit or Delete is lit, the group is the target instead',
			options: [numberField('number', 'Group', 1, 9999)],
			callback: ({ options }) => void self.send({ type: 'tap', kind: 'groups', id: options.number }),
		},
		preset_key: {
			name: 'Look, preset, effect or fade time: press',
			description:
				'The number is the one that the screen shows on it. While Store, Edit or Delete is lit it is the target instead',
			options: [...presetFields(), way],
			callback: ({ options, controlId }) =>
				press(
					`${controlId} ${options.type} ${options.number}`,
					'presets',
					desk.presetId(options.type, options.number),
					options.way === 'down',
				),
		},
		pad: {
			name: 'Keypad: a key',
			description: 'Types on the command line of the console, in the window that was used last',
			options: [{ id: 'key', type: 'dropdown', label: 'Key', default: 'store', choices: PAD_KEYS }],
			callback: ({ options }) => void self.send({ type: 'key', key: options.key }),
		},
		tool: {
			name: 'Programming: highlight, next, undo and others',
			options: [
				{
					id: 'what',
					type: 'dropdown',
					label: 'What',
					default: 'highlight',
					choices: Object.entries(TOOLS).map(([id, { name }]) => ({ id, label: name })),
				},
			],
			callback: ({ options }) => {
				const tool = TOOLS[options.what]
				if (tool) self.command(tool.command, tool.args)
			},
		},
		park: {
			name: 'Park: hold fixtures as they are',
			description: 'Parked fixtures stay as they are, whatever plays, until they are let go of',
			options: [
				{
					id: 'what',
					type: 'dropdown',
					label: 'What',
					default: 'park',
					choices: choices({
						park: 'Park the selected fixtures',
						unpark: 'Unpark the selected fixtures',
						all: 'Unpark all fixtures',
					}),
				},
				{ id: 'type', type: 'dropdown', label: 'Which values', default: 'all', choices: choices(PARKS) },
			],
			callback: ({ options }) => {
				if (self.connected && desk.state.parked === undefined)
					return self.complain('This version of the console can not park. Get the latest')
				self.command(options.what === 'park' ? 'park' : 'unpark', {
					...(options.type === 'all' ? {} : { type: options.type }),
					...(options.what === 'all' ? { all: true } : {}),
				})
			},
		},
		value_step: {
			name: 'Selected fixtures: turn a value',
			description: 'For the dials of a Stream Deck +',
			options: [
				{ id: 'attr', type: 'dropdown', label: 'Value', default: 'dim', choices: choices(ATTRS) },
				numberField('by', 'By', -255, 255, 1, 0.1),
			],
			callback: ({ options }) => {
				if (!desk.state.selected) return self.complain('Select fixtures first')
				self.command('nudge', { attr: options.attr, by: options.by })
			},
		},
		master: {
			name: 'Master: put it somewhere',
			options: [numberField('value', 'Percent', 0, 100, 100)],
			callback: ({ options }) => {
				turned.delete('master')
				self.command('master', { value: options.value })
			},
		},
		master_step: {
			name: 'Master: move it a bit',
			options: [numberField('by', 'By, in percent', -100, 100, 2)],
			callback: ({ options }) => self.command('master', { value: turn('master', desk.state.master, options.by) }),
		},
		blackout: {
			name: 'Blackout',
			options: [toggle],
			callback: ({ options }) => self.command('blackout', { on: wanted(options.what, desk.state.blackout) }),
		},
		lock: {
			name: 'Lock the show',
			options: [toggle],
			callback: ({ options }) => self.command('lock', { on: wanted(options.what, desk.state.locked) }),
		},
		tap: { name: 'Tempo: tap', options: [], callback: () => self.command('tap') },
		bpm: {
			name: 'Tempo: set',
			options: [numberField('value', 'Beats per minute', 30, 240, 120)],
			callback: ({ options }) => self.command('bpm', { value: options.value }),
		},
		effects: {
			name: 'Speed or size of all effects',
			options: [
				{
					id: 'what',
					type: 'dropdown',
					label: 'What',
					default: 'speed',
					choices: choices({ speed: 'Speed (50 is normal)', size: 'Size (100 is normal)' }),
				},
				numberField('value', 'Fader', 0, 100, 50),
			],
			callback: ({ options }) =>
				self.command(options.what === 'speed' ? 'effectSpeed' : 'effectSize', { value: options.value }),
		},
		timecode: {
			name: 'Timecode',
			options: [{ id: 'what', type: 'dropdown', label: 'What', default: 'playPause', choices: choices(TIMECODE) }],
			callback: ({ options }) => {
				const { source, running, armed, recording } = desk.timecode
				if (options.what === 'record' && !recording && source === 'off')
					return self.complain('Choose where the timecode comes from first')
				if (options.what === 'record' && !recording && desk.state.locked) return self.complain('The show is locked')
				if (['play', 'pause', 'playPause'].includes(options.what) && source !== 'own')
					return self.complain('The timecode does not come from its own clock')
				if (options.what === 'arm') self.send({ type: 'timecode', do: 'arm', on: !armed })
				else if (options.what === 'record') self.send({ type: 'timecode', do: 'record', on: !recording })
				else
					self.send({
						type: 'timecode',
						do: options.what === 'playPause' ? (running ? 'pause' : 'play') : options.what,
					})
			},
		},
	}
}
