import {
  addDays,
  bookingStay,
  cancellation,
  count,
  fees,
  fullDate,
  guestSummary,
  nightsIn,
  sampleBooking,
  shortDate,
  stayDates,
  stayRules,
  studioBySlug,
} from "./booking";
import { price } from "./nest";

const site = "https://thenest.ae";
const whatsappLink = "https://wa.me/971502696659";

/** Everything a message can mention. Sample values and merge tags share these names. */
function sampleValues() {
  const booking = sampleBooking();
  const stay = bookingStay(booking);
  const studio = studioBySlug(booking.slug)!;
  const idBy = addDays(stay.start, -stayRules.idDeadlineHours / 24);
  return {
    first_name: booking.people[0].first,
    ref: booking.ref,
    studio: studio.name,
    building: studio.building,
    dates: stayDates(stay),
    check_in: `${fullDate(stay.start)}, from ${stayRules.checkInFrom}`,
    check_out: `${fullDate(stay.end)}, by ${stayRules.checkOutBy}`,
    arrival_day: shortDate(stay.start),
    nights: count(nightsIn(stay), "night"),
    guests: guestSummary(booking.guests),
    total: price(booking.paid, "AED"),
    deposit: price(fees.deposit, "AED"),
    id_deadline: shortDate(idBy),
    guests_waiting: "Sarah Miller and Daniel Khan",
    free_cancel_until: shortDate(cancellation(stay.start).freeUntil),
    unit: "[unit number]",
    door_code: "[door code]",
    wifi_name: "[network]",
    wifi_password: "[password]",
    owner_name: "Omar",
    owner_unit: "Studio, Vitality Residence",
    estimate_low: "AED [X]",
    estimate_high: "AED [Y]",
    long_lease: "AED [Z]",
    review_link: `${site}/review`,
    reset_link: `${site}/owner-login/reset?token=sample`,
  };
}
export type Values = ReturnType<typeof sampleValues>;
export const sample = sampleValues();
export const tags = Object.fromEntries(
  Object.keys(sample).map((key) => [key, `{{${key}}}`]),
) as Values;

/* Email building blocks. Tables and inline styles, because Outlook ignores most modern CSS. */
const ink = "#1C1917";
const soft = "#57534E";
const gold = "#B8965A";
const goldText = "#8A6A35";
const line = "#E7E5E4";
const heading = "font-family:Manrope,Arial,sans-serif;";
const body = "font-family:'Plus Jakarta Sans',Arial,sans-serif;";

const row = (inside: string, style = "padding:0 40px;") =>
  `<tr><td class="pad" style="${style}">${inside}</td></tr>`;
const space = (height: number) =>
  `<tr><td style="height:${height}px;line-height:${height}px;font-size:0;">&nbsp;</td></tr>`;
const kicker = (text: string, color = goldText) =>
  `<p style="${body}margin:0 0 12px;font-size:11px;line-height:16px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${color};">${text}</p>`;
const title = (text: string, color = ink) =>
  `<h1 class="title" style="${heading}margin:0;font-size:36px;line-height:42px;font-weight:300;letter-spacing:-1px;color:${color};">${text}</h1>`;
const subtitle = (text: string) =>
  `<h2 style="${heading}margin:0 0 8px;font-size:22px;line-height:30px;font-weight:500;color:${ink};">${text}</h2>`;
const text = (words: string, color = soft) =>
  `<p style="${body}margin:0;font-size:16px;line-height:26px;color:${color};">${words}</p>`;
const small = (words: string, color = soft) =>
  `<p style="${body}margin:0;font-size:13px;line-height:20px;color:${color};">${words}</p>`;
const link = (label: string, href: string, color = ink) =>
  `<a href="${href}" style="color:${color};font-weight:600;text-decoration:underline;">${label}</a>`;
/** The padding sits on the cell, so the whole shape shows even where CSS is stripped. */
const button = (label: string, href: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${gold}" style="border-radius:999px;background:${gold};"><a href="${href}" style="${body}display:inline-block;padding:16px 32px;font-size:15px;line-height:20px;font-weight:600;color:${ink};text-decoration:none;">${label}</a></td></tr></table>`;
const photo = (base: string, name: string, alt: string) =>
  `<tr><td><img src="${base}${name}.jpg" width="600" alt="${alt}" style="display:block;width:100%;height:auto;border:0;"></td></tr>`;
/** Label on the left, value on the right, hairline below. */
const details = (rows: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows
    .map(
      ([label, value]) =>
        `<tr><td valign="top" width="34%" style="${body}padding:13px 12px 13px 0;border-bottom:1px solid ${line};font-size:13px;line-height:22px;color:${soft};">${label}</td><td valign="top" style="${body}padding:13px 0;border-bottom:1px solid ${line};font-size:15px;line-height:22px;font-weight:600;color:${ink};">${value}</td></tr>`,
    )
    .join("")}</table>`;
const numbered = (rows: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows
    .map(
      ([name, copy], index) =>
        `<tr><td valign="top" width="56" style="${heading}padding:14px 0;border-bottom:1px solid ${line};font-size:32px;line-height:34px;font-weight:300;color:${goldText};">${index + 1}</td><td valign="top" style="${body}padding:14px 0;border-bottom:1px solid ${line};font-size:15px;line-height:23px;color:${soft};"><strong style="color:${ink};font-weight:600;">${name}</strong><br>${copy}</td></tr>`,
    )
    .join("")}</table>`;
/** Dark block for the one thing the reader has to do. */
const darkBlock = (inside: string) =>
  row(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="block" bgcolor="${ink}" style="padding:32px;border-radius:12px;background:${ink};">${inside}</td></tr></table>`,
  );
const box = (inside: string) =>
  row(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="block" bgcolor="#FAF8F5" style="padding:24px;border-left:3px solid #DAC39A;background:#FAF8F5;">${inside}</td></tr></table>`,
  );

function page(subject: string, preview: string, rows: string, why: string) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${subject}</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;500;600&family=Plus+Jakarta+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>
@media (max-width:620px){.pad{padding-left:24px!important;padding-right:24px!important}.title{font-size:30px!important;line-height:36px!important}.block{padding:24px!important}}
</style>
</head>
<body style="margin:0;padding:0;background:#F4F0EA;">
<div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F0EA"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="max-width:600px;background:#FFFFFF;">
${row(
  `<a href="${site}" style="${heading}font-size:20px;line-height:24px;font-weight:600;letter-spacing:3px;color:${ink};text-decoration:none;">THE NEST</a><p style="${body}margin:4px 0 0;font-size:10px;line-height:14px;font-weight:600;letter-spacing:1.5px;color:${goldText};">VACATION HOMES · DUBAI</p>`,
  "padding:28px 40px;",
)}
${rows}
${space(48)}
<tr><td class="pad" bgcolor="${ink}" style="padding:32px 40px;background:${ink};">
${small(`Questions? ${link("Message us on WhatsApp", whatsappLink, "#FFFFFF")} or write to ${link("stay@thenest.ae", "mailto:stay@thenest.ae", "#FFFFFF")}.`, "#D6D3D1")}
<p style="${body}margin:16px 0 0;font-size:12px;line-height:19px;color:#A8A29E;">${why}<br>THE NEST Vacation Homes Rental · DET Permit No. 4023647 · JVC, Dubai, UAE</p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

/** How long a password reset link works for. */
export const resetMinutes = 60;
const becauseBooked = "You’re getting this because you booked a stay with The Nest.";
export type Email = {
  id: string;
  name: string;
  when: string;
  subject: (v: Values) => string;
  preview: (v: Values) => string;
  rows: (v: Values, images: string) => string;
  why: string;
};
export const emails: Email[] = [
  {
    id: "booking-confirmed",
    name: "Booking confirmed",
    when: "Right after payment",
    subject: (v) => `You’re booked: ${v.studio}, ${v.dates}`,
    preview: (v) => `Ref ${v.ref}. One step left: upload your ID by ${v.id_deadline}.`,
    why: becauseBooked,
    rows: (v, images) =>
      [
        photo(images, "dusk", "Balcony lounge above the Dubai skyline at dusk"),
        space(40),
        row(
          kicker(`Booking confirmed · Ref ${v.ref}`) +
            title(`You’re staying at <strong style="font-weight:600;">${v.studio}</strong>`),
        ),
        space(16),
        row(text(`Hi ${v.first_name}, your stay in JVC is confirmed and paid.`)),
        space(24),
        row(
          details([
            ["Check-in", v.check_in],
            ["Checkout", v.check_out],
            ["Guests", v.guests],
            ["Address", `${v.building}, JVC. Unit number follows your ID check`],
            ["Paid", `${v.total} for ${v.nights}`],
            ["Deposit", `${v.deposit} hold at check-in, not charged`],
          ]),
        ),
        space(32),
        darkBlock(
          kicker("One step left", "#CDB083") +
            `<p style="${heading}margin:0 0 10px;font-size:24px;line-height:32px;font-weight:500;color:#FFFFFF;">Upload your ID by ${v.id_deadline}</p>` +
            text(
              "Dubai DET and the building need a passport or Emirates ID for each guest. It takes about 2 minutes.",
              "#D6D3D1",
            ) +
            `<div style="height:24px;line-height:24px;">&nbsp;</div>` +
            button("Upload ID", `${site}/booking/${v.ref}/check-in`),
        ),
        space(36),
        row(
          subtitle("What happens next") +
            numbered([
              ["ID upload", `By ${v.id_deadline}`],
              ["Check-in guide on WhatsApp", `${v.arrival_day}, ${stayRules.guideSentAt}`],
              ["Arrival", `${v.arrival_day}, from ${stayRules.checkInFrom}`],
            ]),
        ),
        space(24),
        row(
          small(
            `Free cancellation until ${v.free_cancel_until}. ${link("Manage my booking", `${site}/manage-booking`)}`,
          ),
        ),
      ].join(""),
  },
  {
    id: "id-reminder",
    name: "ID reminder",
    when: "48 hours before the ID deadline, if any guest is missing",
    subject: (v) => `Please upload your ID by ${v.id_deadline}`,
    preview: (v) => `We need it to register your stay at ${v.building}.`,
    why: becauseBooked,
    rows: (v) =>
      [
        space(12),
        row(
          kicker(`Ref ${v.ref} · ${v.dates}`) +
            title(`We still need <strong style="font-weight:600;">your ID</strong>`),
        ),
        space(16),
        row(
          text(
            `Hi ${v.first_name}, you arrive at ${v.studio} on ${v.arrival_day}. Before then, Dubai DET and the building need an ID copy for every guest.`,
          ),
        ),
        space(24),
        row(
          details([
            ["Still missing", v.guests_waiting],
            ["Upload by", v.id_deadline],
            ["What to send", "Passport photo page, or both sides of an Emirates ID"],
          ]),
        ),
        space(32),
        row(button("Upload ID", `${site}/booking/${v.ref}/check-in`)),
        space(24),
        row(
          small(
            `Your ID is used only for registration and deleted after ${stayRules.idRetentionDays} days. ${link("Privacy policy", `${site}/privacy`)}`,
          ),
        ),
      ].join(""),
  },
  {
    id: "check-in-guide",
    name: "Check-in guide",
    when: `Day of arrival, ${stayRules.guideSentAt}`,
    subject: (v) => `Your check-in guide for ${v.studio}`,
    preview: () =>
      `The way in, your door code and the Wi-Fi. Check in from ${stayRules.checkInFrom}.`,
    why: becauseBooked,
    rows: (v, images) =>
      [
        photo(images, "welcome", "Coffee and keys on a wooden welcome tray"),
        space(40),
        row(
          kicker("Today’s the day") +
            title(`Welcome, <strong style="font-weight:600;">${v.first_name}</strong>`),
        ),
        space(16),
        row(
          text(
            `${v.studio} is ready from ${stayRules.checkInFrom}. Here’s how to let yourself in.`,
          ),
        ),
        space(24),
        row(
          details([
            ["Address", `${v.unit}, ${v.building}, Jumeirah Village Circle`],
            ["Door code", v.door_code],
            ["Wi-Fi", `${v.wifi_name}<br>Password: ${v.wifi_password}`],
          ]),
        ),
        space(28),
        row(
          button(
            "Get directions",
            `https://www.google.com/maps/dir/?api=1&amp;destination=${v === tags ? v.building : encodeURIComponent(`${v.building}, Jumeirah Village Circle, Dubai`)}`,
          ),
        ),
        space(36),
        row(
          subtitle("The way in") +
            numbered([
              ["Stop at the lobby", "Give your name to security. You’re already registered."],
              ["Take the lift", `Go to ${v.unit}.`],
              ["Open the door", "Enter your code on the lock, then press the handle down."],
            ]),
        ),
        space(28),
        box(
          `<p style="${body}margin:0 0 6px;font-size:15px;line-height:22px;font-weight:600;color:${ink};">A few house rules</p>` +
            small(
              `Quiet hours are 22:00–08:00. No smoking, parties or extra overnight guests. Checkout is by ${stayRules.checkOutBy}. ${link("All house rules", `${site}/house-rules`)}`,
            ),
        ),
        space(24),
        row(
          text(
            `Stuck at the door? ${link("Message your concierge", whatsappLink)} and we’ll help right away.`,
          ),
        ),
      ].join(""),
  },
  {
    id: "thank-you",
    name: "Thank you",
    when: "Day after checkout",
    subject: (v) => `Thank you for staying, ${v.first_name}`,
    preview: () => "How was it? Your review takes about a minute.",
    why: becauseBooked,
    rows: (v, images) =>
      [
        photo(images, "ivory", "Breakfast table beside balcony doors"),
        space(40),
        row(
          kicker(`${v.studio} · ${v.dates}`) +
            title(`Thank you <strong style="font-weight:600;">for staying</strong>`),
        ),
        space(16),
        row(
          text(
            `Hi ${v.first_name}, we hope you slept well and found your corner of JVC. Would you tell other guests what it was like? Good or bad, we read every word.`,
          ),
        ),
        space(28),
        row(button("Write a review", v.review_link)),
        space(32),
        box(
          small(
            `Your ${v.deposit} deposit hold is released within ${fees.depositReleaseDays} days after checkout if there’s no damage. There’s nothing you need to do.`,
          ),
        ),
        space(24),
        row(text(`Left something behind? ${link("Message us on WhatsApp", whatsappLink)}.`)),
      ].join(""),
  },
  {
    id: "owner-estimate",
    name: "Owner estimate ready",
    when: "Within one working day of the owner form",
    subject: (v) => `${v.owner_name}, your income estimate is ready`,
    preview: (v) => `A monthly range for your ${v.owner_unit}, and how we got there.`,
    why: "You’re getting this because you asked The Nest for an income estimate.",
    rows: (v, images) =>
      [
        photo(images, "terrace", "Studio lounge with a leather sofa and warm lamplight"),
        space(40),
        row(
          kicker(v.owner_unit) +
            title(`Your estimate <strong style="font-weight:600;">is ready</strong>`),
        ),
        space(16),
        row(text(`Hi ${v.owner_name}, here’s what your home could bring in as a holiday home.`)),
        space(28),
        darkBlock(
          kicker("Estimated monthly income", "#CDB083") +
            `<p style="${heading}margin:0 0 10px;font-size:34px;line-height:42px;font-weight:300;letter-spacing:-1px;color:#FFFFFF;">${v.estimate_low} – ${v.estimate_high}</p>` +
            small(`A typical long lease here: about ${v.long_lease} a month.`, "#D6D3D1"),
        ),
        space(32),
        row(
          subtitle("What we looked at") +
            details([
              ["Your unit", v.owner_unit],
              ["Season", "Busier and quieter months across the year"],
              ["Costs", "Our fee and the costs you’d pay separately"],
            ]),
        ),
        space(28),
        row(button("Talk it through on WhatsApp", whatsappLink)),
        space(24),
        row(
          small(
            `This is an estimate, not a guarantee of income. ${link("How our fee works", `${site}/list-your-property#fees`)}`,
          ),
        ),
      ].join(""),
  },
  {
    id: "password-reset",
    name: "Reset your password",
    when: "Right after an owner asks to reset their password",
    subject: () => "Reset your Owner portal password",
    preview: () => `The link works for ${resetMinutes} minutes. Didn’t ask? Ignore this email.`,
    why: "You’re getting this because someone asked to reset the password for your Owner portal account.",
    rows: (v) =>
      [
        space(16),
        row(kicker("Owner portal") + title(`Reset your <strong style="font-weight:600;">password</strong>`)),
        space(16),
        row(
          text(
            `Hi ${v.owner_name}, we got a request to reset the password for your Owner portal account. Choose a new one with the button below.`,
          ),
        ),
        space(28),
        row(button("Reset password", v.reset_link)),
        space(24),
        row(
          small(
            `The link works for ${resetMinutes} minutes and only once. If the button doesn’t work, paste this into your browser:<br>${link(v.reset_link, v.reset_link)}`,
          ),
        ),
        space(28),
        box(small("Didn’t ask for this? You can ignore this email. Your password stays the same.", ink)),
      ].join(""),
  },
];
export const emailHtml = (email: Email, values: Values, images: string) =>
  page(email.subject(values), email.preview(values), email.rows(values, images), email.why);
export const hostedImages = `${site}/email/`;

/* WhatsApp. Plain text, *bold* for what matters, and one link each. */
export const messages: { id: string; name: string; when: string; text: (v: Values) => string }[] = [
  {
    id: "wa-confirmed",
    name: "Booking confirmed",
    when: "Right after payment",
    text: (v) =>
      `Hi ${v.first_name}, you’re booked ✨

*${v.studio}*, ${v.building}
${v.dates} · ${v.nights} · ${v.guests}
Paid: ${v.total}
Ref: *${v.ref}*

One step left: please upload an ID for each guest by *${v.id_deadline}*.
${site}/booking/${v.ref}/check-in`,
  },
  {
    id: "wa-reminder",
    name: "ID reminder",
    when: "48 hours before the ID deadline",
    text: (v) =>
      `Hi ${v.first_name}, a quick reminder about your stay on ${v.arrival_day}.

We still need an ID for *${v.guests_waiting}* by *${v.id_deadline}*. Dubai DET and the building both require it.

It takes about 2 minutes:
${site}/booking/${v.ref}/check-in`,
  },
  {
    id: "wa-guide",
    name: "Check-in guide",
    when: `Day of arrival, ${stayRules.guideSentAt}`,
    text: (v) =>
      `Good morning ${v.first_name}, ${v.studio} is ready from *${stayRules.checkInFrom}* 🔑

*Address:* ${v.unit}, ${v.building}, JVC
*Door code:* ${v.door_code}
*Wi-Fi:* ${v.wifi_name} / ${v.wifi_password}

Give your name at the lobby, take the lift, then enter your code on the lock.

House rules and checkout:
${site}/house-rules

Need anything? Just reply here.`,
  },
];
