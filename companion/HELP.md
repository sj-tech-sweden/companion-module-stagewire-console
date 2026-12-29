# StageWire Console

Controls StageWire Console, a lighting console: executors, groups, presets, effects, tempo and timecode, and a
keypad for programming.

## Connect

1. In the console, open the menu and choose **Other devices**. Switch on **Allow other devices**.
2. If Companion runs on the same computer, choose **Only this computer**. Otherwise choose the network that both are on.
3. Choose **Full control** or **Playback only**, and press **Add a device**.
4. Here, type the address and the code. For the same computer the address is `127.0.0.1`.

The code works once. After that Companion has a key of its own, and comes back by itself when either side restarts. To
take the key away, remove Companion from the list in the console.

What is sent over a network is not encrypted, so use the network of the lights and not one for guests.

## Ready-made keys

Drag them in from the Presets tab. They take names, cues and colours from the show, and follow it when it changes.

- **Keypad for programming:** four rows of eight, in the order of a Stream Deck XL.
- **Park:** holds the selected fixtures as they are, whatever plays. The key is lit while something is parked. It needs a
  console from 29 December 2026 or later.
- **Executors:** by their place on the page that is shown, or by number. Flash and hold work for as long as the key is down.
- **Dials:** the faders of a page, and the master, for a Stream Deck +. The key above a dial shows where the fader is.
- **Groups, looks, presets, effects and fade times.** Presets go by the number that the screen shows on them.

## The keypad

It types on the command line of the console, in the window that was used last. The console has to be open on its own
computer for that.

- **Store, Edit and Delete** wait for a target. Press the key of an executor, a group or a preset, or type a number and
  Enter for an executor, or Group, a number and Enter for a group.
- When the console asks something, such as a name, **Enter** takes what it suggests and **Clear** cancels. The key that
  shows what the console says tells what is asked. What **Edit** opens is changed on the screen.
- **Clear** empties the command line first, then the selection, then the values.
- In a locked show Store, Edit and Delete are refused, and the same key says so.

With **Playback only** the keypad, groups and presets do not work.
