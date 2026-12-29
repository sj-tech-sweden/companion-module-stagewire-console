import assert from 'node:assert/strict'
import test from 'node:test'
import { companion, fakeConsole, friendly, until } from './fakes.js'

const at = (console, code = '') => ({ host: '127.0.0.1', port: console.port, code })
async function setup(t, answer = friendly) {
	const console = await fakeConsole(answer)
	const c = await companion(at(console, '123 456'))
	t.after(async () => {
		await c.module.destroy()
		await console.close()
	})
	await until(() => c.got.variables.show === 'Test', 'the show')
	console.got.length = 0
	const sent = async (what) => {
		await until(() => console.got.length, what)
		return console.got.splice(0).map(({ n, ...message }) => message)
	}
	return { ...c, console, sent }
}

test('a code gets it in once, and after that it has a key', async (t) => {
	const { got, status } = await setup(t)
	assert.equal(status()[0], 'ok')
	assert.deepEqual(got.saved, [
		{ config: { host: '127.0.0.1', port: got.saved[0].config.port, code: '' }, secrets: { token: 'secret' } },
	])
})

test('it comes back by itself with the key', async (t) => {
	let console = await fakeConsole(friendly)
	const c = await companion(at(console), { token: 'secret' })
	t.after(() => c.module.destroy())
	await until(() => c.module.connected)
	assert.deepEqual(console.got[0], { type: 'hello', token: 'secret', feed: 'desk' })
	const { port } = console
	await console.close()
	await until(() => c.status()[0] === 'connection_failure')
	assert.equal(c.see('display', { what: 'line' }).text, 'No console')
	// a press while it is gone is not kept for later
	c.act('tool', { what: 'undo' })
	console = await fakeConsole(friendly, port)
	t.after(() => console.close())
	await until(() => c.module.connected)
	assert.deepEqual(
		console.got.map((m) => m.type),
		['hello'],
	)
})

test('a wrong code is tried once, so it does not use up the tries of the console', async (t) => {
	const console = await fakeConsole(friendly)
	const c = await companion(at(console, '999999'))
	t.after(async () => {
		await c.module.destroy()
		await console.close()
	})
	await until(() => c.status()[0] === 'authentication_failure')
	assert.match(c.status()[1], /not the code/)
	assert.equal(c.got.saved[0].config.code, '')
	await new Promise((done) => setTimeout(done, 1200))
	assert.equal(console.got.length, 1)
})

test('without a code or a key it asks for one, and an old console is told apart', async (t) => {
	const none = await companion({ host: '127.0.0.1', port: 1, code: '' })
	assert.equal(none.status()[0], 'authentication_failure')
	await none.module.destroy()
	const console = await fakeConsole((message, say) => {
		say({ type: 'welcome', level: 'full', token: 'x' })
		say({ type: 'snapshot', state: {} })
	})
	const c = await companion(at(console, '123456'))
	t.after(async () => {
		await c.module.destroy()
		await console.close()
	})
	await until(() => c.status()[0] === 'unknown_error')
	assert.match(c.status()[1], /too old/)
})

test('keys show the show and follow it', async (t) => {
	const { see, console, got } = await setup(t)
	const front = { where: 'fader', number: 1, button: 1 }
	assert.equal(see('executor_look', front).text, 'Front\n1 Warm')
	assert.equal(see('group_look', { number: 3 }).text, 'Spots')
	assert.equal(see('preset_look', { type: 'colour', number: 1 }).bgcolor, 0x0028ff)
	assert.equal(got.variables.executor_1_fader, '80 %')
	const made = got.made
	console.say({
		type: 'desk',
		state: { page: 2 },
		groups: { 3: { name: 'Movers', count: 4, on: true } },
		presets: { 17: null },
		pad: { armed: 'store', text: 'Store: tap an executor' },
	})
	await until(() => got.variables.page === 2)
	assert.equal(see('executor_look', front).text, 'Page two')
	assert.equal(see('group_on', { number: 3 }), true)
	assert.equal(got.variables.group_3_name, 'Movers')
	assert.equal(see('preset_look', { type: 'colour', number: 1 }).text, '')
	assert.equal(see('armed', { what: 'store' }), true)
	assert.equal(see('armed', { what: 'edit' }), false)
	assert.equal(see('display', { what: 'message' }).text, 'Store: tap an executor')
	assert.equal(got.made, made + 1) // one colour less in the list
	console.say({ type: 'desk', state: { master: 50 } })
	await until(() => got.variables.master === 50)
	assert.equal(got.made, made + 1)
})

test('a key that comes up lets go of what it went down on, also on another page', async (t) => {
	const { act, console, sent, got } = await setup(t)
	const key = { where: 'fader', number: 1, button: 3 }
	act('executor_key', { ...key, way: 'down' })
	assert.deepEqual(await sent(), [{ type: 'tap', kind: 'executors', id: 1, down: true, button: 2 }])
	console.say({ type: 'desk', state: { page: 2 } })
	await until(() => got.variables.page === 2)
	act('executor_key', { ...key, way: 'up' })
	assert.deepEqual(await sent(), [{ type: 'tap', kind: 'executors', id: 1, down: false, button: 2 }])
	act('executor_key', { ...key, way: 'up' })
	act('executor_key', { ...key, way: 'down' })
	assert.deepEqual(await sent(), [{ type: 'tap', kind: 'executors', id: 9, down: true, button: 2 }])
})

test('actions become commands of the console', async (t) => {
	const { act, sent } = await setup(t)
	const one = { where: 'number', number: 1 }
	const cases = [
		['executor_do', { ...one, what: 'back' }, { type: 'command', command: 'back', args: { exec: 1 } }],
		['executor_cue', { ...one, cue: 2.5 }, { type: 'command', command: 'goto', args: { exec: 1, cue: 1 } }],
		['executor_fader', { ...one, value: 30 }, { type: 'command', command: 'fader', args: { exec: 1, value: 30 } }],
		['page', { what: 'next', page: 1 }, { type: 'command', command: 'page', args: { to: 1 } }],
		['page', { what: 'to', page: 2 }, { type: 'command', command: 'page', args: { to: 1 } }],
		['group', { number: 3 }, { type: 'tap', kind: 'groups', id: 3 }],
		['preset_key', { type: 'effect', number: 1, way: 'down' }, { type: 'tap', kind: 'presets', id: 30, down: true }],
		['pad', { key: 'thru' }, { type: 'key', key: 'thru' }],
		['tool', { what: 'whole' }, { type: 'command', command: 'step', args: { by: 0 } }],
		['blackout', { what: 'toggle' }, { type: 'command', command: 'blackout', args: { on: true } }],
		['lock', { what: 'off' }, { type: 'command', command: 'lock', args: { on: false } }],
		['timecode', { what: 'playPause' }, { type: 'timecode', do: 'play' }],
	]
	for (const [action, options, message] of cases) {
		act(action, options)
		assert.deepEqual(await sent(action), [message])
	}
})

test('a dial that turns fast does not lose steps', async (t) => {
	const { act, sent } = await setup(t)
	for (let i = 0; i < 5; i++) act('executor_fader_step', { where: 'number', number: 1, by: 2 })
	await new Promise((done) => setTimeout(done, 50))
	assert.deepEqual(
		(await sent()).map((m) => m.args.value),
		[82, 84, 86, 88, 90],
	)
})

test('what could not be done is said for a moment', async (t) => {
	const { act, console, see, got } = await setup(t)
	act('executor_do', { where: 'number', number: 2, what: 'go' })
	assert.deepEqual(see('display', { what: 'message' }).text, 'Executor 2 is empty')
	console.say({ type: 'ack', n: 1, problem: 'The show is locked' })
	await until(() => got.variables.message === 'The show is locked')
	await until(() => got.variables.message === '' || undefined, 'the message to go').catch(() => {})
	await new Promise((done) => setTimeout(done, 1500))
	assert.equal(got.variables.message, '')
})

test('every ready-made key uses actions, feedbacks and settings that are there', async (t) => {
	const { got, see } = await setup(t)
	const listed = got.structure.flatMap(({ definitions }) =>
		definitions.flatMap((d) => (typeof d === 'string' ? [d] : d.presets)),
	)
	assert.deepEqual([...listed].sort(), Object.keys(got.keys).sort())
	assert.equal(got.structure[0].definitions.length, 32)
	for (const [id, key] of Object.entries(got.keys)) {
		for (const step of key.steps) {
			for (const list of Object.values(step)) {
				for (const { actionId, options } of Array.isArray(list) ? list : list.actions) {
					check(id, got.actions[actionId], options)
				}
			}
		}
		for (const { feedbackId, options } of key.feedbacks) {
			check(id, got.feedbacks[feedbackId], options)
			see(feedbackId, options)
		}
	}
	function check(id, definition, options) {
		assert.ok(definition, id)
		assert.deepEqual(Object.keys(options).sort(), definition.options.map((o) => o.id).sort(), id)
		for (const field of definition.options) {
			const value = options[field.id]
			if (field.type === 'dropdown')
				assert.ok(
					field.choices.some((c) => c.id === value),
					`${id}: ${field.id} ${value}`,
				)
			if (field.type === 'number') assert.ok(value >= field.min && value <= field.max, `${id}: ${field.id} ${value}`)
		}
	}
})
