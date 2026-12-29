# companion-module-stagewire-console

[Bitfocus Companion](https://bitfocus.io/companion) module for
[StageWire Console](https://github.com/sj-tech-sweden/stagewire-console). What it does and how to connect is in
[companion/HELP.md](companion/HELP.md).

Needs Companion 4.3 or later, and a StageWire Console that lets Companion in (`app/src/engine/feed.js`).

## Install it

The Build workflow makes `stagewire-console-<version>.tgz`. In Companion, open **Modules** and import that file.

## Work on it

    corepack enable
    yarn install
    yarn test        # builds it, and tries it against a pretended console
    yarn package     # makes the .tgz

To run it from source, put this folder in a folder of modules and choose that one as the developer modules path in
Companion's launcher.
