import type {
	CompanionPresetDefinition,
	CompanionPresetDefinitions,
	CompanionPresetSection,
} from '@companion-module/base'
import type { ConsoleTypes } from './main.js'
import type { Desk } from './desk.js'
import { PRESET_TYPES } from './fields.js'
import { BLACK, BLUE, EMPTY, GREEN, ORANGE, RED, WHITE, YELLOW } from './colours.js'

type Key = CompanionPresetDefinition<ConsoleTypes>
type Down = Key['steps'][number]['down']
type Feedbacks = Key['feedbacks']

function key(
	name: string,
	text: string,
	down: Down,
	more: { up?: Down; feedbacks?: Feedbacks; bgcolor?: number; size?: number | 'auto'; left?: Down; right?: Down } = {},
): Key {
	const { up = [], feedbacks = [], bgcolor = EMPTY, size = 'auto', left, right } = more
	return {
		type: 'simple',
		name,
		style: { text, size, color: WHITE, bgcolor, show_topbar: false },
		steps: [{ down, up, ...(left && right ? { rotate_left: left, rotate_right: right } : {}) }],
		feedbacks,
	}
}
const lit = (what: string, bgcolor = YELLOW, color = BLACK): Feedbacks => [
	{ feedbackId: 'state', options: { what }, style: { bgcolor, color } },
]
const pad = (id: string): Down => [{ actionId: 'pad', options: { key: id } }]
const tool = (what: string): Down => [{ actionId: 'tool', options: { what } }]
const park = (what: 'park' | 'unpark' | 'all'): Down => [{ actionId: 'park', options: { what, type: 'all' } }]
const display = (what: string): Feedbacks => [{ feedbackId: 'display', options: { what } }]
const armed = (what: string, bgcolor: number): Feedbacks => [
	{ feedbackId: 'armed', options: { what }, style: { bgcolor, color: BLACK } },
]

// In the order of a Stream Deck XL, row by row, so they can be dragged in one after the other
const KEYPAD: [string, string, string, Down, number?, Feedbacks?][] = [
	['store', 'Store', 'Store', pad('store'), EMPTY, armed('store', ORANGE)],
	['7', '7', '7', pad('7')],
	['8', '8', '8', pad('8')],
	['9', '9', '9', pad('9')],
	['thru', 'Thru', 'Thru', pad('thru'), BLUE],
	['group', 'Group', 'Group', pad('group'), BLUE],
	['highlight', 'Highlight', 'High-\nlight', tool('highlight'), EMPTY, lit('highlight')],
	['line', 'What is typed. Press it for a backspace', '', pad('back'), BLACK, display('line')],

	['edit', 'Edit', 'Edit', pad('edit'), EMPTY, armed('edit', YELLOW)],
	['4', '4', '4', pad('4')],
	['5', '5', '5', pad('5')],
	['6', '6', '6', pad('6')],
	['plus', 'Plus', '+', pad('+'), BLUE],
	['at', 'At', 'At', pad('at'), BLUE],
	['lowlight', 'Dim the others', 'Dim\nothers', tool('lowlight'), EMPTY, lit('lowlight')],
	['message', 'What the console says', '', [], BLACK, display('message')],

	['delete', 'Delete', 'Delete', pad('delete'), EMPTY, armed('delete', RED)],
	['1', '1', '1', pad('1')],
	['2', '2', '2', pad('2')],
	['3', '3', '3', pad('3')],
	['minus', 'Minus', '-', pad('-'), BLUE],
	['full', 'Full', 'Full', pad('full'), BLUE],
	['previous', 'Previous fixture', 'Prev', tool('previous')],
	['next', 'Next fixture', 'Next', tool('next')],

	['clear', 'Clear', 'Clear', pad('clear'), EMPTY, lit('values', RED, WHITE)],
	['0', '0', '0', pad('0')],
	['dot', 'Point', '.', pad('.')],
	['back', 'Backspace', '⌫', pad('back')],
	['undo', 'Undo', 'Undo', tool('undo')],
	['blind', 'Blind', 'Blind', pad('blind'), EMPTY, lit('blind')],
	['whole', 'The whole selection again', 'All of\nthem', tool('whole'), EMPTY, lit('stepping')],
	['enter', 'Enter', 'Enter', pad('enter'), GREEN],
]

/** Ready-made keys. What they show follows the show, so they fit another one too. */
export function presets(desk: Desk): {
	structure: CompanionPresetSection<ConsoleTypes>[]
	keys: CompanionPresetDefinitions<ConsoleTypes>
} {
	const keys: CompanionPresetDefinitions<ConsoleTypes> = {}
	const add = (id: string, what: Key) => {
		keys[id] = what
		return id
	}
	const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1)
	const executor = (where: string, number: number, button = 1) => {
		const options = { where, number, button }
		const what =
			where === 'number'
				? `Executor ${number}`
				: where === 'fader'
					? `Fader ${number} on the page`
					: `Button ${number} on the page`
		return add(
			`executor_${where}_${number}_${button}`,
			key(
				button > 1 ? `${what}, button ${button}` : what,
				`${number}`,
				[{ actionId: 'executor_key', options: { ...options, way: 'down' } }],
				{
					up: [{ actionId: 'executor_key', options: { ...options, way: 'up' } }],
					feedbacks: [{ feedbackId: 'executor_look', options }],
				},
			),
		)
	}
	const dial = (number: number) => {
		const which = { where: 'fader', number }
		return add(
			`dial_${number}`,
			key(
				`Dial for fader ${number} on the page. Press it for its first button`,
				`${number}`,
				[{ actionId: 'executor_key', options: { ...which, button: 1, way: 'down' } }],
				{
					up: [{ actionId: 'executor_key', options: { ...which, button: 1, way: 'up' } }],
					left: [{ actionId: 'executor_fader_step', options: { ...which, by: -2 } }],
					right: [{ actionId: 'executor_fader_step', options: { ...which, by: 2 } }],
					feedbacks: [{ feedbackId: 'executor_level', options: which }],
				},
			),
		)
	}
	const pool = (type: string, number: number, label: string) => {
		const options = { type, number }
		return add(
			`${type}_${number}`,
			key(
				`${label} ${number}`,
				`${label} ${number}`,
				[{ actionId: 'preset_key', options: { ...options, way: 'down' } }],
				{
					up: [{ actionId: 'preset_key', options: { ...options, way: 'up' } }],
					feedbacks: [{ feedbackId: 'preset_look', options }],
				},
			),
		)
	}
	const count = (type: string) => [...desk.presets.values()].filter((p) => p.type === type).length
	const page = (what: 'next' | 'previous', text: string) =>
		key(`${what === 'next' ? 'Next' : 'Previous'} page`, text, [{ actionId: 'page', options: { what, page: 1 } }])
	const group = (id: string, name: string, list: string[], description?: string) => ({
		id,
		name,
		type: 'simple' as const,
		presets: list,
		...(description ? { description } : {}),
	})

	const structure: CompanionPresetSection<ConsoleTypes>[] = [
		{
			id: 'keypad',
			name: 'Keypad for programming',
			description:
				'Four rows of eight, in the order of a Stream Deck XL. The console has to be open on its own computer.',
			definitions: KEYPAD.map(([id, name, text, down, bgcolor, feedbacks]) =>
				add(`pad_${id}`, key(name, text, down, { bgcolor, feedbacks, size: text.length === 1 ? 44 : 'auto' })),
			),
		},
		{
			id: 'park',
			name: 'Park',
			description: 'Parked fixtures stay as they are, whatever plays. Park lights up while something is parked.',
			definitions: [
				add('park', key('Park the selected fixtures', 'Park', park('park'), { feedbacks: lit('parked') })),
				add('unpark', key('Unpark the selected fixtures', 'Unpark', park('unpark'))),
				add('unpark_all', key('Unpark all fixtures', 'Unpark\nall', park('all'))),
			],
		},
		{
			id: 'executors',
			name: 'Executors',
			definitions: [
				group(
					'page_faders',
					'With a fader, on the page that is shown',
					range(desk.state.faders).map((n) => executor('fader', n)),
					'The first button of each. They follow the page.',
				),
				group(
					'page_buttons',
					'Only a button, on the page that is shown',
					range(desk.state.keys).map((n) => executor('button', n)),
				),
				group(
					'page_flash',
					'The third button, usually flash',
					range(desk.state.faders).map((n) => executor('fader', n, 3)),
				),
				group('dials', 'Dials of a Stream Deck +', range(desk.state.faders).map(dial)),
				group('pages', 'Pages', [
					add('page_previous', page('previous', 'Page\n-')),
					add('page_now', key('The page', '', [], { bgcolor: BLACK, feedbacks: display('page') })),
					add('page_next', page('next', 'Page\n+')),
				]),
				group(
					'fixed',
					'By number, whatever the page',
					[...desk.executors].filter(([, x]) => x.used).map(([id]) => executor('number', id)),
				),
			],
		},
		{
			id: 'groups',
			name: 'Groups',
			definitions: [...desk.groups.keys()].map((number) =>
				add(
					`group_${number}`,
					key(`Group ${number}`, `Group ${number}`, [{ actionId: 'group', options: { number } }], {
						feedbacks: [{ feedbackId: 'group_look', options: { number } }],
					}),
				),
			),
		},
		{
			id: 'presets',
			name: 'Looks, presets, effects and fade times',
			definitions: PRESET_TYPES.filter(({ id }) => count(id)).map(({ id, label }) =>
				group(
					id,
					label,
					range(count(id)).map((n) => pool(id, n, label)),
				),
			),
		},
		{
			id: 'show',
			name: 'Master, tempo and the show',
			definitions: [
				add(
					'blackout',
					key('Blackout', 'Black-\nout', [{ actionId: 'blackout', options: { what: 'toggle' } }], {
						feedbacks: lit('blackout', RED, WHITE),
					}),
				),
				add(
					'master',
					key('Master, as a dial. Press it for full', '', [{ actionId: 'master', options: { value: 100 } }], {
						left: [{ actionId: 'master_step', options: { by: -2 } }],
						right: [{ actionId: 'master_step', options: { by: 2 } }],
						bgcolor: BLACK,
						feedbacks: display('master'),
					}),
				),
				add('tap', key('Tap tempo', '', [{ actionId: 'tap', options: {} }], { feedbacks: display('bpm') })),
				add('redo', key('Redo, after Undo', 'Redo', tool('redo'))),
				add('all_off', key('All executors off', 'All off', tool('allOff'))),
				add('effects_off', key('Effects off', 'Effects\noff', tool('effectOff'))),
				add('lock', key('Lock the show. Hold it to unlock', 'Lock', [], { feedbacks: lit('locked', ORANGE) })),
				add('selection', key('What is selected', '', [], { bgcolor: BLACK, feedbacks: display('selection') })),
				add(
					'timecode_play',
					key(
						'Timecode: play or pause its own clock',
						'TC\nplay',
						[{ actionId: 'timecode', options: { what: 'playPause' } }],
						{ feedbacks: lit('running', GREEN) },
					),
				),
				add(
					'timecode_arm',
					key('Timecode: arm or disarm', 'TC\narm', [{ actionId: 'timecode', options: { what: 'arm' } }], {
						feedbacks: lit('armed'),
					}),
				),
				add(
					'timecode_record',
					key('Timecode: record', 'TC\nrec', [{ actionId: 'timecode', options: { what: 'record' } }], {
						feedbacks: lit('recording', RED, WHITE),
					}),
				),
			],
		},
	]
	// As on the screen: a tap locks, and unlocking takes a second
	const lock = keys.lock
	if (lock)
		lock.steps = [
			{
				down: [],
				up: [{ actionId: 'lock', options: { what: 'on' } }],
				1000: { options: { runWhileHeld: true }, actions: [{ actionId: 'lock', options: { what: 'off' } }] },
			},
		]
	return { structure, keys }
}
