import type { CompanionVariableDefinitions } from '@companion-module/base'
import type ConsoleInstance from './main.js'

type Values = Record<string, string | number | boolean | undefined>

const TIMECODE: Record<string, string> = { off: 'Off', own: 'Its own clock', mtc: 'MTC', ltc: 'LTC' }

/** Every variable, as [id, name, value] */
export function variables(self: ConsoleInstance): [string, string, string | number | boolean][] {
	const { state, pad, timecode, executors, groups, presets } = self.desk
	const list: [string, string, string | number | boolean][] = [
		['show', 'The show', state.show],
		['line', 'Keypad: what is typed', pad.line],
		['message', 'Keypad: what the console says', self.message],
		['waiting', 'Keypad: store, edit or delete, while it waits for a target', pad.armed],
		['selection', 'The selected fixtures', state.selection],
		['selected', 'How many fixtures are selected', state.selected],
		['parked', 'How many fixtures are parked', state.parked ?? 0],
		['undo', 'What Undo takes back', state.undoText ?? ''],
		['redo', 'What Redo does again', state.redoText ?? ''],
		['page', 'Page of the executors', state.page],
		['pages', 'How many pages there are', state.pages],
		['master', 'Master, in percent', Math.round(state.master)],
		['blackout', 'Blackout', state.blackout],
		['blind', 'Blind', state.blind],
		['locked', 'The show is locked', state.locked],
		['bpm', 'Tempo, in beats per minute', Math.round(state.bpm)],
		['timecode', 'Timecode: where it comes from', TIMECODE[timecode.source] ?? timecode.source],
		['timecode_lock', 'Timecode: how it is received', timecode.lock],
	]
	for (const [id, x] of executors) {
		list.push(
			[`executor_${id}_name`, `Executor ${id}: name`, x.name],
			[`executor_${id}_on`, `Executor ${id}: on`, x.on],
			[`executor_${id}_cue`, `Executor ${id}: cue`, x.cue ? `${x.cue.no} ${x.cue.name}` : ''],
			[`executor_${id}_next`, `Executor ${id}: next cue`, x.next ? `${x.next.no} ${x.next.name}` : ''],
		)
		if (x.fader !== undefined) list.push([`executor_${id}_fader`, `Executor ${id}: fader`, x.text ?? ''])
	}
	for (const [id, group] of groups) list.push([`group_${id}_name`, `Group ${id}: name`, group.name])
	for (const p of presets.values())
		list.push([`${p.type}_${p.no}_name`, `${p.type[0]?.toUpperCase()}${p.type.slice(1)} ${p.no}: name`, p.name])
	return list
}

/** Sends only what is different, and the list of names only when there are others */
export class Variables {
	#names = ''
	#values: Values = {}

	update(self: ConsoleInstance): void {
		const all = variables(self)
		const names = all.map(([id]) => id).join()
		if (names !== this.#names) {
			this.#names = names
			this.#values = {}
			const definitions: CompanionVariableDefinitions = {}
			for (const [id, name] of all) definitions[id] = { name }
			self.setVariableDefinitions(definitions)
		}
		const news: Values = {}
		for (const [id, , value] of all) if (this.#values[id] !== value) news[id] = this.#values[id] = value
		if (Object.keys(news).length) self.setVariableValues(news)
	}
}
