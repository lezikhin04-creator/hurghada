import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AccountField, FormNotice, useAccountForm } from './account-forms.jsx';
import { useAccount } from './account-store.jsx';
import { asset, catalogPath, detailPath, lookupCatalog, threadPath, withPublished } from './catalog.js';
import { NotFound } from './catalog-pages.jsx';
import { emailError, phoneError, quantityError, required } from './forms.jsx';

const photoLimit = 1_500_000;
const imageType = /^image\/(jpeg|png|webp)$/;
const documentName = /\.(pdf|docx?)$/i;
const documentType = /^(application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document|octet-stream))?$/;
const areas = ['El Gouna', 'Sahl Hasheesh', 'Makadi', 'Hurghada', 'Other'];
const jobSections = ['Business', 'Healthcare', 'Hospitality', 'Technology and media'];

export function AccountRequired({ children }) {
  const { user } = useAccount();
  const location = useLocation();
  if (user) return children;
  return <Navigate replace to="/login" state={{ returnTo: location.pathname + location.search }} />;
}

function usePageTitle(title) {
  useEffect(() => {
    document.title = title + ' — Hurghada';
    return () => { document.title = 'Hurghada — Red Sea City Guide'; };
  }, [title]);
}

function loadFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ src: reader.result, name: file.name, size: file.size });
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function useFiles(initial = []) {
  const [files, setFiles] = useState(initial);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const input = useRef(null);
  async function select(event, options) {
    const selected = Array.from(event.target.files);
    event.target.value = '';
    if (!selected.length) return;
    const { limit, maxCount, validate, errorMessage } = options;
    const existing = maxCount > 1 ? files : [];
    if (selected.some(file => !file.size || !validate(file))) return setError(errorMessage);
    if (existing.length + selected.length > maxCount) return setError(`Choose up to ${maxCount} photos.`);
    if ([...existing, ...selected].reduce((size, file) => size + file.size, 0) > limit) {
      return setError(`Keep the attachment total under ${limit / 1_000_000} MB.`);
    }
    setError('');
    setPending(true);
    try { setFiles([...existing, ...await Promise.all(selected.map(loadFile))]); }
    catch (failure) { setError(failure.message); }
    finally { setPending(false); }
  }
  return { files, error, pending, input, select, remove: index => setFiles(files.filter((_, i) => index !== i)) };
}

function Upload({ id, label, upload, form, documents = false, multiple = false }) {
  const error = upload.error || form.errors[id];
  return <div className="listing-upload">
    {!!upload.files.length && <ul className="listing-upload__files">
      {upload.files.map((file, index) => <li key={file.name + index}>
        {!documents && <img src={file.src} alt={file.name} />}
        {documents && <span>{file.name}</span>}
        <button type="button" disabled={upload.pending} aria-label={'Remove ' + file.name} onClick={() => upload.remove(index)}>×</button>
      </li>)}
    </ul>}
    <label className="listing-upload__input" htmlFor={id}>
      <span aria-hidden="true">＋</span> {label}
      <input ref={upload.input} type="file" id={id} name={id} multiple={multiple} disabled={upload.pending}
        accept={documents ? '.pdf,.doc,.docx' : 'image/jpeg,image/png,image/webp'} aria-invalid={error ? true : undefined}
        aria-describedby={error ? id + '-error' : undefined} onChange={event => {
          form.clear(id);
          upload.select(event, documents ? { limit: 1_000_000, maxCount: 1, validate: file => documentName.test(file.name) && documentType.test(file.type), errorMessage: 'Choose a PDF, DOC or DOCX file.' } :
            { limit: photoLimit, maxCount: multiple ? 5 : 1, validate: file => imageType.test(file.type), errorMessage: 'Choose JPG, PNG or WebP images.' });
        }} />
    </label>
    {error && <p className="request-field__error" role="alert" id={id + '-error'}>{error}</p>}
  </div>;
}

function NumberField({ label, field, form, defaultValue, prefix, min = 0, step = 1 }) {
  return <AccountField label={label} field={field} form={form} prefix={prefix} type="number" step={step} min={min} defaultValue={defaultValue} />;
}

function AdEditor({ kind, existing }) {
  const account = useAccount();
  const navigate = useNavigate();
  const isProperty = kind === 'properties';
  const title = existing ? 'Edit ad' : 'Create ad';
  const extraLabel = isProperty ? 'Services and facilities' : 'Job responsibilities';
  const upload = useFiles(isProperty ? existing?.photos : existing?.logo ? [existing.logo] : undefined);
  const [extras, setExtras] = useState(existing?.extras?.length ? existing.extras : ['']);
  usePageTitle(title);

  const form = useAccountForm(values => {
    const regularFields = isProperty ? ['title', 'location', 'deal', 'description'] :
      ['company', 'companyLocation', 'employees', 'companyDescription', 'title', 'location', 'experience', 'level', 'type', 'category', 'salary', 'description'];
    const errors = Object.fromEntries(regularFields.map(key => [key, required(values[key], 'Complete this field.')]));
    if (!upload.files.length) errors.adMedia = isProperty ? 'Add at least one photo.' : 'Attach a company logo.';
    if (isProperty) Object.assign(errors, {
      phone: phoneError(values.phone),
      price: Number(values.price) > 0 && Number(values.price) <= 100_000_000 ? '' : 'Enter a price between 0 and 100,000,000 USD.',
      size: Number(values.size) > 0 && Number(values.size) <= 100_000 ? '' : 'Enter a valid property size.',
      floor: quantityError(values.floor, 0, 200, 'Enter a floor from 0 to 200.'),
      rooms: quantityError(values.rooms, 1, 100, 'Enter a room count from 1 to 100.'),
      beds: quantityError(values.beds, 0, 100, 'Enter a bed count from 0 to 100.'),
      bathrooms: quantityError(values.bathrooms, 0, 100, 'Enter a bathroom count from 0 to 100.'),
    });
    return errors;
  }, values => {
    const fields = Object.fromEntries(Object.entries(values).filter(([name]) => name !== 'adMedia'));
    fields.extras = extras.map(value => value.trim()).filter(Boolean);
    if (isProperty) fields.photos = upload.files;
    else [fields.logo] = upload.files;
    const id = account.saveListing(fields, kind, existing?.id);
    navigate(detailPath(kind, { id }), { replace: true, state: { listingNotice: existing ? 'Your ad was updated.' : 'Your demo ad has been published.' } });
  });

  const field = { prefix: 'listing', form };
  const textField = (key, label, props = {}) => <AccountField {...field} field={key} label={label} defaultValue={existing?.[key]} maxLength={150} {...props} />;
  const select = (key, label, options) => textField(key, label, { defaultValue: existing?.[key] || '', options: [['', label], ...options] });
  const number = (key, label, min, step) => <NumberField {...field} field={key} label={label} defaultValue={existing?.[key]} min={min} step={step} />;

  return <div className="catalog-shell member-page listing-editor">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to={catalogPath(kind)}>{isProperty ? 'Real estate' : 'Jobs'}</Link><span aria-current="page">{title}</span></nav>
    <h1 className="member-page__title">{title}</h1>
    <form className="account-form listing-editor__form" onSubmit={form.submit} noValidate>
      {!isProperty && <fieldset className="listing-editor__section">
        <legend>About company</legend>
        {textField('company', 'Company name')}
        {textField('companyLocation', 'Company location')}
        {select('employees', 'Number of employees', ['1–10', '11–50', '51–100', '101–500', '500+'])}
        {textField('companyDescription', 'Company description', { type: 'textarea', rows: 4, maxLength: 2500 })}
        <Upload id="adMedia" label="Attach company logo" upload={upload} form={form} />
      </fieldset>}
      <fieldset className="listing-editor__section">
        <legend>{isProperty ? 'Details' : 'Job details'}</legend>
        {textField('title', 'Title')}
        {isProperty && textField('phone', 'Phone', { type: 'tel', defaultValue: existing?.phone || account.user.phone })}
        {isProperty ? select('location', 'Location', areas) : textField('location', 'Job location')}
        {isProperty ? <>
          {number('price', 'Price (USD)', .01, .01)}
          {number('size', 'Property size (square meters)', .01, .01)}
          {select('deal', 'Rent or sale', ['Rent', 'Sale'])}
          {number('floor', 'Floor')}
          {number('rooms', 'Number of rooms', 1)}
          {number('beds', 'Beds')}
          {number('bathrooms', 'Bathrooms')}
        </> : <>
          {textField('experience', 'Experience')}
          {select('level', 'Career level', ['Entry level', 'Experienced'])}
          {select('type', 'Job type', ['Full time', 'Part time'])}
          {select('category', 'Job category', jobSections)}
          {textField('salary', 'Salary')}
        </>}
      </fieldset>
      {isProperty && <fieldset className="listing-editor__section">
        <legend>Photos</legend>
        <p>The first photo is used as the cover. Add up to 5 images, 1.5 MB total.</p>
        <Upload id="adMedia" label="Add photos" upload={upload} form={form} multiple />
      </fieldset>}
      <fieldset className="listing-editor__section">
        <legend>Description</legend>
        {textField('description', isProperty ? 'Property description' : 'Job description', { type: 'textarea', rows: 6, maxLength: 4000 })}
      </fieldset>
      <fieldset className="listing-editor__section">
        <legend>{extraLabel}</legend>
        {extras.map((value, index) => <div className="listing-editor__extra" key={index}>
          <label className="visually-hidden" htmlFor={'listing-extra-' + index}>{extraLabel + ' ' + (index + 1)}</label>
          <input id={'listing-extra-' + index} placeholder={isProperty ? 'e.g. Private beach' : 'Add a responsibility'} value={value} maxLength={150}
            onChange={event => setExtras(extras.map((extra, i) => i === index ? event.target.value : extra))} />
          <button type="button" aria-label={'Remove item ' + (index + 1)} onClick={() => setExtras(extras.filter((_, i) => i !== index))}>×</button>
        </div>)}
        {extras.length < 10 && <button type="button" className="outline-button" onClick={() => setExtras([...extras, ''])}>＋ {isProperty ? 'Add service' : 'Add responsibility'}</button>}
      </fieldset>
      <FormNotice status={form.status} />
      <button type="submit" className="request-button listing-editor__submit" disabled={upload.pending || form.status.pending}>{existing ? 'Save changes' : 'Publish'}</button>
    </form>
  </div>;
}

export function ListingEditor({ kind }) {
  const { id } = useParams();
  const { listings, user } = useAccount();
  const existing = id && listings.find(entry => entry.id === id && entry.kind === kind && entry.ownerId === user.id);
  if (id && !existing) return <NotFound />;
  return <AdEditor key={kind + (id || '')} kind={kind} existing={existing} />;
}

function JobApplication({ item }) {
  const account = useAccount();
  const navigate = useNavigate();
  const resume = useFiles();
  const existing = account.threads.find(thread => thread.kind === 'jobs' && thread.targetId === item.id && thread.senderId === account.user.id);
  const [firstName, ...lastName] = account.user.name.split(/\s+/);
  usePageTitle('Apply for ' + item.title);
  const form = useAccountForm(values => ({
    firstName: required(values.firstName, 'Enter your first name.'), lastName: required(values.lastName, 'Enter your last name.'),
    email: emailError(values.email), phone: phoneError(values.phone),
  }), ({ resumeFile, ...values }) => {
    const id = account.startThread('jobs', item, { ...values, resume: resume.files[0] });
    navigate(threadPath(id), { replace: true, state: { applicationNotice: 'Your demo application has been saved.' } });
  });
  const field = { prefix: 'apply', form };
  return <div className="catalog-shell member-page application-page">
    <Link className="application-page__back" to={detailPath('jobs', item)}>← Back to vacancy</Link>
    <div className="application-page__grid">
      <section className="application-page__main">
        <header className="application-page__heading">
          <h1 className="member-page__title">{item.title}</h1>
          {(item.logoSrc || item.logo) && <img src={item.logoSrc || asset(item.logo)} alt="" />}
        </header>
        {existing || item.ownerId === account.user.id ? <div className="account-empty">
          <h2>{existing ? 'Application already saved' : 'This is your listing'}</h2>
          {existing && <Link className="outline-button" to={threadPath(existing.id)}>View application</Link>}
        </div> : <>
          <h2>Your details</h2>
          <p>Share your contact details and a short note about your experience.</p>
          <form className="account-form application-page__form" onSubmit={form.submit} noValidate>
            <AccountField {...field} field="firstName" label="First name" defaultValue={firstName} autoComplete="given-name" maxLength={70} />
            <AccountField {...field} field="lastName" label="Last name" defaultValue={lastName.join(' ')} autoComplete="family-name" maxLength={70} />
            <AccountField {...field} field="email" label="Email" type="email" defaultValue={account.user.email} autoComplete="email" maxLength={160} />
            <AccountField {...field} field="phone" label="Phone" type="tel" defaultValue={account.user.phone} autoComplete="tel" maxLength={32} />
            <AccountField {...field} field="message" label="Message" type="textarea" rows={4} maxLength={1500} />
            <Upload id="resumeFile" label="Attach resume or certificates" upload={resume} form={form} documents />
            <FormNotice status={form.status} />
            <button type="submit" className="request-button" disabled={resume.pending || form.status.pending}>Send</button>
          </form>
        </>}
      </section>
      <aside className="application-page__aside">
        <h2>{item.company ? 'About ' + item.company : 'About this vacancy'}</h2>
        <p>{item.category}</p>
        <p>{item.companyDescription || item.summary}</p>
        {item.employees && <p>Employees: {item.employees}</p>}
        <p>Location: {item.companyLocation || item.location}</p>
      </aside>
    </div>
  </div>;
}

export function ApplicationRoute() {
  const { id } = useParams();
  const { listings } = useAccount();
  const item = withPublished(lookupCatalog('jobs'), listings).index.get(id);
  return item ? <JobApplication key={id} item={item} /> : <NotFound />;
}

export function PropertyMessageRoute() {
  const { id } = useParams();
  const { listings, startThread, user } = useAccount();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const started = useRef(false);
  const item = withPublished(lookupCatalog('real-estate'), listings).index.get(id);
  useEffect(() => {
    if (!item || started.current) return;
    started.current = true;
    try {
      const target = item.ownerId === user.id ? '/account/messages' : threadPath(startThread('properties', item));
      navigate(target, { replace: true });
    } catch (failure) { setError(failure.message); }
  }, [item, navigate, startThread, user.id]);
  if (!item) return <NotFound />;
  return <div className="member-page catalog-shell" role={error ? 'alert' : 'status'}>
    <p>{error || 'Opening conversation…'}</p>
    {error && <Link to={detailPath('properties', item)}>Back to property</Link>}
  </div>;
}
