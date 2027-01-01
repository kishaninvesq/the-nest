import { lazy, Suspense, useEffect, useRef, type JSX } from "react";
import { studioBySlug } from "./booking";
import { buildingPages, posts } from "./content";
import { DesignSpec } from "./DesignSpec";
import { BlogArticle, BlogIndex } from "./pages/Blog";
import BuildingPage from "./pages/BuildingPage";
import CheckIn from "./pages/CheckIn";
import Checkout from "./pages/Checkout";
import Contact from "./pages/Contact";
import Confirmed from "./pages/Confirmed";
import Landing from "./pages/Landing";
import Help from "./pages/Help";
import { About, CancellationPolicy, HouseRules, Legal } from "./pages/Info";
import ListYourProperty from "./pages/ListYourProperty";
import ManageBooking from "./pages/ManageBooking";
import OwnerLogin from "./pages/OwnerLogin";
import OwnerPassword from "./pages/OwnerPassword";
import Saved from "./pages/Saved";
import Stays from "./pages/Stays";
import StudioPage from "./pages/StudioPage";
import Templates from "./pages/Templates";
import { ErrorBoundary, Maintenance, NotFound, ServerError } from "./pages/System";
import { figmaView } from "./figma/view";
import { scrollToHash, usePath } from "./router";
import { SiteDialogs } from "./site";
import { SiteProvider } from "./store";

/** The team's admin. Loaded only when someone opens it, so guests never download it. */
const Hq = lazy(() => import("./hq/Hq"));
/** The owner portal, on the same parts as HQ and loaded the same way. */
const OwnerApp = lazy(() => import("./owner/OwnerApp"));
/** Every component and background on one page, for copying into Figma. */
const FigmaKit = lazy(() => import("./figma/Kit"));
const ListingPage = lazy(() => import("./owner/ListingPage"));

/** Pages with one fixed address. */
const simple: Record<string, [string, () => JSX.Element]> = {
  "/": ["Curated Holiday Homes in Dubai", () => <Landing />],
  "/stays": ["All stays in JVC", () => <Stays />],
  "/manage-booking": ["Manage my booking", () => <ManageBooking />],
  "/list-your-property": ["List your property", () => <ListYourProperty />],
  "/owner-login": ["Owner portal", () => <OwnerLogin />],
  "/owner-login/forgot": ["Reset your password", () => <OwnerPassword key="forgot" step="forgot" />],
  "/owner-login/reset": ["Set a new password", () => <OwnerPassword key="reset" step="reset" />],
  "/blog": ["The Nest Journal", () => <BlogIndex />],
  "/help": ["Help center", () => <Help />],
  "/house-rules": ["House rules & check-in", () => <HouseRules />],
  "/cancellation-policy": ["Cancellation policy", () => <CancellationPolicy />],
  "/contact": ["Contact The Nest | Holiday Homes in JVC, Dubai", () => <Contact />],
  "/about": ["About us", () => <About />],
  "/terms": ["Terms & conditions", () => <Legal key="terms" page="terms" />],
  "/privacy": ["Privacy policy", () => <Legal key="privacy" page="privacy" />],
  "/cookies": ["Cookie policy", () => <Legal key="cookies" page="cookies" />],
  "/saved": ["Saved studios", () => <Saved />],
  "/templates": ["Message templates", () => <Templates />],
  "/error": ["Something went wrong", () => <ServerError />],
  "/maintenance": ["Back soon", () => <Maintenance />],
};

/** The page for a path, and its browser-tab title. */
function route(path: string) {
  const [section, id, step] = path.slice(1).split("/");
  const studio = id ? studioBySlug(id) : undefined;
  if (section === "hq")
    return {
      title: "HQ",
      page: (
        <Suspense fallback={null}>
          <Hq path={path} />
        </Suspense>
      ),
    };
  if (section === "owner")
    return {
      title: id === "sign-up" ? "Become an owner" : "Owner portal",
      page: (
        <Suspense fallback={null}>
          <OwnerApp path={path} />
        </Suspense>
      ),
    };
  if (section === "figma" && !id)
    return {
      title: "Figma kit",
      page: (
        <Suspense fallback={null}>
          <FigmaKit />
        </Suspense>
      ),
    };
  if (section === "listing" && id)
    return {
      title: "Stay in JVC",
      page: (
        <Suspense fallback={null}>
          <ListingPage id={id} />
        </Suspense>
      ),
    };
  if (path in simple) return { title: simple[path][0], page: simple[path][1]() };
  const building = buildingPages.find(({ slug }) => section === "stays" && slug === id);
  if (building && !step)
    return {
      title: `${building.name}, JVC`,
      page: <BuildingPage key={building.slug} building={building} />,
    };
  const post = posts.find(({ slug }) => section === "blog" && slug === id);
  if (post) return { title: post.title, page: <BlogArticle key={post.slug} post={post} /> };
  if (section === "stays" && studio && !step)
    return { title: studio.name, page: <StudioPage key={studio.id} studio={studio} /> };
  if (section === "book" && studio) {
    if (!step) return { title: "Your stay", page: <Checkout studio={studio} step={1} /> };
    if (step === "details")
      return { title: "Guest details", page: <Checkout studio={studio} step={2} /> };
    if (step === "payment")
      return { title: "Payment", page: <Checkout studio={studio} step={3} /> };
  }
  if (section === "booking" && id && step === "confirmed")
    return { title: "Booking confirmed", page: <Confirmed reference={id} /> };
  if (section === "booking" && id && step === "check-in")
    return { title: "Pre-arrival check-in", page: <CheckIn reference={id} /> };
  return { title: "Not found", page: <NotFound studio={section === "stays"} /> };
}

export default function App() {
  const path = usePath();
  const query = new URLSearchParams(window.location.search);
  const rtl = query.get("direction") === "rtl";
  const spec = query.get("view") === "spec";
  const { title, page } = route(path);
  const admin = path.split("/")[1] === "hq" || (path.split("/")[1] === "owner" && path.split("/")[2] !== "sign-up");
  const firstPath = useRef(path);
  useEffect(() => {
    if (figmaView) void import("./figma/prepare").then(({ start }) => start());
  }, []);
  useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }, [rtl]);
  useEffect(() => {
    // A title with its own bar already names the brand.
    document.title = title.includes(" | ") ? title : `The Nest | ${title}`;
  }, [title]);
  // Moving between pages puts keyboard and screen reader users at the top of the new one.
  useEffect(() => {
    if (window.location.hash) scrollToHash();
    else if (firstPath.current !== path)
      document.getElementById("main")?.focus({ preventScroll: true });
    firstPath.current = path;
  }, [path]);
  return (
    <SiteProvider>
      <ErrorBoundary key={admin ? "hq" : path}>{spec ? <DesignSpec /> : page}</ErrorBoundary>
      {!admin && path !== "/figma" && <SiteDialogs />}
    </SiteProvider>
  );
}
