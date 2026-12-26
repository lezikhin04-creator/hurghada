import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AccountField, FormNotice, useAccountForm, validContact, validPassword } from './account-forms.jsx';
import { useAccount } from './account-store.jsx';
import { CardList } from './catalog-pages.jsx';
import { catalogs, catalogPath, detailPath, listingFormPath, publishedItem, threadPath, withPublished } from './catalog.js';
import { ReceiptDetails, required } from './forms.jsx';

const sections = [
  ['', 'General', 'ⓘ'], ['messages', 'Messages', '✉'], ['real-estate', 'Real Estate ads', '⌂'],
  ['jobs', 'Job ads', '▤'], ['favorites', 'Favorites', '♡'],
];

function Profile({ user }) {
  const account = useAccount();
  const passwordForm = useRef(null);
  const profile = useAccountForm(validContact, fields => {
    account.saveProfile(fields);
    return 'Your profile was updated.';
  });
  const security = useAccountForm(values => ({
    currentPassword: required(values.currentPassword, 'Enter your current password.'), ...validPassword(values),
  }), async fields => {
    await account.changePassword(fields);
    passwordForm.current?.reset();
    return 'Your password was updated.';
  });
  return <div className="account-profile">
    <form className="account-form" noValidate onSubmit={profile.submit}>
      <h2>Personal information</h2>
      <AccountField prefix="profile" field="name" form={profile} label="Name" defaultValue={user.name} autoComplete="name" maxLength={90} />
      <AccountField prefix="profile" field="email" form={profile} label="Email" type="email" defaultValue={user.email} autoComplete="email" maxLength={160} />
      <AccountField prefix="profile" field="phone" form={profile} label="Phone number" type="tel" defaultValue={user.phone} autoComplete="tel" maxLength={32} />
      <FormNotice status={profile.status} />
      <button className="outline-button" type="submit">Save profile</button>
    </form>
    <form className="account-form" ref={passwordForm} noValidate onSubmit={security.submit}>
      <h2>Change password</h2>
      <AccountField prefix="security" field="currentPassword" form={security} label="Current password" type="password" autoComplete="current-password" maxLength={128} />
      <AccountField prefix="security" field="password" form={security} label="New password" type="password" autoComplete="new-password" maxLength={128} />
      <AccountField prefix="security" field="confirmPassword" form={security} label="Confirm password" type="password" autoComplete="new-password" maxLength={128} />
      <FormNotice status={security.status} />
      <button className="outline-button" type="submit" disabled={security.status.pending}>Change password</button>
    </form>
  </div>;
}

function Favorites({ actions }) {
  const { favorites, listings } = useAccount();
  const groups = catalogs.map(category => {
    const available = withPublished(category, listings);
    return [category, favorites.map(id => available.index.get(id)).filter(Boolean)];
  }).filter(([, items]) => items.length);
  if (!groups.length) return <div className="account-empty">
    <h2>No favorites yet</h2><p>Save a place, property or excursion to see it here.</p>
    <Link className="outline-button" to="/things-to-do">Explore Hurghada</Link>
  </div>;
  return <div className="account-favorites">
    {groups.map(([category, items]) => <section key={category.key} className="account-favorites__group">
      <h2>{category.title}</h2>
      <CardList category={category} items={items} actions={actions} />
    </section>)}
  </div>;
}

function Ads({ kind }) {
  const account = useAccount();
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const ads = account.listings.filter(entry => entry.ownerId === account.user.id && entry.kind === kind);
  const property = kind === 'properties';
  return <section className="account-ads">
    <div className="account-ads__heading"><h2>Total ads: {ads.length}</h2><Link className="outline-button" to={listingFormPath(kind)}>＋ Add ad</Link></div>
    {notice && <p className="account-form__success" role="status">{notice}</p>}
    {error && <p className="account-form__error" role="alert">{error}</p>}
    {!ads.length && <div className="account-empty"><p>{property ? 'Your published properties will appear here.' : 'Your published vacancies will appear here.'}</p></div>}
    <div className={'account-ads__list' + (property ? ' account-ads__list--properties' : '')}>
      {ads.map(listing => {
        const item = publishedItem(listing);
        const thumbnail = item.photo?.src || item.logoSrc;
        return <article className="account-ad" key={listing.id}>
          {thumbnail && <img src={thumbnail} alt="" />}
          <div className="account-ad__body">
            <p className="account-ad__category">{item.badge || item.type}</p>
            <h3><Link to={detailPath(kind, item)}>{item.title}</Link></h3>
            <p>{item.location}</p>
            {item.price && <strong>{item.price}</strong>}
            <div className="account-ad__actions">
              <Link to={listingFormPath(kind, item.id)}>Edit</Link>
              <button type="button" onClick={() => { setPending(item.id); setNotice(''); setError(''); }}>Delete</button>
            </div>
            {pending === item.id && <div className="account-ad__confirm" role="group" aria-label={'Delete ' + item.title}>
              <p>Remove this ad from the catalog?</p>
              <button type="button" className="outline-button" autoFocus onClick={() => {
                try { account.removeListing(item.id); setPending(null); setNotice('Your ad was removed.'); }
                catch (failure) { setError(failure.message); }
              }}>Confirm deletion</button>
              <button type="button" onClick={() => setPending(null)}>Cancel</button>
            </div>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}

const time = new Intl.DateTimeFormat('en', { timeStyle: 'short' });
const shortDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

function Conversation({ thread }) {
  const { user, listings, sendMessage } = useAccount();
  const kind = thread.kind;
  const target = catalogs.find(category => category.key === kind);
  const item = withPublished(target, listings).index.get(thread.targetId);
  const input = useRef(null);
  const messages = useRef(null);
  const form = useAccountForm(({ message }) => ({ message: required(message, 'Enter a message.') }), ({ message }) => {
    sendMessage(thread.id, message);
    input.current.value = '';
    input.current.focus();
  });
  useEffect(() => {
    if (messages.current) messages.current.scrollTop = messages.current.scrollHeight;
  }, [thread.messages.length]);

  return <section className="conversation" aria-label={thread.title}>
    <header className="conversation__header">
      <h2>{thread.title}</h2>
      {item ? <Link to={detailPath(kind, item)}>↪ View ad</Link> : <p>This ad was removed.</p>}
    </header>
    {thread.application ? <div className="conversation__application">
      <h3>{thread.senderId === user.id ? 'Your application' : 'Applicant details'}</h3>
      <ReceiptDetails rows={[
        ['First name', thread.application.firstName], ['Last name', thread.application.lastName],
        ['Email', thread.application.email], ['Phone', thread.application.phone], ['Message', thread.application.message || '—'],
      ]} />
      {thread.application.resume && <a className="outline-button" download={thread.application.resume.name} href={thread.application.resume.src}>Download resume</a>}
    </div> : <>
      <div className="conversation__messages" ref={messages} role="log" aria-label="Conversation history">
        {!thread.messages.length && <p className="conversation__empty">Ask a question about this property to start the conversation.</p>}
        {thread.messages.map(message => {
          const own = message.from === user.id;
          return <article className={'conversation__message' + (own ? ' conversation__message--own' : '')} key={message.id}>
            <strong>{own ? 'You' : 'Property contact'}</strong><p>{message.body}</p>
            <time dateTime={message.date}>{time.format(new Date(message.date))}</time>
          </article>;
        })}
      </div>
      <form className="conversation__composer" onSubmit={form.submit} noValidate>
        <label className="visually-hidden" htmlFor="thread-message">Message</label>
        <input id="thread-message" name="message" placeholder="Type your message here…" maxLength={1500} ref={input}
          onChange={() => form.clear('message')} aria-invalid={form.errors.message ? true : undefined} aria-describedby={form.errors.message ? 'thread-message-error' : undefined} />
        <button type="submit" aria-label="Send message" disabled={form.status.pending}>➜</button>
        {form.errors.message && <p className="account-form__error" id="thread-message-error" role="alert">{form.errors.message}</p>}
        <FormNotice status={form.status} />
      </form>
    </>}
  </section>;
}

function Messages() {
  const { threads, user } = useAccount();
  const [params] = useSearchParams();
  const location = useLocation();
  const sorted = [...threads].sort((a, b) => b.date.localeCompare(a.date));
  const current = sorted.find(thread => thread.id === params.get('thread')) || sorted[0];
  if (!current) return <div className="account-empty"><h2>No messages yet</h2>
    <p>Contact a property advertiser or apply for a job to see your activity here.</p>
    <div className="account-empty__links"><Link className="outline-button" to="/real-estate">Browse real estate</Link><Link className="outline-button" to="/jobs">Browse jobs</Link></div>
  </div>;
  return <div className="account-inbox">
    {location.state?.applicationNotice && <p className="account-inbox__notice" role="status">{location.state.applicationNotice}</p>}
    <nav className="account-inbox__threads" aria-label="Conversations">
      {sorted.map(thread => <Link key={thread.id} to={threadPath(thread.id)} aria-current={thread.id === current.id ? 'page' : undefined}>
        <strong>{thread.kind === 'jobs' ? 'Job offer' : 'Real Estate'}</strong>
        <span>{thread.title}</span>
        <small>{thread.application ? thread.senderId === user.id ? 'Application saved' : 'Applicant' : 'Conversation'}
          <time dateTime={thread.date}>{shortDate.format(new Date(thread.date))}</time></small>
      </Link>)}
    </nav>
    <Conversation thread={current} key={current.id} />
  </div>;
}

export function AccountPage({ actions }) {
  const { user } = useAccount();
  const navigate = useNavigate();
  const section = useParams().section || '';
  const title = sections.find(([id]) => id === section)?.[1];
  useEffect(() => {
    if (title) document.title = title + ' — Hurghada';
    return () => { document.title = 'Hurghada — Red Sea City Guide'; };
  }, [title]);
  if (!title) return <Navigate to="/account" replace />;
  return <div className="catalog-shell member-page account-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Main page</Link><span aria-current="page">Personal Area</span></nav>
    <h1 className="visually-hidden">{title === 'General' ? 'Personal Area' : title}</h1>
    <div className="account-page__grid">
      <nav className="account-page__nav" aria-label="Personal area">
        {sections.map(([id, label, symbol]) => <NavLink end={!id} key={id} to={id ? '/account/' + id : '/account'}>
          <span aria-hidden="true">{symbol}</span>{label}
        </NavLink>)}
        <button type="button" onClick={() => navigate('/logout', { replace: true })}><span aria-hidden="true">⇥</span>Log out</button>
      </nav>
      <div className="account-page__content">
        {section === '' && <Profile key={user.id} user={user} />}
        {section === 'favorites' && <Favorites actions={actions} />}
        {section === 'messages' && <Messages />}
        {section === 'real-estate' && <Ads kind="properties" key="properties" />}
        {section === 'jobs' && <Ads kind="jobs" key="jobs" />}
      </div>
    </div>
  </div>;
}

export function LogoutPage() {
  const { user, logout } = useAccount();
  useEffect(() => { if (user) logout(); }, [logout, user]);
  return user ? null : <Navigate to="/" replace />;
}
