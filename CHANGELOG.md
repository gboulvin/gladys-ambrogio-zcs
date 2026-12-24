# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-04

### Added

- Ambrogio (ZCS) robotic mowers through the ZCS cloud: one device per IMEI with a mowing switch (start / back to the station), the robot state and the error code.
- Scene triggers: mower state changed, mower error, mower offline.
- Scene actions: send a command to a mower (mow now, back to the station, cut the border, wake up) and refresh a mower.
- Dashboard widget showing a mower's state with start and return buttons.
- Configuration buttons to test the ZCS cloud and to wake up a mower.
- Manifest, documentation and cover in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1), no upgrade was needed.

### Removed

- The demonstration devices, weather provider and demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-ambrogio-zcs/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-ambrogio-zcs/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-ambrogio-zcs/releases/tag/v1.1.0
