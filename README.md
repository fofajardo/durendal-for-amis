<div align="center">
  <img src="src/extension/logo.svg" width="128" />
  <h1>Durendal for AMIS</h1>
  <h3>Unofficial companion extension with tools, fixes, and enhancements for AMIS.</h3>
</div>

Durendal for AMIS is an open-source browser extension that adds quality-of-life tools, layout fixes, and academic planning utilities to AMIS. All processing happens locally in your browser.

**This project is unofficial and is not affiliated with the University of the Philippines or the UP Los Baños DX AMIS Team.**

## Features

### Academic Career

- Pick and save your active curriculum directly from the Curriculum List page
- Curriculum checklist matched against your grade history, tracking required courses, equivalent course groups, elective/GE/major slots, completion progress, failed attempts, and out-of-order takes
- Plan Mode for simulating planned courses and grades, overriding units and non-GPA flags, hiding courses from GWA, testing with an empty grades dataset, and projecting required grades for Latin honors
- Term-by-term grade tables with per-term GWA, unit totals, course type tags, and export to CSV, JSON, or printable PDF
- Cumulative GWA breakdown, graded vs. non-GPA unit totals, and Latin honors standing

> [!NOTE]
> Plan Mode and the curriculum checklist have only been extensively tested against the BS Computer Science curriculum. If something looks off for your curriculum, please file an issue. Unit counts for some courses are also known to be incorrect due to the data encoded in AMIS. While we have no control over that, you can override the number of units in Plan Mode.

### Calendar

- Weekly class timetable and class list per term for both student and faculty classes, with configurable term start/end dates
- Export to PNG, iCal (`.ics`), Google Calendar, or printable PDF

### QOL

- Filter term selectors to semestral and midyear terms only
- Keep enlistment info panels expanded without accordion collapse
- Responsive layout fixes for smaller screens and mobile devices
- Settings page for feature toggles, grade display/computation options (decimal places, truncate vs. round, Satisfactory 190-course GWA inclusion), and clearing cached data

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
