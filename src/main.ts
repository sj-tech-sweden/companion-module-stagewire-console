import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { actions, type ActionSchemas } from './actions.js'
import { Connection, type Problem } from './connection.js'
import { Desk, type News } from './desk.js'
import { feedbacks, type FeedbackSchemas } from './feedbacks.js'
import { presets } from './presets.js'
import { Variables } from './variables.js'

export type Config = { host: string; port: number; code: string }
export type Secrets = { token: string }
export type ConsoleTypes = {
	config: Config
	secrets: Secrets
	actions: ActionSchemas
	feedbacks: FeedbackSchemas
	variables: Record<string, string | number | boolean | undefined>
}

const SAID = 4000 // ms that an answer stands

const STATUS: Record<Problem, InstanceStatus> = {
	lost: InstanceStatus.ConnectionFailure,
	closed: InstanceStatus.ConnectionFailure,
	code: InstanceStatus.AuthenticationFailure,
	old: InstanceStatus.UnknownError,
}

export const UpgradeScripts = []

export default class ConsoleInstance extends InstanceBase<ConsoleTypes> {
	desk = new Desk()
	#config: Config = { host: '127.0.0.1', port: 7790, code: '' }
	#token = ''
	#connection: Connection | undefined
	#variables = new Variables()
	#keys = '' // what the ready-made keys were made from
	#said = '' // the last answer of the console to one of our keys, for a moment
	#quiet: NodeJS.Timeout | undefined
	visit = 0 // goes up each time it is let in. What a key held before that, the console let go of

	async init(config: Config, _first: boolean, secrets: Secrets): Promise<void> {
		this.#define()
		await this.configUpdated(config, secrets)
	}
	async destroy(): Promise<void> {
		clearTimeout(this.#quiet)
		this.#connection?.end()
	}

	async configUpdated(config: Config, secrets: Secrets): Promise<void> {
		this.#connection?.end()
		this.#config = {
			host: (config.host || '127.0.0.1').trim(),
			port: Number(config.port) || 7790,
			code: String(config.code ?? ''),
		}
		this.#token = secrets?.token ?? ''
		this.updateStatus(InstanceStatus.Connecting)
		this.#connection = new Connection(
			{
				host: this.#config.host,
				port: this.#config.port,
				code: this.#config.code.replace(/\D/g, ''),
				token: this.#token,
			},
			{
				welcome: (level, token) => {
					this.visit++
					// The code is used up. From now on there is a key
					if (token) this.#token = token
					if (token || this.#config.code) this.#save()
					this.updateStatus(InstanceStatus.Ok, level === 'playback' ? 'Playback only' : null)
				},
				desk: (news) => this.#take(news),
				refused: (text) => this.complain(text),
				problem: (what, text) => {
					if (what === 'code' && this.#config.code) this.#save()
					this.updateStatus(STATUS[what], text)
					this.#show()
				},
			},
		)
		this.#show()
	}
	#save(): void {
		this.#config = { ...this.#config, code: '' }
		this.saveConfig(this.#config, { token: this.#token })
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return [
			{
				id: 'help',
				type: 'static-text',
				label: 'How to connect',
				width: 12,
				value:
					'In StageWire Console, open the menu, choose <b>Other devices</b> and switch on <b>Allow other devices</b>. If Companion runs on the same computer, choose <b>Only this computer</b>. Then press <b>Add a device</b> and type the code here.',
			},
			{ id: 'host', type: 'textinput', label: 'Address of the console', width: 6, default: '127.0.0.1', minLength: 1 },
			{ id: 'port', type: 'number', label: 'Port', width: 3, default: 7790, min: 1, max: 65535 },
			{
				id: 'code',
				type: 'textinput',
				label: 'Code',
				width: 3,
				default: '',
				description: 'Only the first time. It disappears when it is used',
			},
		]
	}

	get connected(): boolean {
		return !!this.#connection?.ready
	}
	send(message: Record<string, unknown>): boolean {
		return this.#connection?.send(message) ?? false
	}
	command(command: string, args: Record<string, unknown> = {}): void {
		this.send({ type: 'command', command, args })
	}

	/** Something could not be done: shown for a moment on the key that says things */
	complain(text: string): void {
		this.#said = text
		clearTimeout(this.#quiet)
		this.#quiet = setTimeout(() => {
			this.#said = ''
			this.#show()
		}, SAID)
		this.#show()
	}
	get message(): string {
		return this.#said || this.desk.pad.asks || this.desk.pad.text
	}
	get bad(): boolean {
		return !!this.#said || (!this.desk.pad.asks && this.desk.pad.bad)
	}

	#take(news: News): void {
		this.desk.take(news)
		if (Object.keys(news).length) this.#show()
	}
	#show(): void {
		this.#variables.update(this)
		this.checkAllFeedbacks()
		this.#ready()
	}
	#define(): void {
		this.setActionDefinitions(actions(this))
		this.setFeedbackDefinitions(feedbacks(this))
	}
	// The ready-made keys only change when there are more or fewer of something
	#ready(): void {
		const { state, executors, groups, presets: pool } = this.desk
		const made = JSON.stringify([
			state.faders,
			state.keys,
			[...executors].filter(([, x]) => x.used).map(([id]) => id),
			[...groups.keys()],
			[...pool.values()].map((p) => p.type),
		])
		if (made === this.#keys) return
		this.#keys = made
		const { structure, keys } = presets(this.desk)
		this.setPresetDefinitions(structure, keys)
	}
}
