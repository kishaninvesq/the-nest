import {
  addDays,
  bookingStay,
  count,
  fees,
  fullDate,
  nightsIn,
  personName,
  quote,
  stayRules,
  studioBySlug,
  type Booking,
} from "./booking";
import { price } from "./nest";

export function save(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCalendar(booking: Booking) {
  const { start, end } = bookingStay(booking);
  const studio = studioBySlug(booking.slug)!;
  // Dubai is UTC+4 all year round.
  const stamp = (day: Date, time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), hours - 4, minutes))
      .toISOString()
      .replace(/[-:]|\.\d+/g, "");
  };
  save(
    `${booking.ref}.ics`,
    "text/calendar",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//The Nest//Booking//EN",
      "BEGIN:VEVENT",
      `UID:${booking.ref}@thenest.ae`,
      `DTSTAMP:${stamp(addDays(new Date(), 0), "12:00")}`,
      `DTSTART:${stamp(start, stayRules.checkInFrom)}`,
      `DTEND:${stamp(end, stayRules.checkOutBy)}`,
      `SUMMARY:The Nest: ${studio.name}`,
      `LOCATION:${studio.building}\\, Jumeirah Village Circle\\, Dubai`,
      `DESCRIPTION:Booking ${booking.ref}. Your check-in guide arrives on WhatsApp.`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n"),
  );
}

export function downloadReceipt(booking: Booking) {
  const stay = bookingStay(booking);
  const studio = studioBySlug(booking.slug)!;
  const { rows } = quote(studio, nightsIn(stay), booking.extras);
  const lines: [string, string?][] = [
    ["THE NEST Vacation Homes Rental"],
    ["Sample receipt from the website preview. Not a tax document."],
    [""],
    ["Booking reference", booking.ref],
    ["Guest", personName(booking.people[0], 0)],
    ["Studio", `${studio.name}, ${studio.building}`],
    ["Check-in", `${fullDate(stay.start)}, from ${stayRules.checkInFrom}`],
    ["Checkout", `${fullDate(stay.end)}, by ${stayRules.checkOutBy}`],
    ["Length", count(nightsIn(stay), "night")],
    [""],
    ...rows.map(({ label, amount }): [string, string] => [label, price(amount, "AED")]),
    ["Total paid", price(booking.paid, "AED")],
    ["Paid with", booking.method],
    [""],
    [`Security deposit: ${price(fees.deposit, "AED")} hold at check-in, not charged.`],
  ];
  savePdf(`${booking.ref}-receipt.pdf`, lines);
}

/** A one-page PDF written by hand: two columns of Helvetica, which every reader has built in. */
export function savePdf(name: string, lines: [string, string?][]) {
  // Standard PDF fonts only cover Latin text, so anything else becomes a plain equivalent.
  const clean = (text: string) =>
    text
      .replace(/×/g, "x")
      .replace(/[–—]/g, "-")
      .normalize("NFD")
      .replace(/[^\x20-\x7e]/g, "")
      .replace(/[\\()]/g, "\\$&");
  const text = (x: number, y: number, size: number, value: string) =>
    `BT /F1 ${size} Tf ${x} ${y} Td (${clean(value)}) Tj ET\n`;
  const stream = lines
    .map(([left, right], index) => {
      const y = 770 - index * 24;
      return text(60, y, index ? 11 : 18, left) + (right ? text(300, y, 11, right) : "");
    })
    .join("");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`;
  save(name, "application/pdf", file);
}
