import WebSocket from 'ws'
import type { News } from './desk.js'

const SILENT = 4000 // ms without a word. The console says something every second
const AGAIN = [500, 1000, 2000, 5000] // ms before the next try
const ANSWER = 5000 // ms to open and to be let in
const OUTDATED = 30000 // ms before it looks whether the console was updated
const CLOSED = 'The console does not let other devices in. Switch it on under Other devices'

const LOST = 'The connection went before the console answered. Ask it for a new code'

export type Access = { host: string; port: number; code: string; token: string }
export type Problem = 'lost' | 'code' | 'old' | 'closed'
export type Events = {
	/** Let in. There is a token the first time: the key for the next times */
	welcome(level: string, token?: string): void
	desk(news: News): void
	/** The answer to a command that could not be done */
	refused(text: string): void
	/** lost: it tries again. code: it needs a new code. old: the console is too old. closed: other devices are not allowed */
	problem(what: Problem, text: string): void
}

const WHY: Record<string, string> = {
	code: 'That is not the code. Ask the console for it again',
	late: 'The code is too old. Ask the console for a new one',
	token: 'The console does not know this connection. Ask it for a new code',
	removed: 'This connection was removed in the console. Ask it for a new code',
}

// What went wrong with the network, in words that say what to look at
function plain({ code, message }: NodeJS.ErrnoException, { host, port }: Access): string {
	if (code === 'ECONNREFUSED')
		return `Nothing answers at ${host}, port ${port}. Is the console open, and Other devices on?`
	if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return `There is no computer called ${host}`
	if (code === 'ETIMEDOUT' || code === 'EHOSTUNREACH' || code === 'ENETUNREACH' || /timed out/.test(message))
		return `${host} can't be reached. Is it on the same network?`
	return message
}

/** The way to the console. It comes back by itself, and never sends anything late: a press that can't be sent is gone. */
export class Connection {
	#access: Access
	#events: Events
	#socket: WebSocket | undefined
	#in = false
	#sent = false // the code is on its way and there is no answer yet
	#ended = false
	#tries = 0
	#count = 0
	#heard = 0
	#timer: NodeJS.Timeout | undefined
	#beat: NodeJS.Timeout

	constructor(access: Access, events: Events) {
		this.#access = { ...access }
		this.#events = events
		this.#beat = setInterval(() => this.#alive(), 1000)
		this.#open()
	}

	get ready(): boolean {
		return this.#in
	}

	/** Gives false when the console is not there */
	send(message: Record<string, unknown>): boolean {
		if (!this.#in || this.#socket?.readyState !== WebSocket.OPEN) return false
		this.#socket.send(JSON.stringify({ n: ++this.#count, ...message }))
		return true
	}

	end(): void {
		this.#ended = true
		clearInterval(this.#beat)
		clearTimeout(this.#timer)
		this.#drop()
	}

	#drop(): void {
		const socket = this.#socket
		this.#socket = undefined
		this.#in = false
		if (!socket) return
		socket.removeAllListeners()
		socket.on('error', () => {}) // closing one that is not open yet gives one more
		if (socket.readyState === WebSocket.OPEN) socket.close()
		else socket.terminate()
	}

	#later(what: Problem, text: string, wait = AGAIN[Math.min(this.#tries++, AGAIN.length - 1)]): void {
		this.#drop()
		if (this.#ended) return
		// The console may have used the code up before the connection went, so it is not sent again
		if (this.#sent) {
			this.#sent = false
			this.#access.code = ''
			this.#events.problem('code', LOST)
			if (this.#access.token) this.#open()
			return
		}
		this.#events.problem(what, text)
		clearTimeout(this.#timer)
		this.#timer = setTimeout(() => this.#open(), wait)
	}

	#open(): void {
		const { host, port, code, token } = this.#access
		if (!code && !token) return this.#events.problem('code', 'Type the code that the console shows under Other devices')
		let socket: WebSocket
		try {
			const address = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
			socket = new WebSocket(`ws://${address}:${port}/`, { handshakeTimeout: ANSWER })
		} catch {
			return this.#events.problem('lost', `${host} is not an address`)
		}
		this.#socket = socket
		this.#heard = Date.now()
		socket.on('open', () => {
			this.#heard = Date.now()
			this.#sent = !!code
			socket.send(
				JSON.stringify(
					code ? { type: 'pair', code, name: 'Companion', feed: 'desk' } : { type: 'hello', token, feed: 'desk' },
				),
			)
		})
		socket.on('message', (data: Buffer) => {
			this.#heard = Date.now()
			let message: any
			try {
				message = JSON.parse(data.toString())
			} catch {
				return
			}
			this.#got(message)
		})
		socket.on('unexpected-response', () => this.#later('closed', CLOSED))
		socket.on('error', (error: Error) => this.#later('lost', plain(error, this.#access)))
		// It opens the door and shuts it at once when other devices are not allowed
		socket.on('close', (why: number) => {
			if (this.#in) return this.#later('lost', 'The console is gone')
			if (why !== 1006) this.#sent = false // shut in the ordinary way: it did not look at the code
			this.#later('closed', CLOSED)
		})
	}

	#got(message: any): void {
		switch (message.type) {
			case 'welcome':
				this.#in = true
				this.#sent = false
				this.#tries = 0
				if (message.token) this.#access.token = message.token
				this.#access.code = '' // it works once
				this.#events.welcome(message.level, message.token)
				return
			case 'desk': {
				const { type: _, ...news } = message
				this.#events.desk(news)
				return
			}
			case 'ack':
				if (message.problem) this.#events.refused(String(message.problem))
				return
			case 'say':
				this.#events.refused(String(message.text))
				return
			case 'snapshot': // it doesn't know what we asked for
				this.#sent = false
				return this.#later(
					'old',
					'This version of StageWire Console is too old for Companion. Get the latest',
					OUTDATED,
				)
			case 'refused': {
				// A wrong code is not tried again: after a few times the console would throw the right one away
				const { code, token } = this.#access
				this.#sent = false
				if (code) this.#access.code = ''
				else this.#access.token = ''
				this.#drop()
				const text = WHY[message.why] ?? 'The console said no'
				this.#events.problem('code', text)
				if (code && token) this.#open() // an old key may still be good
				return
			}
		}
	}

	#alive(): void {
		if (!this.#socket) return
		if (this.#socket.readyState === WebSocket.OPEN && Date.now() - this.#heard > SILENT)
			return this.#later('lost', 'The console does not answer')
		if (this.#in) this.send({ type: 'here' })
	}
}
