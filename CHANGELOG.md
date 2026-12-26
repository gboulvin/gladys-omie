# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.0] - 2026-12-02

### Added

- First version of the OMIE integration, created from the Gladys JavaScript template: a price device for the Spain-Portugal day-ahead market (current, next, today's min/max/average, tomorrow's min/max, in €/kWh), configurable zone and refresh interval, a connection test button.
- Scene triggers `new_price_period` and `tomorrow_prices_published`, scene action `refresh_prices`, dashboard widget `omie_prices`.
- Manifest texts and documentation in English, French, German and Spanish; the integration is declared cloud-only and limited to Spain and Portugal (`countries`).
- The SDK is at its latest version (0.16.1).

### Removed

- The template demo devices, the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-omie/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-omie/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-omie/releases/tag/v1.1.0
