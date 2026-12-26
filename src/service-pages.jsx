import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Photo } from './cards.jsx';
import { transfer as transferCopy } from './content.js';
import { design } from './design-assets.js';
import { dateError, emailError, Field, formatDate, quantityError, ReceiptDetails, required, today, useLocalForm } from './forms.jsx';
import { serviceData } from './service-data.js';

const airport = 'Hurghada International Airport (HRG)';
const passengers = [['', 'Passengers'], ...Array.from({length:8}, (_, index) => String(index + 1))];
const luggage = [['', 'Luggage pieces'], ...Array.from({length:9}, (_, index) => String(index))];

function validateTransfer(values) {
  const date = dateError(values.date);
  let time = required(values.time, 'Choose a pickup time.');
  if (!date && !time && new Date(values.date + 'T' + values.time) < new Date()) {
    time = 'Choose a pickup time in the future.';
  }
  return {
    destination: required(values.destination, 'Enter your destination.'),
    date,
    time,
    passengers: quantityError(values.passengers, 1, 8, 'Select the number of passengers.'),
    luggage: quantityError(values.luggage, 0, 8, 'Select the number of luggage pieces.'),
  };
}

function TransferForm({ prefix, onValid }) {
  const { errors, submit, clear } = useLocalForm(validateTransfer, onValid);
  return <form className="transfer__form" onSubmit={submit} noValidate>
    <Field id={prefix + '-pickup'} name="pickup" className="transfer__full" label="Pickup" icon="✈" options={[airport]} />
    <Field id={prefix + '-destination'} name="destination" className="transfer__full" label="Destination" icon="♧"
      placeholder="To (airport, port, address)" maxLength={250} required error={errors.destination} clear={clear} />
    <Field id={prefix + '-date'} name="date" label="Date" icon="▣" type="date" min={today()} required error={errors.date} clear={clear} />
    <Field id={prefix + '-time'} name="time" label="Time" icon="◷" type="time" required error={errors.time} clear={clear} />
    <Field id={prefix + '-passengers'} name="passengers" label="Passengers" icon="♙" options={passengers}
      required error={errors.passengers} clear={clear} />
    <Field id={prefix + '-luggage'} name="luggage" label="Luggage pieces" icon="▣" options={luggage}
      required error={errors.luggage} clear={clear} />
    <button className="outline-button transfer__full" type="submit">↪ Order</button>
  </form>;
}

export function AirportTransferContent({ prefix }) {
  const [request,setRequest] = useState(null);
  const confirmation = useRef(null);
  const questions = transferCopy.filter((_, index) => index % 2 === 0);
  useEffect(() => { if (request) confirmation.current?.focus({preventScroll:true}); }, [request]);

  return <div className="transfer">
    <div>
      {request ? <section className="service-confirmation">
        <h3 tabIndex={-1} ref={confirmation}>Transfer request ready</h3>
        <p>This is a demo request for the trip below.</p>
        <ReceiptDetails rows={[
          ['Pickup', request.pickup], ['Destination', request.destination],
          ['Date', formatDate(request.date)], ['Time', request.time],
          ['Passengers', request.passengers], ['Luggage', request.luggage],
        ]} />
        <button type="button" className="outline-button" onClick={() => setRequest(null)}>New transfer request</button>
      </section> : <TransferForm prefix={prefix} onValid={setRequest} />}
    </div>
    <div className="transfer__information">
      {questions.map((question,index) => <article key={question}>
        <h3>{question}</h3><p>{transferCopy[index * 2 + 1]}</p>
      </article>)}
    </div>
  </div>;
}

function ServiceBreadcrumbs({ title }) {
  return <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Main page</Link><span aria-current="page">{title}</span></nav>;
}

function ServiceHero({ type, children }) {
  const isContact = type === 'contact';
  const media = serviceData[type];
  return <section className={'service-hero service-hero--' + type} aria-labelledby={type + '-title'}>
    <Photo photo={media.desktop} smallPhoto={media.mobile} loading="eager" />
    <div className="service-hero__title">
      <p>{isContact ? 'With us' : 'Airport transfer in'}</p>
      <h1 id={type + '-title'} aria-label={isContact ? 'Contact Us' : 'Airport Transfer in Hurghada'}>{isContact ? 'Contact' : 'Hurghada'}</h1>
    </div>
    {children}
  </section>;
}

function useServiceTitle(title) {
  useEffect(() => {
    document.title = title + ' — Hurghada';
    return () => { document.title = 'Hurghada — Red Sea City Guide'; };
  }, [title]);
}

export function AirportTransferPage() {
  useServiceTitle('Airport Transfer');
  return <div className="service-page service-page--transfer">
    <ServiceHero type="transfer" />
    <div className="catalog-shell">
      <ServiceBreadcrumbs title="Airport Transfers in Hurghada" />
      <h2 className="service-page__heading">Book an airport transfer</h2>
      <AirportTransferContent prefix="airport-transfer" />
    </div>
  </div>;
}

function validateContact(values) {
  return {
    name: required(values.name, 'Enter your name.'),
    email: emailError(values.email),
    message: required(values.message, 'Enter your message.'),
  };
}

function ContactForm() {
  const [message, setMessage] = useState(null);
  const confirmation = useRef(null);
  const { errors, submit, clear } = useLocalForm(validateContact, setMessage);
  useEffect(() => { if (message) confirmation.current?.focus({preventScroll:true}); }, [message]);

  if (message) return <section className="service-confirmation contact-page__confirmation">
    <h2 tabIndex={-1} ref={confirmation}>Thanks for your message</h2>
    <p>{message.name}, your demo message was recorded for this session.</p>
    <button type="button" className="outline-button" onClick={() => setMessage(null)}>Write another message</button>
  </section>;

  return <form className="contact-page__form" onSubmit={submit} aria-label="Contact form" noValidate>
    <Field id="contact-name" name="name" label="Name" placeholder="Name" autoComplete="name" maxLength={100}
      required error={errors.name} clear={clear} />
    <Field id="contact-email" name="email" label="Email" placeholder="Email" type="email" autoComplete="email" maxLength={254}
      required error={errors.email} clear={clear} />
    <Field id="contact-message" name="message" label="Message" type="textarea" placeholder="Enter your message" maxLength={3000}
      required error={errors.message} clear={clear} />
    <button className="outline-button" type="submit">↪ Send message</button>
  </form>;
}

function ContactDetails({ className = '' }) {
  const { email, address, phone } = serviceData.contact;
  return <address className={'contact-details ' + className}>
    <div className="contact-details__social" aria-label="Social media">
      {design.social.map(([name, file]) => <a key={name} href={'https://' + name.toLowerCase() + '.com'}
        target="_blank" rel="noreferrer" aria-label={name}><Icon file={file} /></a>)}
    </div>
    <dl>
      <div className="contact-details__address"><dt>Address</dt><dd>{address}</dd></div>
      <div><dt>Email</dt><dd><a href={'mailto:' + email}>{email}</a></dd></div>
      <div><dt>Phone</dt><dd><a href={'tel:' + phone.replace(/\s/g,'')}>{phone}</a></dd></div>
    </dl>
  </address>;
}

export function ContactPage() {
  useServiceTitle('Contact Us');
  return <div className="service-page contact-page">
    <ServiceHero type="contact"><ContactDetails className="contact-details--hero" /></ServiceHero>
    <div className="catalog-shell">
      <ServiceBreadcrumbs title="Contact Us" />
      <div className="contact-page__grid">
        <div className="contact-page__map" role="img" aria-label="Map of the office area in Hurghada">
          <Photo photo={serviceData.contact.map} />
          <span className="contact-page__pin" aria-hidden="true">⌖</span>
        </div>
        <ContactForm />
      </div>
      <ContactDetails className="contact-details--compact" />
    </div>
  </div>;
}
