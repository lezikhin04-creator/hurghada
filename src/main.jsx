import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useHref, useLocation } from 'react-router-dom';
import '@fontsource-variable/montserrat';
import '@fontsource-variable/oswald';
import { groups, hero, jobs, properties, stories } from './content.js';
import { design, logoLayers } from './design-assets.js';
import { Icon, JobCard, ListingCard, NewsCard, PropertyCard } from './cards.jsx';
import { asset, catalogPath } from './catalog.js';
import { CatalogRoute, NotFound, SearchBar, SearchPage } from './catalog-pages.jsx';
import { AirportTransferContent, AirportTransferPage, ContactPage } from './service-pages.jsx';
import { AccountProvider, useAccount } from './account-store.jsx';
import { AccountActionLink, AuthDrawer } from './account-forms.jsx';
import { AccountPage, LogoutPage } from './account-pages.jsx';
import { AccountRequired, ApplicationRoute, ListingEditor, PropertyMessageRoute } from './listing-forms.jsx';
import './styles.css';
import './service.css';
import './account.css';

const navigation = [
  ['Things to do', 'activities'], ['News', 'news'], ['Night life', 'nightlife'],
  ['Food guide', 'food'], ['Real estate', 'real-estate'], ['Excursions', 'excursions'],
  ['Jobs', 'jobs'], ['Airport transfer', 'transfer'], ['Contact us', 'contact'],
];
const banners = [hero, stories[0].photo, groups.activities[0].photo, groups.excursions[0].photo];

function Logo() {
  return <Link to="/" className="brand" aria-label="Hurghada home">
    {logoLayers.map(([file, top, right, bottom, left], i) => {
      const offset = i < 2 ? 0 : 43.11;
      const scale = i < 2 ? 1 : .4099;
      return <span key={i} className={i === 0 ? 'brand__layer brand__layer--sun' : 'brand__layer'}
        style={{ inset: (offset + top * scale) + '% ' + right + '% ' + (100 - offset - (100 - bottom) * scale) + '% ' + left + '%' }}>
        <Icon file={file} />
      </span>;
    })}
  </Link>;
}

function Social({ footer = false }) {
  return <div className={footer ? 'social social--footer' : 'social'} aria-label="Social media">
    {design.social.map(([name, light, dark]) => <a href={'https://' + (name === 'Youtube' ? 'youtube' : name.toLowerCase()) + '.com'} key={name}
      target="_blank" rel="noreferrer" aria-label={name}><Icon file={footer ? dark : light} /></a>)}
  </div>;
}

function navTarget(id) {
  if (id === 'transfer') return '/airport-transfer';
  if (id === 'contact') return '/contact-us';
  return catalogPath(id === 'real-estate' ? 'properties' : id);
}

function Header({ open, background }) {
  const currentLocation = useLocation();
  const location = background || currentLocation;
  const { user } = useAccount();
  if (location.pathname === '/search') {
    return <header className="site-header site-header--search"><SearchBar closeTo={location.state?.from} /></header>;
  }
  return <header className="site-header">
    <Logo />
    <nav className="site-header__nav" aria-label="Main navigation">
      {navigation.map(([text, id]) => <NavLink className={'site-header__link site-header__link--' + id} key={id} to={navTarget(id)}>{text}</NavLink>)}
    </nav>
    <div className="site-header__actions">
      <div className="site-header__weather"><Icon file={design.weather} /><span>Hurghada, Red Sea </span>41° C</div>
      <Link to="/search" state={{from:location.pathname + location.search}} className="site-header__search" aria-label="Search">
        <Icon file={design.search} />
      </Link>
      <AccountActionLink to="/account" className="site-header__account" aria-label={user ? 'Personal area' : 'Log in'}><Icon file={design.user} /></AccountActionLink>
      <button type="button" aria-label="Menu" onClick={() => open({ kind: 'menu', title: 'Menu' })}><Icon file={design.menu} /></button>
      <span className="site-header__language">En <Icon file={design.triangle} /></span>
    </div>
  </header>;
}

function Hero({ open }) {
  const [active, setActive] = useState(0);
  return <section className="hero" aria-labelledby="hero-title">
    {active === 0 ? <picture className="hero__picture"><source media="(min-width: 1501px)" srcSet={asset('hero-desktop.jpg')} />
      <source media="(min-width: 701px)" srcSet={asset(design.hero)} />
      <img src={asset(hero.file)} alt="" fetchPriority="high" /></picture> : <img className="hero__background" src={asset(banners[active].file)} alt="" />}
    <div className={'hero__shade' + (active === 0 ? ' hero__shade--initial' : '')} aria-hidden="true" />
    <h1 id="hero-title" className="hero__title"><span>Welcome to</span><picture>
      <source media="(min-width: 1501px)" srcSet={asset('wordmark-desktop.png')} />
      <source media="(max-width: 700px)" srcSet={asset('wordmark-mobile.png')} />
      <img src={asset(design.title)} alt="Hurghada" />
    </picture></h1>
    <button className="hero__play" type="button" aria-label="Play Hurghada video" onClick={() => open({kind:'video', title:'Hurghada'})}><Icon file={design.play} /></button>
    <div className="hero__pagination" aria-label="Featured images">
      {banners.map((banner, i) => <button type="button" key={banner.file} aria-pressed={i === active} aria-label={'Show featured image ' + (i + 1)}
        onClick={() => setActive(i)}><span /></button>)}
    </div>
    <Social />
  </section>;
}

function Section({ id, title, children, seeAll = true }) {
  return <section id={id} className={'home-section home-section--' + id} aria-labelledby={id + '-title'}>
    <div className="home-section__heading">
      <h2 id={id + '-title'}>{title}</h2>
      {seeAll && <Link className="home-section__more" to={navTarget(id)}>See all</Link>}
    </div>
    {children}
  </section>;
}

function Cards({ id, title, items, ...actions }) {
  return <Section id={id} title={title}>
    <div className="card-track" tabIndex={0} aria-label={title + ' cards'}>
      {items.map(item => <ListingCard item={item} category={id} key={item.id} {...actions} />)}
    </div>
  </Section>;
}

function News() {
  return <Section id="news" title="Hurghada News">
    <div className="news-grid">
      {stories.map((item, index) => <NewsCard key={item.id} item={item} index={index} />)}
    </div>
  </Section>;
}

function Partners() {
  return <Section id="partners" title="Our Partners" seeAll={false}>
    <picture className="partners">
      <source media="(max-width:700px)" srcSet={asset('partners-mobile.png')} />
      <source media="(max-width:1500px)" srcSet={asset('partners-tablet.png')} />
      <img src={asset('partners-desktop.png')} loading="lazy" alt="Partner logos including Klarna, Amazon, Hiper, Elo, Chase, Citi, Skrill, Zapper, Sofort and Citadele" />
    </picture>
  </Section>;
}

function RealEstate(actions) {
  return <Section id="real-estate" title="Real Estate in Hurghada">
    <div className="property-list">
      {properties.map(item => <PropertyCard key={item.id} item={item} {...actions} />)}
    </div>
  </Section>;
}

function Jobs() {
  return <Section id="jobs" title="Jobs in Hurghada">
    <div className="jobs-grid">{jobs.map(item => <JobCard key={item.id} item={item} />)}</div>
  </Section>;
}

function AirportTransfer() {
  return <Section id="transfer" title="Hurghada Airport Transfers" seeAll={false}>
    <AirportTransferContent prefix="home-transfer" />
  </Section>;
}

function Footer({ open }) {
  return <footer className="site-footer" id="contact">
    <div className="site-footer__columns">
      <div><h2>Offer</h2>{['Public offer','Privacy policy','Terms of use','Cookie policy'].map(title => <button type="button" key={title} onClick={() => open({kind:'info',title})}>{title}</button>)}</div>
      <div><h2>Clients</h2>{['Reviews','About us'].map(title => <button type="button" key={title} onClick={() => open({kind:'info',title})}>{title}</button>)}<Link to="/contact-us">Contact</Link></div>
      <div className="site-footer__contact"><h2>Contacts</h2><p>Phone</p><a href="tel:+201021234800">+20 10 2123 4800</a><p>Email</p><a href="mailto:info@hurghada.com">info@hurghada.com</a><p>Social media</p><Social footer /></div>
    </div>
    <div className="site-footer__bottom"><span>All Rights Reserved. © 2023 Hurghada.com</span><span>Designed by Pazych Sergey</span></div>
  </footer>;
}

function Dialog({ dialog, panel, close }) {
  const [copied,setCopied] = useState(false);
  const shareHref = useHref(panel?.href || (panel?.item ? '/#' + panel.item.id : '/'));
  useEffect(() => setCopied(false), [panel]);
  return <dialog className="overlay" ref={dialog} aria-labelledby="overlay-title" onClick={event => { if (event.target === event.currentTarget) close(); }}>
    {panel && <div className="overlay__body">
      <div className="overlay__heading"><h2 id="overlay-title">{panel.title}</h2><button type="button" aria-label="Close" onClick={close}>×</button></div>
      {panel.kind === 'menu' && <nav className="overlay__menu">{navigation.map(([text,id]) => <Link key={id} to={navTarget(id)} onClick={close}>{text}</Link>)}</nav>}
      {panel.kind === 'video' && <p>The source video is currently unavailable.</p>}
      {panel.kind === 'info' && <p>This page is coming in a later release.</p>}
      {panel.kind === 'contact' && <p><a href="mailto:info@hurghada.com">info@hurghada.com</a></p>}
      {panel.kind === 'share' && <button className="outline-button" type="button" onClick={async () => {
        const link = new URL(shareHref, location.origin);
        try { await navigator.clipboard.writeText(link.href); setCopied(true); }
        catch { setCopied(false); window.prompt('Copy link',link.href); }
      }}>{copied ? 'Copied' : 'Copy link'}</button>}
    </div>}
  </dialog>;
}

function Home({ cardProps }) {
  return <>
    <Hero open={cardProps.open} />
    <Cards id="activities" title="Things to Do in Hurghada" items={groups.activities} {...cardProps} />
    <News />
    <Cards id="nightlife" title="Hurghada Night Life" items={groups.nightlife} {...cardProps} />
    <Partners />
    <Cards id="food" title="Food & Dining Guide in Hurghada" items={groups.food} {...cardProps} />
    <RealEstate {...cardProps} />
    <Jobs />
    <Cards id="excursions" title="Excursion in Hurghada" items={groups.excursions} {...cardProps} />
    <AirportTransfer />
  </>;
}

function App() {
  const [panel,setPanel] = useState(null);
  const { favorites, toggleFavorite, listings } = useAccount();
  const dialog = useRef(null);
  const location = useLocation();
  const authMode = ['login', 'register', 'reset-password'].find(mode => location.pathname === '/' + mode);
  const background = authMode ? location.state?.background : undefined;
  const visibleLocation = authMode ? background || '/' : location;
  const { pathname, hash } = typeof visibleLocation === 'string' ? { pathname: visibleLocation } : visibleLocation;
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  function open(info) {
    setPanel(info);
    if (!dialog.current.open) dialog.current.showModal();
  }
  function close() { dialog.current.close(); }
  const cardProps = {open,favorites,toggle:toggleFavorite};
  return <div className="site" id="top">
    <a className="skip-link" href="#content">Skip to content</a>
    <Header open={open} background={background} />
    <main id="content" tabIndex={-1}>
      <Routes location={visibleLocation}>
        <Route path="/" element={<Home cardProps={cardProps} />} />
        <Route path="/airport-transfer" element={<AirportTransferPage />} />
        <Route path="/contact-us" element={<ContactPage />} />
        <Route path="/search" element={<SearchPage cover={<Hero open={open} />} listings={listings} />} />
        <Route path="/account/:section?" element={<AccountRequired><AccountPage actions={cardProps} /></AccountRequired>} />
        <Route path="/logout" element={<LogoutPage />} />
        <Route path="/real-estate/new" element={<AccountRequired><ListingEditor kind="properties" /></AccountRequired>} />
        <Route path="/real-estate/:id/edit" element={<AccountRequired><ListingEditor kind="properties" /></AccountRequired>} />
        <Route path="/real-estate/:id/message" element={<AccountRequired><PropertyMessageRoute /></AccountRequired>} />
        <Route path="/jobs/new" element={<AccountRequired><ListingEditor kind="jobs" /></AccountRequired>} />
        <Route path="/jobs/:id/edit" element={<AccountRequired><ListingEditor kind="jobs" /></AccountRequired>} />
        <Route path="/jobs/:id/apply" element={<AccountRequired><ApplicationRoute /></AccountRequired>} />
        <Route path="/:slug/:id?" element={<CatalogRoute actions={cardProps} listings={listings} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </main>
    <Footer open={open} />
    <Dialog dialog={dialog} panel={panel} close={close} />
    {authMode && <AuthDrawer key={authMode} mode={authMode} background={background} />}
  </div>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter basename={import.meta.env.BASE_URL}><AccountProvider><App /></AccountProvider></BrowserRouter>);

