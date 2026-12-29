// Companion's side of the module, without Companion, and a console that says what a test tells it to
import { once } from 'node:events'
import { WebSocketServer } from 'ws'
import ConsoleInstance from '../dist/main.js'

export const until = async (check, what = 'it') => {
	for (let i = 0; i < 200; i++) {
		const value = check()
		if (value) return value
		await new Promise((done) => setTimeout(done, 20))
	}
	throw new Error(`waited too long for ${what}`)
}

export async function companion(config, secrets = {}) {
	const got = { variables: {}, statuses: [], saved: [], definitions: 0, made: 0 }
	const handler = {
		_isInstanceContext: true,
		id: 'test',
		label: 'console',
		upgradeScripts: [],
		saveConfig: (config, secrets) => got.saved.push({ config, secrets }),
		updateStatus: (status, text) => got.statuses.push([status, text]),
		setActionDefinitions: (all) => (got.actions = all),
		setFeedbackDefinitions: (all) => (got.feedbacks = all),
		setPresetDefinitions: (structure, keys) => {
			got.made++
			Object.assign(got, { structure, keys })
		},
		setVariableDefinitions: (all) => {
			got.definitions++
			got.names = all
		},
		setVariableValues: (values) => Object.assign(got.variables, values),
		checkAllFeedbacks: () => {},
	}
	const module = new ConsoleInstance(handler)
	await module.init(config, true, secrets)
	return {
		got,
		module,
		status: () => got.statuses.at(-1),
		act: (actionId, options = {}, controlId = 'key') =>
			got.actions[actionId].callback({ id: 'a', controlId, actionId, options }, {}),
		see: (feedbackId, options = {}) =>
			got.feedbacks[feedbackId].callback({ id: 'f', controlId: 'key', feedbackId, options }, {}),
	}
}

export const executor = (more = {}) => ({
	name: '',
	used: false,
	kind: 'cues',
	on: false,
	locked: false,
	cue: null,
	next: null,
	cues: [],
	buttons: ['Go', 'Off', 'Flash while held'],
	fader: 100,
	text: '100 %',
	...more,
})
export const show = () => ({
	type: 'desk',
	full: true,
	state: {
		version: 1,
		show: 'Test',
		master: 100,
		page: 1,
		pages: 2,
		faders: 8,
		keys: 16,
		selected: 0,
		blackout: false,
	},
	pad: { screen: true, armed: '', line: '', text: '', bad: false, asks: '' },
	timecode: { source: 'off', armed: true, recording: false, running: false, lock: 'none' },
	executors: {
		1: executor({ name: 'Front', used: true, cues: [1, 2.5], next: { no: 1, name: 'Warm' }, fader: 80, text: '80 %' }),
		2: executor(),
		9: executor({ name: 'Page two', used: true, cues: [1] }),
		101: executor({ name: 'Hit', used: true, cues: [1], buttons: ['Flash while held'], fader: undefined }),
	},
	groups: { 3: { name: 'Spots', count: 4, on: false } },
	presets: {
		17: { type: 'colour', no: 1, name: 'Blue', on: false, used: false, how: 'select', colour: '#0028ff' },
		30: { type: 'effect', no: 1, name: 'Wave', on: false, used: false, how: 'toggle' },
	},
})

export async function fakeConsole(answer = () => {}, port = 0) {
	const server = new WebSocketServer({ port, host: '127.0.0.1' })
	await once(server, 'listening')
	const got = []
	const sockets = []
	const say = (message) => sockets.at(-1).send(JSON.stringify(message))
	server.on('connection', (socket, request) => {
		sockets.push(socket)
		if (request.headers.origin) got.push({ type: 'origin' }) // the console takes that for a web page
		socket.on('message', (data) => {
			const message = JSON.parse(data)
			if (message.type !== 'here') got.push(message)
			answer(message, say)
		})
	})
	return {
		server,
		got,
		say,
		sockets,
		port: server.address().port,
		close: () => {
			for (const socket of sockets) socket.terminate()
			return new Promise((done) => server.close(done))
		},
	}
}
/** One that knows the code 123456 and the key it gave for it */
export const friendly = (message, say) => {
	if (message.type === 'pair') {
		if (message.code !== '123456') return say({ type: 'refused', why: 'code' })
		say({ type: 'welcome', level: 'full', name: 'Companion', token: 'secret' })
		say(show())
	} else if (message.type === 'hello') {
		if (message.token !== 'secret') return say({ type: 'refused', why: 'token' })
		say({ type: 'welcome', level: 'full', name: 'Companion' })
		say(show())
	}
}
