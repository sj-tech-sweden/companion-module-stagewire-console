// Settings that actions and feedbacks share

import type { CompanionInputFieldDropdown, CompanionInputFieldNumber } from '@companion-module/base'

export type WhereOptions = { where: string; number: number }

export const PRESET_TYPES = [
	{ id: 'look', label: 'Look' },
	{ id: 'dimmer', label: 'Dimmer' },
	{ id: 'colour', label: 'Colour' },
	{ id: 'position', label: 'Position' },
	{ id: 'gobo', label: 'Gobo' },
	{ id: 'beam', label: 'Beam' },
	{ id: 'effect', label: 'Effect' },
	{ id: 'time', label: 'Fade time' },
]

export const numberField = <T extends string>(
	id: T,
	label: string,
	min: number,
	max: number,
	value = 1,
	step = 1,
): CompanionInputFieldNumber<T> => ({ id, type: 'number', label, min, max, default: value, step })

export const whereFields = (
	keys = true,
): [CompanionInputFieldDropdown<'where'>, CompanionInputFieldNumber<'number'>] => [
	{
		id: 'where',
		type: 'dropdown',
		label: 'Which executor',
		default: 'number',
		choices: [
			{ id: 'number', label: 'By its number' },
			{ id: 'fader', label: 'By its place on the page, with a fader (1 to 8)' },
			...(keys ? [{ id: 'button', label: 'By its place on the page, only a button (1 to 16)' }] : []),
		],
	},
	numberField('number', 'Number', 1, 9999),
]

export const presetFields = (): [CompanionInputFieldDropdown<'type'>, CompanionInputFieldNumber<'number'>] => [
	{ id: 'type', type: 'dropdown', label: 'Kind', default: 'colour', choices: PRESET_TYPES },
	numberField('number', 'Number', 1, 9999),
]
