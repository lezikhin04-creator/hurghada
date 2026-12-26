import { catalog } from './catalog-data.js';
import { groups, jobs, properties, stories } from './content.js';

const homeItems = { ...groups, jobs, properties, news: stories };
const bySlug = new Map();

export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

for (const [key, category] of Object.entries(catalog)) {
  const items = category.items.map(item => {
    const home = homeItems[key]?.find(candidate => candidate.id === item.id);
    return { ...item, summary: item.summary || home?.summary };
  });
  const additional = (homeItems[key] ?? []).filter(item => !items.some(entry => entry.id === item.id));
  const result = { ...category, key, items };
  result.index = new Map([...items, ...additional].map(item => [item.id, item]));
  bySlug.set(result.slug, result);
}

export const catalogs = Array.from(bySlug.values());
export const lookupCatalog = slug => bySlug.get(slug);
export const categoryFor = key => catalogs.find(item => item.key === key);
export const catalogPath = key => '/' + categoryFor(key).slug;
export const detailPath = (key, item) => catalogPath(key) + '/' + item.id;
export const asset = file => import.meta.env.BASE_URL + 'assets/' + file;
export const listingFormPath = (kind, id) => catalogPath(kind) + (id ? '/' + id + '/edit' : '/new');
export const threadPath = id => '/account/messages?' + new URLSearchParams({ thread: id });

export function publishedItem(listing) {
  const { id, ownerId, title, location, description, date } = listing;
  const shared = { id, ownerId, title, location, date, summary: description };
  if (listing.kind === 'jobs') return {
    ...shared, category: listing.category, type: listing.type, level: listing.level, logoSrc: listing.logo?.src,
    posted: new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(date)),
    company: listing.company, companyDescription: listing.companyDescription, companyLocation: listing.companyLocation, employees: listing.employees,
    detail: { paragraphs: [description], responsibilities: listing.extras, facts: [
      ['Location', location], ['Experience', listing.experience], ['Career level', listing.level], ['Job type', listing.type], ['Salary', listing.salary],
    ] },
  };
  const gallery = listing.photos.map(photo => ({ src: photo.src }));
  const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(listing.price));
  return {
    ...shared, photo: gallery[0], badge: listing.deal, price, phone: listing.phone,
    facts: [location, listing.beds + ' beds', listing.bathrooms + ' bathrooms', listing.size + ' m²'],
    detail: { gallery, paragraphs: [description], facts: [['Floor', listing.floor], ['Rooms', listing.rooms]], facilities: listing.extras },
  };
}

export function withPublished(category, listings) {
  const published = listings.filter(listing => listing.kind === category.key).map(publishedItem);
  if (!published.length) return category;
  return { ...category, items: [...published, ...category.items], index: new Map([...category.index, ...published.map(item => [item.id, item])]) };
}

export const catalogPhoto = photo => photo.src || asset(photo.file);

export function searchCatalogs(query, listings = []) {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return catalogs.map(category => withPublished(category, listings)).flatMap(category => Array.from(category.index.values()).filter(item => {
    const haystack = normalize([item.title, item.summary, item.badge, item.location, item.category, category.title].join(' '));
    return words.every(word => haystack.includes(word));
  }).map(item => ({ category, item })));
}

export const numeric = value => {
  const match = String(value ?? '').match(/\d[\d ,.]*/);
  return match ? Number(match[0].replace(/[ ,]/g, '')) : null;
};
