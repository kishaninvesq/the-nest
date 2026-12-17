import { Component, type ReactNode } from "react";
import { BrowsePage } from "../journey";
import { Button, Icon, LinkButton, studios, whatsapp, Wordmark } from "../nest";
import { Link } from "../router";
import { PropertyCard } from "../sections";
import { Supply } from "../ui";

export function NotFound({ studio = false }: { studio?: boolean }) {
  return (
    <BrowsePage className="system-page">
      <div className="system-copy">
        <p className="big-number" aria-hidden="true">
          404
        </p>
        <h1>{studio ? "This studio isn’t listed anymore." : "This door doesn’t open."}</h1>
        <p>
          {studio
            ? "It may have been renamed or taken down. These are still here:"
            : "The page may have moved. Try one of these:"}
        </p>
        <div>
          <Link to="/stays" className="btn btn-primary">
            See all studios
          </Link>
          <Link to="/" className="btn btn-secondary">
            Go home
          </Link>
          <Link to="/help" className="btn btn-secondary">
            Help center
          </Link>
        </div>
      </div>
      <div className="shell property-grid">
        {studios.slice(0, 3).map((one) => (
          <PropertyCard key={one.id} studio={one} />
        ))}
      </div>
    </BrowsePage>
  );
}

/** Stands alone without the site's header or footer, in case one of them is what broke. */
function Bare({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="system-page is-bare" id="main" tabIndex={-1}>
      <Wordmark />
      <div className="system-copy">
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
const urgent = (
  <LinkButton
    href={whatsapp("Hello The Nest, the website isn’t working and I need help.")}
    target="_blank"
    rel="noreferrer"
  >
    <Icon name="whatsapp" />
    Message us on WhatsApp
  </LinkButton>
);
export function ServerError() {
  return (
    <Bare title="Something went wrong on our side.">
      <p>Try again in a moment. If it keeps happening, we’ll help you directly.</p>
      <div>
        <Button onClick={() => window.location.reload()}>Try again</Button>
        {urgent}
      </div>
    </Bare>
  );
}
export function Maintenance() {
  return (
    <Bare title="We’re polishing a few things.">
      <p>
        Back by <Supply>[time]</Supply> (Dubai time). For urgent help with a booking, message us.
      </p>
      <div>{urgent}</div>
    </Bare>
  );
}

/** Shows the error page when any page crashes, instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <ServerError /> : this.props.children;
  }
}
