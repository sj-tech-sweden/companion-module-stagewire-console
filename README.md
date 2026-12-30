# companion-module-stagewire-console

[Bitfocus Companion](https://bitfocus.io/companion) module for
[StageWire Console](https://github.com/sj-tech-sweden/stagewire-console). What it does and how to connect is in
[companion/HELP.md](companion/HELP.md).

Needs Companion 4.3 or later, and a StageWire Console that lets Companion in (`app/src/engine/feed.js`).

## Install it

Download `stagewire-console-<version>.tgz` from the
[latest release](https://github.com/sj-tech-sweden/companion-module-stagewire-console/releases/latest). In Companion, open **Modules**
and import that file.

## Work on it

    corepack enable
    yarn install
    yarn test        # builds it, and tries it against a pretended console
    yarn package     # makes the .tgz

A new `version` in `package.json` becomes a release by itself when it is merged to `main`.

To run it from source, put this folder in a folder of modules and choose that one as the developer modules path in
Companion's launcher.
