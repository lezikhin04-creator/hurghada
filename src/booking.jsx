import { useEffect, useRef, useState } from 'react';
import { dateError, emailError, Field, formatDate, phoneError, quantityError, ReceiptDetails, required, today, useLocalForm } from './forms.jsx';
import { numeric } from './catalog.js';

const guestOptions = [['', 'Select'], ...Array.from({ length:20 }, (_, index) => String(index + 1))];
const languages = ['English', 'Arabic', 'German', 'French', 'Russian'];
const currency = new Intl.NumberFormat('en-US', { style:'currency', currency:'USD', maximumFractionDigits:2 });

function validateBooking(values) {
  return {
    name: required(values.name, 'Enter your name.'),
    guests: quantityError(values.guests, 1, 20, 'Select the number of guests.'),
    date: dateError(values.date),
    language: languages.includes(values.language) ? '' : 'Select a language.',
    pickup: required(values.pickup, 'Enter a hotel or pickup address.'),
    phone: phoneError(values.phone),
    email: emailError(values.email),
  };
}

function BookingForm({ onValid }) {
  const { errors, submit, clear } = useLocalForm(validateBooking, onValid);
  return <form className="booking-drawer__form" onSubmit={submit} noValidate>
    <Field id="booking-name" name="name" label="Name" icon="♙" placeholder="Enter your name" autoComplete="name" maxLength={100} required error={errors.name} clear={clear} />
    <Field id="booking-guests" name="guests" label="Number of guests" icon="♧" options={guestOptions} required error={errors.guests} clear={clear} />
    <Field id="booking-date" name="date" label="Date" type="date" icon="▣" min={today()} required error={errors.date} clear={clear} />
    <Field id="booking-language" name="language" label="Language" icon="◎" options={languages} defaultValue="English" required error={errors.language} clear={clear} />
    <Field id="booking-pickup" name="pickup" label="Pickup location" icon="♧" placeholder="Enter address" autoComplete="street-address" maxLength={250} required error={errors.pickup} clear={clear} />
    <Field id="booking-phone" name="phone" label="Phone" type="tel" icon="♧" placeholder="Enter phone" autoComplete="tel" maxLength={30} required error={errors.phone} clear={clear} />
    <Field id="booking-email" name="email" label="Email" type="email" icon="✉" placeholder="Enter email" autoComplete="email" maxLength={254} required error={errors.email} clear={clear} />
    <button className="request-button" type="submit">Book now</button>
  </form>;
}

export function Booking({ item }) {
  const drawer = useRef(null);
  const trigger = useRef(null);
  const confirmation = useRef(null);
  const [request, setRequest] = useState(null);
  const price = numeric(item.price);
  useEffect(() => {
    if (request) confirmation.current?.focus();
  }, [request]);

  function close() { drawer.current.close(); }

  return <>
    <button ref={trigger} type="button" className="outline-button detail-page__booking" onClick={() => drawer.current.showModal()}>Book now</button>
    <dialog ref={drawer} className="booking-drawer" aria-labelledby="booking-title" onClose={() => {
      setRequest(null);
      trigger.current?.focus({ preventScroll:true });
    }} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left) close();
    }}>
      <div className="booking-drawer__body">
        <button className="booking-drawer__close" type="button" aria-label="Close booking" onClick={close}>×</button>
        {request ? <div className="booking-drawer__confirmation">
          <h2 id="booking-title" ref={confirmation} tabIndex={-1}>Thanks for your application</h2>
          <p>Your demo booking request is ready.</p>
          <ReceiptDetails rows={[
            ['Excursion', item.title],
            ['Date', formatDate(request.date)],
            ['Guests', request.guests],
            ['Language', request.language],
            ['Pickup', request.pickup],
            ...(price === null ? [] : [['Total', currency.format(price * Number(request.guests))]]),
          ]} />
          <button type="button" className="outline-button" onClick={close}>Back to the excursion</button>
        </div> : <>
          <h2 id="booking-title" className="visually-hidden">Book {item.title}</h2>
          <BookingForm onValid={setRequest} />
        </>}
      </div>
    </dialog>
  </>;
}
