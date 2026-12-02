# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.0] - 2026-12-02

### Added

- First version of the V-ZUG integration, created from the Gladys JavaScript template.
- V-ZUG appliances read over their local API (no account, no cloud): running, state, current program and remaining time, identified by MAC address.
- Scene triggers _Program started_, _Program finished_ and _Appliance unreachable_, the _Refresh an appliance_ scene action, the _V-ZUG appliances_ dashboard widget and a _Test the connection_ button.
- Descriptions and texts in English, French, German and Spanish; cover image.

### Removed

- The demo devices, weather driver and demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-v-zug/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/gboulvin/gladys-v-zug/releases/tag/v1.1.0
