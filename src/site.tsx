import { stayRules } from "./booking";
import { Dialog, OwnerForm } from "./controls";
import {
  Icon,
  IconButton,
  Kicker,
  LinkButton,
  SignatureWordmark,
  SmallSeal,
  whatsapp,
  Wordmark,
} from "./nest";
import { Link } from "./router";
import { useSite } from "./store";
import { CookieConsent, GuestSignIn, NewsletterForm, OfflineBanner, Toasts } from "./ui";

/** Where each footer entry goes. */
const pages: Record<string, string> = {
  "Help Center": "/help",
  "Manage My Booking": "/manage-booking",
  "Cancellation Policy": "/cancellation-policy",
  "Guest FAQs": "/help#guests",
  "House Rules & Check-In": "/house-rules",
  "List Your Property": "/list-your-property",
  "How the Fee Works": "/list-your-property#fees",
  "Owner Revenue Calculator": "/list-your-property#calculator",
  "Owner Portal Login": "/owner-login",
  "Landlord FAQs": "/list-your-property#faq",
  "About Us": "/about",
  "Blog & Dubai Guides": "/blog",
  "Terms & Conditions": "/terms",
  "Privacy Policy": "/privacy",
  "Cookie Preferences": "/cookies",
};
const footerGroups = {
  Guests: [
    "Help Center",
    "Manage My Booking",
    "Cancellation Policy",
    "Guest FAQs",
    "House Rules & Check-In",
  ],
  Owners: [
    "List Your Property",
    "How the Fee Works",
    "Owner Revenue Calculator",
    "Owner Portal Login",
    "Landlord FAQs",
  ],
  Company: [
    "About Us",
    "Blog & Dubai Guides",
    "Terms & Conditions",
    "Privacy Policy",
    "Cookie Preferences",
  ],
};

export function PaymentBadges() {
  return (
    <div className="payment" role="img" aria-label="Visa, Mastercard and Apple Pay accepted">
      <span>VISA</span>
      <span>
        <i />
        <i />
      </span>
      <span>
        <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor">
          <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
        </svg>
        Pay
      </span>
    </div>
  );
}

export function Footer({ newsletter = true }: { newsletter?: boolean }) {
  const { openInfo: onInfo } = useSite();
  const links = (items: string[]) => (
    <ul>
      {items.map((title) => (
        <li key={title}>
          <Link to={pages[title]}>{title}</Link>
        </li>
      ))}
    </ul>
  );
  return (
    <footer className="footer dark grain">
      <div className="footer-rule" aria-hidden="true">
        <i />
      </div>
      {newsletter && (
        <div className="shell newsletter">
          <div className="newsletter-copy">
            <Kicker>The Nest Journal</Kicker>
            <h2>
              Dubai stays &amp; owner insights, <strong>once a month.</strong>
            </h2>
          </div>
          <NewsletterForm id="footer" />
        </div>
      )}
      <div className="shell footer-grid">
        <div className="footer-brand">
          <Wordmark />
          <p>Curated holiday homes in Dubai, managed by hospitality specialists.</p>
        </div>
        <div className="footer-groups">
          {Object.entries(footerGroups).map(([name, items]) => (
            <div key={name} className="footer-group">
              <div className="footer-desktop">
                <h2>{name}</h2>
                {links(items)}
              </div>
              <details className="footer-mobile">
                <summary>
                  {name}
                  <span className="footer-toggle" aria-hidden="true">
                    <Icon name="plus" size={16} />
                    <Icon name="minus" size={16} />
                  </span>
                </summary>
                {links(items)}
              </details>
            </div>
          ))}
        </div>
        <div className="footer-contact">
          <a href={whatsapp()} target="_blank" rel="noreferrer">
            <Icon name="whatsapp" size={17} />
            WhatsApp +971 50 269 6659
          </a>
          <a href="mailto:stay@thenest.ae">
            <Icon name="mail" size={17} />
            stay@thenest.ae
          </a>
          <p>
            <Icon name="pin" size={17} />
            JVC, Dubai, UAE
          </p>
          <div className="socials">
            {(["instagram", "facebook", "linkedin"] as const).map((name) => (
              <IconButton
                icon={name}
                label={name === "linkedin" ? "LinkedIn" : name[0].toUpperCase() + name.slice(1)}
                key={name}
                onClick={() =>
                  onInfo(name === "linkedin" ? "LinkedIn" : name[0].toUpperCase() + name.slice(1))
                }
              />
            ))}
            <SmallSeal />
          </div>
        </div>
      </div>
      <div className="shell footer-bottom">
        <div>
          <p className="footer-legal">
            © 2026 THE NEST Vacation Homes Rental · DET Licensed Holiday Home Operator · Dubai, UAE
          </p>
          <p>Photography is illustrative and rates are samples until launch.</p>
        </div>
        <PaymentBadges />
      </div>
      <SignatureWordmark />
    </footer>
  );
}

/** One row for checkout, with no links that lead away from the booking. */
export function CompactFooter() {
  const { openInfo } = useSite();
  return (
    <footer className="compact-footer dark">
      <div className="shell">
        <p>© 2026 THE NEST Vacation Homes Rental · DET Licensed Holiday Home Operator</p>
        <div>
          {[
            ["Terms", "Terms & Conditions"],
            ["Privacy", "Privacy Policy"],
            ["Cancellation policy", "Cancellation Policy"],
          ].map(([label, title]) => (
            <button key={title} type="button" onClick={() => openInfo(title)}>
              {label}
            </button>
          ))}
        </div>
        <PaymentBadges />
      </div>
    </footer>
  );
}

/** Says plainly that the journey runs on sample data. Remove it at launch. */
export function PreviewStrip() {
  return <p className="preview-strip">Preview with sample data. No payment is taken.</p>;
}

const infoCopy: Record<string, string> = {
  "House Rules & Check-In": `Check-in is ${stayRules.checkInFrom}–${stayRules.checkInUntil} and checkout is by ${stayRules.checkOutBy}. Studios sleep two. No parties, events or smoking. Every guest uploads a passport or Emirates ID before arrival, and your self check-in guide comes on WhatsApp.`,
  "Privacy Policy":
    "This preview keeps what you type in this browser tab only, and clears it when the tab closes. Nothing is sent to The Nest unless you choose to send it on WhatsApp.",
  "Cancellation Policy": `Cancel at least ${stayRules.fullRefundDays} days before check-in for a full refund, or at least ${stayRules.halfRefundDays} days before for half. After that there is no refund. Sample policy until The Nest confirms the final terms.`,
  "Terms & Conditions":
    "The final booking terms are still being written by The Nest and will appear here before launch.",
};

/** Dialogs any page can open. */
export function SiteDialogs() {
  const { info, openInfo, ownerOpen, setOwnerOpen } = useSite();
  return (
    <>
      {ownerOpen && <OwnerForm onClose={() => setOwnerOpen(false)} />}
      {info && (
        <Dialog title={info} onClose={() => openInfo("")}>
          <p className="dialog-intro">
            {infoCopy[info] ??
              "This page isn’t connected in the preview. The Nest team can help over WhatsApp."}
          </p>
          <LinkButton
            href={whatsapp(`Hello The Nest, I’d like help with ${info.toLowerCase()}.`)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="whatsapp" />
            Ask on WhatsApp
          </LinkButton>
        </Dialog>
      )}
      <CookieConsent />
      <GuestSignIn />
      <OfflineBanner />
      <Toasts />
    </>
  );
}
