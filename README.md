<div align="center">
  <img src="src/extension/logo.svg" width="128" />
  <h1>Durendal for AMIS</h1>
  <h3>Unofficial companion extension with tools, fixes, and enhancements for AMIS.</h3>
  <p>
    <a href="https://chromewebstore.google.com/detail/durendal-for-amis/lbgaldchmbhdmfgkiolejidclmgdlllp">
      <img src="https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Install on Chrome Web Store" />
    </a>
    <a href="https://addons.mozilla.org/en-US/firefox/addon/durendal-for-amis/">
      <img src="https://img.shields.io/badge/Firefox_Add--ons-Install-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white" alt="Install on Firefox Add-ons" />
    </a>
  </p>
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
> Plan Mode and the curriculum checklist have only been extensively tested against the BS Computer Science curriculum. If something looks off for your degree program's curriculum, please [file an issue](https://github.com/fofajardo/durendal-for-amis/issues).
> 
> Unit counts for some courses are also known to be incorrect due to the data encoded in AMIS. While we have no control over that, you can override the number of units in Plan Mode.

### Calendar

- Weekly timetable and list of classes per term for both student and faculty roles, with configurable term start/end dates
  * Unlike the Enlistment module in the Student Portal, the corresponding My Classes module in the Faculty Portal **does not display a calendar**. Durendal for AMIS addresses that issue with this dedicated Calendar module.
- Export to PNG, iCal (`.ics`), Google Calendar, or printable PDF
- One-click [Room TBA](https://room-tba.uplb.tools/) lookup button next to each room in the course list

### QOL

- Filter term selectors to semestral and midyear terms only
- Keep enlistment info panels expanded without accordion collapse
- Responsive layout fixes for smaller screens and mobile devices
- Session expired alert with a shortcut back to AMIS (toggleable in Settings)
- Settings page for feature toggles, grade display/computation options (decimal places, truncate vs. round, Satisfactory 190-course GWA inclusion), and clearing cached data

## Screenshots

<table>
  <tr>
    <td width="33%" align="center">
      <img src="docs/screenshots/000.png" alt="Curriculum checklist" />
      <br />
      <sub>Curriculum checklist</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/001.png" alt="Plan Mode with Latin honors projection" />
      <br />
      <sub>Plan Mode &amp; Latin honors projection</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/002.png" alt="Set planned grade" />
      <br />
      <sub>Set planned grade</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <img src="docs/screenshots/003.png" alt="Set planned grade for course slot" />
      <br />
      <sub>Set planned grade for course slot</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/004.png" alt="Cumulative GWA breakdown and honor standing" />
      <br />
      <sub>Cumulative GWA &amp; honor standing</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/005.png" alt="Weekly class timetable and export menu" />
      <br />
      <sub>Weekly class timetable &amp; export</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <img src="docs/screenshots/006.png" alt="Exported timetable PNG" />
      <br />
      <sub>Exported timetable PNG</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/007.png" alt="Add to Google Calendar" />
      <br />
      <sub>Add to Google Calendar</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/008.png" alt="Filtered semestral term selector" />
      <br />
      <sub>Filtered semestral term selector</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <img src="docs/screenshots/009.png" alt="Settings page" />
      <br />
      <sub>Settings page</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/010.png" alt="Curriculum selection" />
      <br />
      <sub>Curriculum selection</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/screenshots/011.png" alt="Printable grades report PDF" />
      <br />
      <sub>Printable grades report PDF</sub>
    </td>
  </tr>
</table>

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
- Load `dist/extension` unpacked in Chromium (`chrome://extensions` with Developer mode enabled)
- Load `dist/extension/manifest.json` as a temporary add-on in Firefox (`about:debugging#/runtime/this-firefox` -> Load Temporary Add-on, persists until browser restart)
- Package as a ZIP archive: `pnpm package:zip`

## Privacy Policy

Durendal for AMIS accesses and stores your AMIS academic data strictly locally on your device using your browser's built-in storage, and never sends it to external servers or shares it with third parties. See [PRIVACY.md](PRIVACY.md) for the full privacy policy.

## License

This project is licensed under the Mozilla Public License 2.0 (MPL 2.0). See [LICENSE](LICENSE) for details.

## Contact

For questions or bug reports, [open an issue](https://github.com/fofajardo/durendal-for-amis/issues).
