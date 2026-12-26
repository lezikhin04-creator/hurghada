import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CardActions, Facts, Icon, JobCard, ListingCard, NewsCard, Photo, PropertyCard, Rating } from './cards.jsx';
import { asset, catalogPath, catalogPhoto, detailPath, listingFormPath, lookupCatalog, normalize, numeric, searchCatalogs, withPublished } from './catalog.js';
import { Booking } from './booking.jsx';
import { AccountActionLink } from './account-forms.jsx';
import { useAccount } from './account-store.jsx';
import './catalog.css';

const filters = {
  properties: [
    ['deal', 'Rent or sale', ['Rent', 'Sale']],
    ['location', 'Location', ['El Gouna', 'Sahl Hasheesh', 'Makadi']],
    ['beds', 'Beds', ['2 beds', '3 beds', '4 beds']],
    ['bathrooms', 'Bathrooms', ['1 bathroom', '2 bathrooms']],
    ['price', 'Price', ['Under $3,000', '$3,000 and above']],
  ],
  jobs: [
    ['level', 'Career level', ['Entry level', 'Experienced']],
    ['category', 'Job category', ['Business', 'Healthcare', 'Hospitality', 'Technology and media']],
    ['type', 'Job type', ['Full time', 'Part time']],
    ['location', 'Location', ['Hurghada', 'Red Sea']],
    ['salary', 'Salary', ['Confidential', 'Not listed']],
  ],
  excursions: [
    ['special', 'Special', ['Free cancellation', 'Pickup available', 'Small group']],
    ['category', 'Trip type', ['Day Trip', 'Adventure', 'Water Activity']],
    ['duration', 'Duration', ['Under 10 hours', '10 hours and above']],
    ['reviews', 'Reviews', ['100 reviews and above', 'Under 100 reviews']],
    ['price', 'Price', ['Under $2,000', '$2,000 and above']],
  ],
};

function matches(item, [field, value]) {
  if (field === 'category') return normalize(item.category || item.badge) === normalize(value);
  if (field === 'deal') return normalize(item.badge) === normalize(value);
  if (field === 'type' || field === 'level') return normalize(item[field]) === normalize(value);
  if (field === 'location') {
    const location = normalize(item.location || item.facts?.[0]);
    return location.replace(/\bal gouna\b/, 'el gouna').includes(normalize(value));
  }
  if (field === 'salary') return (item.detail?.facts.find(([label]) => label === 'Salary')?.[1] || 'Not listed') === value;
  if (field === 'special') return item.facts?.some(fact => normalize(fact) === normalize(value));
  if (field === 'beds' || field === 'bathrooms') {
    const unit = field === 'beds' ? /beds?$/i : /bathrooms?$/i;
    return item.facts?.some(fact => unit.test(fact) && numeric(fact) === numeric(value));
  }
  if (field === 'duration') {
    const hours = numeric(item.facts?.find(fact => /hours?/i.test(fact)));
    return hours !== null && (value.startsWith('Under') ? hours < 10 : hours >= 10);
  }
  if (field === 'reviews' || field === 'price') {
    const amount = numeric(field === 'price' ? item.price : item.rating);
    const limit = numeric(value);
    return amount !== null && (value.startsWith('Under') ? amount < limit : amount >= limit);
  }
  return true;
}

function compareItems(a, b, sort) {
  if (sort === 'popular') return (numeric(b.rating) ?? 0) - (numeric(a.rating) ?? 0);
  if (sort === 'price') return (numeric(a.price) ?? Infinity) - (numeric(b.price) ?? Infinity);
  if (sort === 'date') {
    const first = a.date ? -(Date.parse(a.date) || 0) : (numeric(a.posted) ?? 0);
    const next = b.date ? -(Date.parse(b.date) || 0) : (numeric(b.posted) ?? 0);
    return first - next;
  }
  if (sort === 'title') return a.title.localeCompare(b.title, 'en');
  return 0;
}

function Breadcrumbs({ category, item, backTo }) {
  return <nav className="breadcrumbs" aria-label="Breadcrumb">
    <Link to="/">Main page</Link>
    {item ? <>
      <Link to={backTo || catalogPath(category.key)}>{category.title} in Hurghada</Link>
      <span aria-current="page">{item.title}</span>
    </> : <span aria-current="page">{category ? category.title + ' in Hurghada' : 'Search'}</span>}
  </nav>;
}

function CatalogBanner({ label, photo, widePhoto, bright = false }) {
  return <div className={'catalog-banner' + (bright ? ' catalog-banner--light' : '')}>
    {widePhoto ? <picture className="photo">
      <source media="(min-width: 1501px)" srcSet={asset(widePhoto)} />
      <img className="photo__image" src={asset(photo.file)} alt="" />
    </picture> : <Photo photo={photo} loading="eager" />}
    <div className="catalog-banner__name">
      <h1>{label}<strong>Hurghada</strong></h1>
    </div>
  </div>;
}

function FilterForm({ schema, params, setParams }) {
  const signature = schema.map(([field]) => params.get(field) || '').join('|');
  return <form key={signature} className="filter-form" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams(params);
    for (const [key] of schema) {
      const value = data.get(key);
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('page');
    setParams(next);
  }}>
    <span className="filter-form__heading">Filters</span>
    <div className="filter-form__fields">
      {schema.map(([field, label, options]) => <label key={field} className="filter-form__field">
        <span className="visually-hidden">{label}</span>
        <select name={field} defaultValue={options.includes(params.get(field)) ? params.get(field) : ''}>
          <option value="">{label}</option>
          {options.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>)}
      <button type="submit" className="outline-button">Search</button>
    </div>
  </form>;
}

export function CardList({ category, items, actions }) {
  const { key, kind } = category;
  if (kind === 'news') return <div className="catalog-list catalog-list--news">{items.map((item,i) => <NewsCard key={item.id} item={item} index={i} />)}</div>;
  if (kind === 'jobs') return <div className="jobs-grid">{items.map(item => <JobCard key={item.id} item={item} />)}</div>;
  if (kind === 'properties') return <div className="property-list">{items.map(item => <PropertyCard key={item.id} item={item} {...actions} />)}</div>;
  return <div className={'catalog-list catalog-list--cards catalog-list--' + key}>
    {items.map(item => <ListingCard key={item.id} category={key} item={item} {...actions} />)}
  </div>;
}

function Catalog({ category, actions }) {
  const [params, setParams] = useSearchParams();
  const schema = filters[category.key];
  const sort = params.get('sort') || 'featured';
  const selected = params.get('category') || '';
  const filterKeys = new Set((schema || [['category']]).map(([key]) => key));
  const active = Array.from(params).filter(([field, value]) => filterKeys.has(field) && value);
  const items = category.items.filter(item => active.every(filter => matches(item, filter))).sort((a,b) => compareItems(a,b,sort));
  const size = category.kind === 'jobs' ? 8 : category.key === 'excursions' ? 6 : 9;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const requested = Number(params.get('page'));
  const page = Number.isInteger(requested) ? Math.min(Math.max(1,requested),pages) : 1;
  function choose(field, value) {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (value) next.set(field, value);
    else next.delete(field);
    setParams(next);
  }
  function goPage(nextPage) {
    choose('page', nextPage === 1 ? '' : nextPage);
    document.getElementById('catalog-results')?.scrollIntoView({block:'start'});
  }

  return <div className="catalog-page">
    <CatalogBanner label={category.title + ' in'} photo={category.hero} widePhoto={category.widePhoto}
      bright={category.key === 'properties'} />
    <div className="catalog-shell">
      <Breadcrumbs category={category} />
      <div className="catalog-tools">
        <h2>{category.filterPrompt}</h2>
        {schema ? <FilterForm schema={schema} params={params} setParams={setParams} /> :
          <div className="category-chips" aria-label="Categories">
            {category.categories.map(value => <button type="button" key={value}
              aria-pressed={selected === value} onClick={() => choose('category', selected === value ? '' : value)}>{value}</button>)}
          </div>}
        <div className="catalog-tools__summary">
          {['properties', 'jobs'].includes(category.key) && <AccountActionLink className="outline-button catalog-tools__add"
            to={listingFormPath(category.key)}>＋ Add ad</AccountActionLink>}
          {schema && <label className="catalog-tools__sort">Sort by
            <select value={sort} onChange={event=>choose('sort',event.target.value)}>
              <option value="featured">Featured</option>
              {category.key === 'jobs' && <option value="date">Date</option>}
              {category.key !== 'jobs' && <option value="popular">Most reviewed</option>}
              {category.key !== 'jobs' && <option value="price">Lowest price</option>}
              <option value="title">Name</option>
            </select>
          </label>}
          {active.length > 0 && <button type="button" className="catalog-tools__reset" onClick={() => setParams(sort !== 'featured' ? {sort} : {})}>Clear filters</button>}
          {schema && <p className="catalog-tools__count" role="status">Results: {items.length}</p>}
        </div>
      </div>
      <section id="catalog-results" aria-label={category.title + ' results'}>
        {items.length ? <CardList category={category} items={items.slice((page-1)*size,page*size)} actions={actions} /> :
          <div className="catalog-empty" role="status"><h2>No results</h2><p>Try another category or clear your filters.</p></div>}
      </section>
      {pages > 1 && <nav className="catalog-pagination" aria-label="Catalog pages">
        {Array.from({length:pages},(_,i)=> <button key={i} type="button" aria-current={page===i+1?'page':undefined}
          onClick={()=>goPage(i+1)}>{i+1}</button>)}
      </nav>}
    </div>
  </div>;
}

function Gallery({ photos, badge, title }) {
  const [current,setCurrent] = useState(0);
  const shown = photos[current] || photos[0];
  if (!shown) return null;
  const step = delta => setCurrent((current + delta + photos.length) % photos.length);
  return <div className="gallery" aria-label={title + ' gallery'}>
    <div className="gallery__main">
      <Photo photo={shown} loading="eager" />
      {badge && <span className="card-image__badge">{badge}</span>}
      {photos.length > 1 && <>
        <button className="gallery__previous" type="button" aria-label="Previous photo" onClick={()=>step(-1)}>‹</button>
        <button className="gallery__next" type="button" aria-label="Next photo" onClick={()=>step(1)}>›</button>
      </>}
    </div>
    {photos.length > 1 && <div className="gallery__thumbnails">
      {photos.map((photo,i) => <button type="button" key={catalogPhoto(photo)} aria-label={'Show photo ' + (i+1)} aria-pressed={i===current}
        onClick={()=>setCurrent(i)}><img alt="" src={catalogPhoto(photo)} loading="lazy" /></button>)}
    </div>}
  </div>;
}

function Detail({ category, item, actions }) {
  const location = useLocation();
  const { user } = useAccount();
  const { detail, title, summary, rating, facts, price, photo } = item;
  const isJob = category.key === 'jobs';
  const split = ['properties', 'excursions'].includes(category.key);
  const hero = detail?.hero || category.hero;
  const photos = Array.from(new Map((detail?.gallery?.length ? detail.gallery : [photo]).filter(Boolean).map(image => [catalogPhoto(image),image])).values());
  const details = detail?.facts?.length ? detail.facts : [['Location',item.location],['Posted',item.posted],['Job type',item.type]];
  const related = category.items.filter(entry => entry.id !== item.id).slice(0, category.kind === 'properties' ? 1 : 3);
  const isOwner = Boolean(item.ownerId && item.ownerId === user?.id);
  const backTo = location.state?.catalogUrl;
  return <article className={'detail-page detail-page--' + category.key}>
    {!isJob && <CatalogBanner label={title} photo={hero} bright={category.key === 'properties'} />}
    <div className="catalog-shell">
      <Breadcrumbs category={category} item={item} backTo={backTo} />
      {location.state?.listingNotice && <p className="listing-notice" role="status">{location.state.listingNotice}</p>}
      {location.state?.searchUrl && <Link className="detail-page__back" to={location.state.searchUrl}
        state={{ from: location.state.searchFrom }}>← Back to search results</Link>}
      {isJob ? <div className="detail-page__job">
        <div>
          <div className="detail-page__job-heading">
            <h1 className="detail-page__title">{title}</h1>
            <div className="detail-page__actions detail-page__actions--job"><CardActions item={item} href={detailPath('jobs',item)} {...actions} /></div>
          </div>
          <dl className="detail-page__definition">{details.filter(([,value]) => value).map(([name,value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          <section className="detail-page__description"><h2>Job Description</h2>{(detail?.paragraphs?.length ? detail.paragraphs : [summary]).filter(Boolean).map(p=><p key={p}>{p}</p>)}</section>
          {!!detail?.responsibilities?.length && <section className="detail-page__description"><h2>Job responsibilities</h2><ul>{detail.responsibilities.map((entry, index) => <li key={index}>{entry}</li>)}</ul></section>}
          <div className="detail-page__cta">{isOwner ? <Link className="outline-button" to={listingFormPath('jobs',item.id)}>Edit ad</Link> :
            <AccountActionLink className="outline-button" to={detailPath('jobs',item) + '/apply'}>Apply for job</AccountActionLink>}</div>
        </div>
        <aside className="detail-page__aside">
          {(item.logoSrc || item.logo) && <img alt="" src={item.logoSrc || asset(item.logo)} />}
          <h2>Related jobs</h2>
          {related.map(entry=><Link key={entry.id} to={detailPath('jobs',entry)}>{entry.title}</Link>)}
        </aside>
      </div> : <div className={'detail-page__grid' + (split ? ' detail-page__grid--split' : '')}>
        {split && <Gallery key={item.id} photos={photos} badge={item.badge} title={title} />}
        <div className="detail-page__title-block">
          <h2 className="detail-page__title">{title}</h2>
          <div className="detail-page__actions"><CardActions item={item} href={detailPath(category.key,item)} {...actions} /></div>
          <Rating label={rating} />
          {item.date && <p className="detail-page__date">{item.date}</p>}
          {(detail?.intro || summary) && <p className="detail-page__intro">{detail?.intro || summary}</p>}
          {detail?.highlights?.length > 0 && <ul className="detail-page__highlights">
            {detail.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}
          </ul>}
          <Facts facts={facts} />
          {price && <strong className="detail-page__price">{price}</strong>}
          {category.key === 'properties' && <div className="property__actions">
            {isOwner ? <Link className="outline-button" to={listingFormPath('properties',item.id)}>Edit ad</Link> : <>
              <a className="outline-button" href={item.phone ? 'tel:' + item.phone.replace(/[^+\d]/g, '') : 'tel:+201021234800'}>Call</a>
              <AccountActionLink className="outline-button" to={detailPath('properties',item) + '/message'}>Message</AccountActionLink>
            </>}
          </div>}
          {item.ownerId && category.key === 'properties' && <dl className="detail-page__definition">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
          {category.key === 'excursions' && <Booking item={item} />}
          {detail?.map && <img className="detail-page__map" alt="Location map from the design" src={asset(detail.map.file)} loading="lazy" />}
        </div>
        {!split && <Gallery key={item.id} photos={photos} badge={item.badge} title={title} />}
        {detail?.paragraphs?.length > 0 && <section className="detail-page__description"><h2>{split ? 'Full Description' : 'About'}</h2>
          {detail.paragraphs.map(p=><p key={p}>{p}</p>)}
        </section>}
        {!!detail?.facilities?.length && <section className="detail-page__description"><h2>Services and facilities</h2><ul>{detail.facilities.map((entry, index) => <li key={index}>{entry}</li>)}</ul></section>}
      </div>}
      {!!detail?.reviews?.length && <section className="detail-page__reviews" aria-labelledby="detail-reviews">
        <h2 id="detail-reviews">Reviews</h2>
        <Rating label={rating} />
        <div className="detail-page__review-grid">
          {detail.reviews.map(review => <article key={review.author}>
            <h3>{review.author}</h3><p className="detail-page__date">{review.date}</p><p>{review.body}</p>
          </article>)}
        </div>
      </section>}
      {!!related.length && <section className="detail-page__related"><h2>Recommended</h2><CardList items={related} category={category} actions={actions} /></section>}
    </div>
  </article>;
}

export function CatalogRoute({ actions, listings }) {
  const { slug, id } = useParams();
  const original = lookupCatalog(slug);
  const category = original && withPublished(original, listings);
  const item = category?.index.get(id);
  useEffect(() => {
    document.title = (item?.title || category?.title || 'Page not found') + ' — Hurghada';
    return () => { document.title = 'Hurghada — Red Sea City Guide'; };
  }, [category?.title, item?.title]);
  if (!category || (id && !item)) return <NotFound />;
  return item ? <Detail key={item.id} category={category} item={item} actions={actions} /> : <Catalog key={slug} category={category} actions={actions} />;
}

export function SearchBar({ closeTo }) {
  const [params,setParams] = useSearchParams();
  const location = useLocation();
  const query = params.get('q') ?? '';
  const [draft,setDraft] = useState(query);
  useEffect(() => setDraft(query),[query]);
  return <form className="search-bar" onSubmit={event => {
    event.preventDefault();
    setParams(draft.trim() ? {q:draft.trim()} : {}, {state:location.state});
    window.scrollTo({ top: 0, behavior: 'instant' });
  }}>
    <label className="visually-hidden" htmlFor="catalog-search">Search all categories</label>
    <div className="search-bar__field">
      <button type="submit" aria-label="Search"><Icon file="308e0c30371bf6b4.svg" /></button>
      <input autoFocus id="catalog-search" type="search" value={draft} onChange={event=>setDraft(event.target.value)} placeholder="Where are you going?" />
    </div>
    <Link className="search-bar__close" to={closeTo || '/'} aria-label="Close search">×</Link>
  </form>;
}

export function SearchPage({ cover, listings }) {
  const [params] = useSearchParams();
  const location = useLocation();
  const query = params.get('q') ?? '';
  if (!query) return cover;
  const results = searchCatalogs(query, listings);
  return <div className="search-page">
    <div className="catalog-shell">
      <Breadcrumbs />
      <h1>Search the city guide</h1>
      <p className="search-page__count" role="status">{results.length} results for “{query}”</p>
      {!results.length && <p>Try a different place, activity or keyword.</p>}
      <ul className="search-page__results">
        {results.map(({category,item}) => <li key={category.key + item.id}>
          <Link to={detailPath(category.key,item)} state={{ searchUrl:'/search?' + params.toString(), searchFrom:location.state?.from }}>
            {item.photo && <img alt="" src={catalogPhoto(item.photo)} loading="lazy" />}
            <div><span>{category.title}</span><h3>{item.title}</h3>{item.summary && <p>{item.summary}</p>}</div>
          </Link>
        </li>)}
      </ul>
    </div>
  </div>;
}

export function NotFound() {
  return <div className="not-found"><h1>Page not found</h1><Link className="outline-button" to="/">Back to Hurghada</Link></div>;
}
