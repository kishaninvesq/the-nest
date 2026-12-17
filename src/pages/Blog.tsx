import { useState } from "react";
import { studioPath } from "../booking";
import { categories, posts, type Post } from "../content";
import { BrowsePage } from "../journey";
import { Button, Icon, IconButton, Kicker, Photo, price, studios } from "../nest";
import { Link } from "../router";
import { useSite } from "../store";
import { Contents, NewsletterForm, Supply } from "../ui";

const all = "All";
const pageSize = 9;
const to = (post: Post) => `/blog/${post.slug}`;

function PostCard({ post }: { post: Post }) {
  return (
    <article className="post-card">
      <Photo name={post.image} position={post.position} alt="" />
      <p className="property-number">{post.category}</p>
      <h3>
        <Link to={to(post)}>{post.title}</Link>
      </h3>
      <p>{post.excerpt}</p>
      <small>
        {post.minutes} min read · {post.date}
      </small>
    </article>
  );
}

function Newsletter() {
  return (
    <section className="journal-newsletter section-gap" aria-labelledby="newsletter-title">
      <div className="shell newsletter">
        <div className="newsletter-copy">
          <Kicker>The Nest Journal</Kicker>
          <h2 id="newsletter-title">
            Dubai stays &amp; owner insights, <strong>once a month.</strong>
          </h2>
        </div>
        <NewsletterForm id="journal" />
      </div>
    </section>
  );
}

export function BlogIndex() {
  const [category, setCategory] = useState(all);
  const [term, setTerm] = useState("");
  const [shown, setShown] = useState(pageSize);
  const wanted = term.trim().toLowerCase();
  const found = posts.filter(
    (post) =>
      (category === all || post.category === category) &&
      `${post.title} ${post.excerpt} ${post.category}`.toLowerCase().includes(wanted),
  );
  // The lead story only leads the full, unfiltered list.
  const plain = category === all && !wanted;
  const lead = plain ? found[0] : undefined;
  const rest = plain ? found.slice(1) : found;
  const visible = rest.slice(0, shown);
  return (
    <BrowsePage className="journal" newsletter={false}>
      <div className="shell">
        <header className="journal-head">
          <div>
            <Kicker>The Nest Journal</Kicker>
            <h1>
              Dubai, <strong>slowly.</strong>
            </h1>
            <p className="page-intro">Neighbourhood guides, stay tips and owner insights.</p>
          </div>
          <label>
            <span className="sr-only">Search the journal</span>
            <Icon name="search" size={18} />
            <input
              type="search"
              placeholder="Search guides"
              value={term}
              onChange={(event) => {
                setTerm(event.target.value);
                setShown(pageSize);
              }}
            />
          </label>
        </header>
        <div className="filter-chips" role="group" aria-label="Categories">
          {[all, ...categories].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => {
                setCategory(name);
                setShown(pageSize);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="sr-only" role="status">
          {found.length} articles
        </p>
        {lead && (
          <article className="lead-post">
            <Photo name={lead.image} position={lead.position} alt="" loading="eager" />
            <div>
              <p className="property-number">{lead.category}</p>
              <h2>
                <Link to={to(lead)}>{lead.title}</Link>
              </h2>
              <p>{lead.excerpt}</p>
              <small>
                {lead.minutes} min read · {lead.date}
              </small>
              <Link to={to(lead)} className="btn btn-secondary">
                Read the guide<span className="sr-only">: {lead.title}</span>
              </Link>
            </div>
          </article>
        )}
        {found.length ? (
          <>
            <h2 className="sr-only">Articles</h2>
            <div className="post-grid">
              {visible.slice(0, 6).map((post) => (
                <PostCard key={post.slug} post={post} />
              ))}
              {visible.length > 5 && (
                <aside className="concierge-strip dark grain" aria-label="Book a studio">
                  <p className="concierge-question">Planning a stay in JVC?</p>
                  <Link to="/stays" className="btn btn-primary">
                    See all 8 studios
                  </Link>
                </aside>
              )}
              {visible.slice(6).map((post) => (
                <PostCard key={post.slug} post={post} />
              ))}
            </div>
            <div className="load-more">
              {visible.length < rest.length && (
                <Button variant="secondary" onClick={() => setShown(shown + pageSize)}>
                  Load more articles
                </Button>
              )}
              <p role="status">
                Showing {visible.length + (lead ? 1 : 0)} of {found.length}
              </p>
            </div>
          </>
        ) : (
          <div className="empty-results" role="status">
            <h2>No guides match “{term.trim()}”.</h2>
            <p>Try “Marina” or browse JVC guides.</p>
            <Button
              onClick={() => {
                setTerm("");
                setCategory(categories[0]);
              }}
            >
              Browse JVC guides
            </Button>
          </div>
        )}
      </div>
      <Newsletter />
    </BrowsePage>
  );
}

const chapters: [string, string][] = [
  ["what-its-like", "What JVC is like"],
  ["getting-around", "Getting around"],
  ["first-day", "Your first day"],
  ["where-to-stay", "Where to stay"],
];
/** One article that uses every block, as a pattern for the rest. */
function SampleArticle() {
  const { currency } = useSite();
  const studio = studios[0];
  return (
    <>
      <p>
        <Supply>Sample article. The Nest to write the final text</Supply>
      </p>
      <section id="what-its-like">
        <h2>What JVC is like</h2>
        <p>
          Jumeirah Village Circle is laid out in rings, with homes, small parks and shops between
          them. It’s a place where people live, so mornings are about school runs and coffee rather
          than queues.
        </p>
        <blockquote>You come home to a neighbourhood, not a lobby.</blockquote>
        <p>
          That makes it a good base if you want a quiet evening after a busy day elsewhere in the
          city.
        </p>
        <figure>
          <Photo name="pool" alt="Outdoor pool lined with parasols and residences" />
          <figcaption>Most buildings have a pool of their own. Illustrative photo.</figcaption>
        </figure>
      </section>
      <section id="getting-around">
        <h2>Getting around</h2>
        <p>Most visitors combine taxis or ride apps with the metro.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Ways to get around">
          <table>
            <thead>
              <tr>
                <th scope="col">Way</th>
                <th scope="col">Good for</th>
                <th scope="col">Know before you go</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Taxi or ride app</th>
                <td>Evenings and short trips</td>
                <td>Busier at rush hour</td>
              </tr>
              <tr>
                <th scope="row">Bus and metro</th>
                <td>Longer trips on a budget</td>
                <td>Carry a transit card</td>
              </tr>
              <tr>
                <th scope="row">Rental car</th>
                <td>Day trips</td>
                <td>Ask us about parking first</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="tip-box">
          <strong>Tip</strong>
          <p>
            Save your building’s location before you land. It helps the driver find the entrance.
          </p>
        </div>
      </section>
      <section id="first-day">
        <h2>Your first day</h2>
        <p>Keep it simple.</p>
        <ol>
          <li>Open the check-in guide we send on WhatsApp and let yourself in.</li>
          <li>Pick up water, fruit and coffee for the morning.</li>
          <li>Walk one ring of the neighbourhood before sunset.</li>
        </ol>
        <div className="photo-pair">
          <Photo name="welcome" position="30% 50%" alt="Coffee on a wooden welcome tray" />
          <Photo name="ivory" position="72% 50%" alt="Breakfast table beside balcony doors" />
        </div>
        <h3>If you arrive at night</h3>
        <p>Tell us your flight time when you book, and we’ll confirm your arrival on WhatsApp.</p>
      </section>
      <section id="where-to-stay">
        <h2>Where to stay</h2>
        <p>Our studios are in two JVC buildings, each with a pool and gym.</p>
        <article className="inline-studio">
          <Photo name={studio.img} position={studio.position} alt="" />
          <div>
            <p className="property-number">{studio.building}</p>
            <strong>{studio.name}</strong>
            <p>From {price(studio.aed, currency)} / night</p>
            <Link to={studioPath(studio)}>
              View studio<span className="sr-only">: {studio.name}</span>
            </Link>
          </div>
        </article>
      </section>
    </>
  );
}

export function BlogArticle({ post }: { post: Post }) {
  const { currency, showToast } = useSite();
  const full = post === posts[0];
  const url = window.location.href;
  const cheapest = studios.reduce((low, studio) => (studio.aed < low.aed ? studio : low));
  const next = [
    ...posts.filter((one) => one.category === post.category && one !== post),
    ...posts.filter((one) => one.category !== post.category),
  ].slice(0, 3);
  return (
    <BrowsePage className="article-page" newsletter={false}>
      <header className="article-head">
        <nav aria-label="Breadcrumb">
          <Link to="/blog">Journal</Link> / <span>{post.category}</span>
        </nav>
        <h1>{post.title}</h1>
        <p>{post.excerpt}</p>
        <div>
          <span className="avatar" aria-hidden="true">
            N
          </span>
          <p>
            <strong>The Nest team</strong>
            Updated {post.date} · {post.minutes} min read
          </p>
          <IconButton
            icon="copy"
            label="Copy link"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(url)
                .then(() => showToast({ message: "Link copied" }));
            }}
          />
          {(
            [
              ["whatsapp", "Share on WhatsApp", `https://wa.me/?text=${encodeURIComponent(url)}`],
              [
                "linkedin",
                "Share on LinkedIn",
                `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
              ],
            ] as const
          ).map(([icon, label, href]) => (
            <a
              key={icon}
              className="icon-btn"
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label}
            >
              <Icon name={icon} />
            </a>
          ))}
        </div>
      </header>
      <figure className="shell article-cover">
        <Photo name={post.image} position={post.position} alt="" loading="eager" />
        <figcaption>Illustrative photo</figcaption>
      </figure>
      <div className={`shell article-grid ${full ? "" : "no-toc"}`}>
        {full && <Contents items={chapters} path={to(post)} />}
        <div className="article-body">
          {full ? (
            <SampleArticle />
          ) : (
            <p>
              This guide hasn’t been written yet. The{" "}
              <Link to={to(posts[0])}>first-timer’s guide to JVC</Link> shows how a finished article
              looks. <Supply>The Nest to write this article</Supply>
            </p>
          )}
          <footer>
            <p className="result-tags">
              {[post.category, "JVC", "Dubai"].map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </p>
            <div className="author-box">
              <span className="avatar" aria-hidden="true">
                N
              </span>
              <p>
                <strong>The Nest team</strong>
                We look after holiday homes in JVC and write about the place we work in.
              </p>
            </div>
          </footer>
        </div>
        <aside className="stay-card" aria-label="Stay in JVC">
          <Photo name={cheapest.img} position={cheapest.position} alt="" />
          <strong>Stay in JVC</strong>
          <p>From {price(cheapest.aed, currency)} / night</p>
          <Link to="/stays" className="btn btn-primary btn-md">
            See studios
          </Link>
        </aside>
      </div>
      <section className="shell section-gap" aria-labelledby="next-title">
        <h2 id="next-title">
          Keep <strong>reading</strong>
        </h2>
        <div className="post-grid">
          {next.map((one) => (
            <PostCard key={one.slug} post={one} />
          ))}
        </div>
      </section>
      <Newsletter />
    </BrowsePage>
  );
}
