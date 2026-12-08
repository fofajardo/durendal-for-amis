<div align="center">
  <img src="src/extension/logo.svg" width="128" />
  <h1>Durendal for AMIS</h1>
  <h3>Unofficial companion extension with tools, fixes, and enhancements for AMIS.</h3>
</div>

Durendal for AMIS is an open-source browser extension that adds quality-of-life tools, layout fixes, and academic planning utilities to AMIS. All processing happens locally in your browser.

This project is unofficial and is not affiliated with the University of the Philippines or the UP Los Baños DX AMIS Team.

## Build Instructions

1. Install [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/)
2. Clone this repository
3. Copy `.env.example` to `.env` and fill in the required values
4. Install dependencies:

```sh
pnpm install
```

5. Build the extension:

```sh
pnpm build
```

The built extension is output to `dist/extension`.

- Run locally in Firefox or Chromium: `pnpm run:xpi` / `pnpm run:crx`
- Package as a ZIP archive: `pnpm package:zip`

## License

This project is licensed under the Mozilla Public License 2.0 (MPL 2.0). See [LICENSE](LICENSE) for details.

## Contact

For questions or bug reports, open an issue.
