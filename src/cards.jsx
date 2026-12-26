import { Link, useLocation } from 'react-router-dom';
import { asset, catalogPath, catalogPhoto, detailPath } from './catalog.js';
import { AccountActionLink } from './account-forms.jsx';

function useDetailLink(category, item) {
  const location = useLocation();
  return {
    to: detailPath(category, item),
    state: location.pathname === catalogPath(category) ? { catalogUrl: location.pathname + location.search } : undefined,
  };
}

export function Icon({ file, className }) {
  return <img src={asset(file)} alt="" className={className} />;
}

export function Photo({ photo, smallPhoto, loading = 'lazy' }) {
  if (!photo) return null;
  function settings({ crop }) {
    if (!crop) return undefined;
    const [width, height, x, y] = crop;
    return { width: 100 / width + '%', height: 100 / height + '%', left: -100 * x / width + '%', top: -100 * y / height + '%' };
  }
  return <div className="photo">
    <img className={smallPhoto ? 'photo__image photo__image--desktop' : 'photo__image'} loading={loading} decoding="async"
      src={catalogPhoto(photo)} alt="" style={settings(photo)} />
    {smallPhoto && <img className="photo__image photo__image--small" loading={loading} decoding="async"
      src={asset(smallPhoto.file)} alt="" style={settings(smallPhoto)} />}
  </div>;
}

export function Rating({ label }) {
  return label && <p className="rating"><span aria-hidden="true">★★★★★</span> {label}</p>;
}

export function CardActions({ item, favorites, toggle, open, href }) {
  const saved = favorites.includes(item.id);
  return <div className="card-image__actions">
    <button type="button" aria-label={'Save ' + item.title} aria-pressed={saved} onClick={() => toggle(item.id)}>
      <Icon file="29e322a0f921935e.svg" />
    </button>
    <button type="button" aria-label={'Share ' + item.title} onClick={() => open({kind:'share',title:item.title,item,href})}>
      <Icon file="247ba9866dfaeaa1.svg" />
    </button>
  </div>;
}

export function CardImage({ item, link, ...actions }) {
  return <div className="card-image">
    <Photo photo={item.photo} smallPhoto={item.smallPhoto} />
    {link && <Link className="card-image__link" aria-label={item.title} {...link} tabIndex={-1} />}
    {item.badge && <span className="card-image__badge">{item.badge}</span>}
    <CardActions item={item} href={link?.to} {...actions} />
  </div>;
}

export function Facts({ facts }) {
  return facts?.length > 0 && <ul className="facts">
    {facts.map((fact, i) => <li key={fact}><span aria-hidden="true">{['♧','◫','◷','⌑'][i % 4]}</span>{fact}</li>)}
  </ul>;
}

export function ListingCard({ item, category, ...actions }) {
  const link = useDetailLink(category, item);
  return <article className="listing-card" id={item.id}>
    <CardImage item={item} link={link} {...actions} />
    <div className="listing-card__body">
      <Rating label={item.rating} />
      <h3><Link {...link}>{item.title}</Link></h3>
      {item.summary && <p>{item.summary}</p>}
      <Facts facts={item.facts} />
      {item.price && <div className="listing-card__booking">
        <Link className="outline-button" {...link}>↪ Sign up</Link><strong>{item.price}</strong>
      </div>}
    </div>
  </article>;
}

export function NewsCard({ item, index = 0 }) {
  const link = useDetailLink('news', item);
  return <article className={'news-item news-item--' + index} id={item.id}>
    <Photo photo={item.photo} />
    <Link className="news-item__link" {...link}>
      <h3>{item.title}</h3>{item.summary && <p>{item.summary}</p>}
      {item.date && <span><Icon file="37768436bfa89421.svg" /> {item.date}</span>}
    </Link>
  </article>;
}

export function PropertyCard({ item, ...actions }) {
  const link = useDetailLink('properties', item);
  return <article className="property" id={item.id}>
    <CardImage item={item} link={link} {...actions} />
    <div className="property__body">
      <Rating label={item.rating} />
      <h3><Link {...link}>{item.title}</Link></h3>
      <p>{item.summary}</p>
      <Facts facts={item.facts} />
      <strong className="property__price">{item.price}</strong>
      <div className="property__actions">
        <a className="outline-button" href={item.phone ? 'tel:' + item.phone.replace(/[^+\d]/g, '') : 'tel:+201021234800'}>♧ Call</a>
        <AccountActionLink className="outline-button" to={link.to + '/message'}>✉ Message</AccountActionLink>
      </div>
    </div>
  </article>;
}

export function JobCard({ item }) {
  const link = useDetailLink('jobs', item);
  return <article className="job" id={item.id}>
    {item.logoSrc ? <img className="job__logo" src={item.logoSrc} alt="" /> : item.logo && <Icon className="job__logo" file={item.logo} />}
    <h3><Link {...link}>{item.title}</Link></h3>
    <p className="job__location"><i aria-hidden="true">♧</i> {item.location}</p>
    <p className="job__posted">{item.posted}</p><span className="job__type">{item.type}</span>
    <p>{item.summary}</p>
  </article>;
}
