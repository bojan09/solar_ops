// Help (English). Same keys and format as content-mk.ts. Describe only what exists in the app.
import type { Doc, Slug } from './index';

export const en: Record<Slug, Doc> = {
  'getting-started': {
    title: 'Getting started',
    summary: 'What SolarOps is, who sees what, and how to begin.',
    body: `SolarOps keeps plants, equipment, faults and work orders in one place, so the owner and the technicians work from the same data.

## Roles
- **Owner** – adds plants, invites the team, creates and closes work orders, sees costs in money.
- **Technician** – works on assigned work orders, reports faults and works in the field, even offline.
- **Viewer** – sees everything (except money) and changes nothing.

## First steps as an owner
1. Sign in with Google or an email code and open a company.
2. Add your plants (Plants → New plant) and their structure.
3. Invite your team (Team → New QR / join link) and approve them.
4. Report the first fault and create a work order from it.

> More than one company? **Switch company** in the menu moves between them.

## Help on every page
The **?** button at the top of the app opens the article for the page you are on. All help is under **Help** in the menu.

## Training
The **Academy** (in the menu, next to Help) has a path for your role: short lessons, a test for each module and a certificate at the end. The Owner can also assign you another path.`,
  },
  overview: {
    title: 'Overview (dashboard)',
    summary: 'What "Needs attention", the tiles, the chart and the plant list mean.',
    body: `The overview shows what matters today, most urgent first.

## Needs attention
Appears only when there is something: overdue work orders, critical faults, alarms to review, missed deadlines, completed work orders waiting for your check and members waiting for approval. When there is nothing, it says **All clear**.

## Tiles
- **Production this month** – kWh and percent of expected, with a line for the last 30 days.
- **Loss from stops** – estimated energy lost to critical faults in the last 30 days (in money for owners only).
- **Active work orders** – how many are waiting, in progress and to check.
- **Open faults** – by severity.

## Plants
Plants with a critical fault come first, then those with a fault, then the rest. The bar shows how much of the expected production was reached this month.

> Technicians see **My work** at the top – the work orders assigned to them.`,
  },
  plants: {
    title: 'Plants',
    summary: 'Adding a plant, its location on the map, status and the plant page.',
    body: `Every plant has a **code** (e.g. SK01), which is also used in equipment codes.

## New plant
1. Plants → **New plant**.
2. Enter a code, name and city.
3. Set the location: paste a Google Maps link, search an address or click on the map.
4. Enter the DC capacity (kWp) – expected production is worked out from it.

## The plant page
At the top is the **status**: production this month, open faults, active work orders and the next deadline. Below are the details, the map, the structure with its equipment, and contacts.

## Map
Plants → **Map** shows every plant with a location. **Directions** opens navigation to the plant.

> Only owners add, edit and delete plants. Deleting a plant also deletes its structure, work orders and photos.`,
  },
  structure: {
    title: 'Plant structure and equipment',
    summary: 'Blocks, inverters, strings and devices: creating, importing and swapping.',
    body: `The structure describes the positions in a plant: blocks, inverters, MPPTs, strings. A device is **installed** on each position, and the history of swaps is kept.

## Quick creation
On the plant page, under **Structure and equipment**, enter how many blocks, inverters per block, MPPTs per inverter, strings per MPPT and panels per string. Before saving, the app tells you how many positions will be created, e.g. **SK01-A-INV03**.

## Import from a spreadsheet
**Import from spreadsheet** accepts CSV or Excel, including a FusionSolar export. Columns are recognised automatically; you check them before importing. Importing the same file again does not create duplicates.

## Installing and swapping
On the position page, pick a device from stock and install it. When swapping you enter the reason; the old device stays in the position's history.

> A plant's kWp is worked out from its panel models, or from the DC kWp per inverter if there is no model.`,
  },
  'equipment-qr': {
    title: 'Equipment and QR codes',
    summary: 'Devices, models, QR labels and scanning in the field.',
    body: `Every device (inverter, panel, transformer…) has a model, a serial number and a history: where it was installed and which faults it had.

## QR labels
The device page shows its QR code. Print it and stick it on the device.

## Scanning
1. Open **Scan** (on a phone it is in the bottom bar).
2. Point the camera at the QR code, or type the code.
3. The device opens: history, open faults and a button to report a fault.

## Models
The owner keeps the model catalogue (manufacturer, model, warranty in years). From the warranty the app works out warranty deadlines on its own.

> If the camera does not open, allow camera access in the browser.`,
  },
  faults: {
    title: 'Faults',
    summary: 'Reporting a fault, severities and what happens next.',
    body: `A fault is a problem on a plant or a device. Work orders are created from faults.

## Reporting
1. **Report a fault** (on the overview, in Faults, or on a device after scanning).
2. Choose the plant and, if you know it, the position code (e.g. SK01-A-INV03).
3. Enter a title, a description and the severity: **Minor**, **Major** or **Critical**.
4. Add photos if they help.

## Severity
**Critical** means the position is not producing: owners are notified right away, and the stop counts as lost energy until the fault is closed.

## What the owner does
- **Create work order** – with a priority suggested from the loss.
- **Mark as triaged** – seen, will be handled later.
- **Dismiss** – with a reason (e.g. a false alarm).

The fault closes on its own when the work order created from it is closed.`,
  },
  'work-orders': {
    title: 'Work orders (owner)',
    summary: 'Creating, assigning, following up and closing work orders.',
    body: `A work order is a job for a technician: what, where, by when and by whom.

## New work order
From a fault with **Create work order**, or in Work orders → **New work order**. Choose the plant, position, type (corrective, preventive…), assignee and due date. The priority is suggested from the estimated loss and is never lower than the severity of the linked fault.

## Flow
**Open → Assigned → Accepted → In progress ↔ Paused → Completed → Closed**

- The technician accepts, starts and completes. To complete, they must describe the work in **at least 10 words**.
- You check the completed work order: **Close (verified)** or **Back to work**.
- **Cancel work order** returns the linked fault to the open ones.

## Following up
Overdue work orders are marked in red and listed under "Needs attention" on the overview. The history shows who changed what and when, including changes made offline (with the phone's time).`,
  },
  'my-work-orders': {
    title: 'My work orders (technician)',
    summary: 'Accepting, working on and completing your assigned work orders.',
    body: `Work orders assigned to you are on the overview under **My work** and in Field.

## Steps
1. Open the work order and **Accept**.
2. When you start on site: **Start**. If you have to stop: **Pause**.
3. Add comments and photos as you work.
4. **Complete** – describe the work in at least 10 words (e.g. what you replaced and what you checked).

After you complete it, the owner checks and closes the work order, or sends it back to work with a comment.

## Without internet
In the field use **Field**: work orders are on your phone and changes are sent when there is signal. See "Field mode".

> A new work order assigned to you arrives as a notification – in the app, on your phone if you turned that on, and by email.`,
  },
  'field-mode': {
    title: 'Field mode (offline)',
    summary: 'Working at the plant without signal and how changes are sent.',
    body: `**Field** is made for a phone at the plant, where signal is often weak.

## How it works
- While you are online, your open work orders and the plants are saved on the phone.
- Without signal you can accept, start, pause and complete work orders, write comments and report faults with photos.
- Changes wait under **Waiting to be sent** and go out on their own when signal returns, or with **Send now**.

## To check
If the owner changed the work order in the meantime (e.g. assigned it to someone else), your change is not applied but shown **to check**, so nobody's work is lost.

## Tips
- Open Field once before you leave, while online.
- Add the app to your home screen (Share → Add to Home Screen) so it opens like an app.
- If you sign out with unsent changes, the app asks before deleting them from the phone.`,
  },
  alarms: {
    title: 'Inverter alarms',
    summary: 'Importing alarms from FusionSolar or SMA and what becomes a fault.',
    body: `Alarms from the monitoring portal are imported as a spreadsheet and become faults or wait for review.

## Import
1. Export the alarms from FusionSolar or SMA (CSV or Excel).
2. Alarms → **Import alarms**, choose the plant and the file.
3. Check that the columns were recognised correctly (device, time, severity, description) and confirm.

Times are read as Skopje time. Importing the same alarms again does not create duplicates.

## What becomes a fault
Alarms with a severity chosen in **Settings** (by default critical and major) on a known device become faults on their own. The rest are **To review**: create a fault, link them to a device if the device was not recognised, or dismiss them with a reason.

> If a device is not found, check that the position code in SolarOps matches the device name in the portal.`,
  },
  production: {
    title: 'Production and loss',
    summary: 'Daily production, expected, percent and lost energy.',
    body: `Production is daily energy (kWh) per plant.

## Entering
- **Import production** – a spreadsheet from the portal; Wh, kWh and MWh are recognised automatically.
- **Enter a day** – by hand, one day at a time.

## Expected and percent
Expected is the plant's kWp × the monthly yield (kWh per kWp per day) from **Settings**. The percent is produced ÷ expected, for days with data only. Below 75% is red, below 90% yellow.

## Loss from stops
Every critical fault counts as a stop of its position, from the report until it is closed, following daylight. If an inverter and its string are both stopped, the energy is not counted twice. It is an estimate, not a measurement.

> Lost energy in money is shown to owners only. Technicians and viewers see kWh.`,
  },
  deadlines: {
    title: 'Deadlines and warranties',
    summary: 'Insurance, permits, contracts, inspections and equipment warranties.',
    body: `Deadlines are dates that must not be missed.

## Kinds
Insurance, grid contract, permit, licence, inspection, lease, service and other. Equipment warranties are added on their own, from the model's warranty and the commissioning date.

## Adding
Deadlines → choose the kind, title, plant (or the whole company) and date. Owners add deadlines.

## Overview
Grouped as **overdue**, **within 30 days**, **within 90 days** and later. Upcoming ones are also on the overview; missed ones are under "Needs attention". **Done** marks a deadline as handled.`,
  },
  contacts: {
    title: 'Contacts',
    summary: 'Emergency, service and authority numbers, per plant.',
    body: `Contacts are people and companies that matter for the plants: service, grid operator, insurance, security.

- A contact can apply to the whole company or to selected plants.
- **Emergency** contacts are shown first, also on the plant page.
- On a phone, a number is called with one tap.

Owners add and edit contacts; technicians and viewers can read them.`,
  },
  team: {
    title: 'Team and invitations',
    summary: 'Invitations by QR or email, approval and roles.',
    body: `## QR / link
Team → **New QR / join link**: choose the role (technician or viewer), how many days it is valid and how many people can join. Show the QR code or send the link. Whoever joins waits for your **approval**.

## Email invitation
For one address, once, without approval. It can also be for an owner. The invitation is valid for 7 days. If email sending is set up, it is sent automatically; either way you can send the link yourself.

## Members
- **Approve** or **Reject** those waiting.
- Change a role or remove a member. A company must always have at least one owner.
- **Cancel** an invitation you no longer need.`,
  },
  notifications: {
    title: 'Notifications',
    summary: 'The bell, notifications on your phone and by email.',
    body: `## What you are notified about
- A new work order assigned to you – to the assignee.
- A completed work order – to owners, to check.
- A critical fault – to owners.
- A daily summary at 07:05 – to owners, when there are overdue work orders or deadlines in the next 7 days.

Nobody is notified about their own change.

## Where they arrive
- The **bell** in the app (the number is unread ones).
- **On this device** – turn them on on the Notifications page; they work even when the app is closed.
- **By email** – if email sending is set up; turn them off under **My profile**.

Notifications are kept for 90 days.`,
  },
  settings: {
    title: 'Settings (owner)',
    summary: 'Energy price, priorities, yield and alarms.',
    body: `## Price and priorities
- **Energy price** (MKD/MWh) – to work out losses in money.
- **Priority thresholds** – the money lost over a 3-day stop from which a work order suggests medium, high or critical priority.

## Monthly yield
kWh per kWp per day for each month. The defaults are for North Macedonia; change them if you have measurements for your plants. Expected production and losses are worked out from them.

## Alarms
Which alarm severities on a known device become faults on their own.

## Data
**Export all company data** (JSON) and **Delete the company** – for good, for every member.`,
  },
  'data-account': {
    title: 'Data and account',
    summary: 'My profile, export, deletion, language and updates.',
    body: `## My profile
Click your email in the menu. There you can:
- turn email notifications on or off;
- **Download my data** (JSON);
- **Delete my account** – for good. If you are the only owner of a company with other members, make someone else an owner or delete the company first.

## New changes and new version
If someone else changes something while you are on a page, **There are new changes** with **Refresh** appears at the bottom. After a new version of the app, **Update** appears.

## Language
Macedonian and English, with the language button in the menu.

> Details on how data is processed are in the Privacy policy.`,
  },
};
