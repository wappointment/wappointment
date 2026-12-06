import React, { useEffect, useState } from 'react';
import apiFetch from '../utils/apiFetch';

const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function Setup({ home = false, Jobs }) {
  const [data, setData] = useState(null);
  const [step, setStep] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [justFinished, setJustFinished] = useState(false);

  useEffect(() => {
    apiFetch('/setup').then(result => {
      setData(result.data);
      setStep(result.data.setup.step);
    }).catch(err => setError(err.message));
  }, []);

  const update = (section, changes) => setData(previous => ({
    ...previous, setup: {
      ...previous.setup, [section]: { ...previous.setup[section], ...changes }
    }
  }));
  const submit = async (path, body, next) => {
    setBusy(true);
    setError('');
    try {
      const result = await apiFetch(path, { method: 'POST', body: JSON.stringify(body) });
      setData(previous => ({
        ...previous,
        setup: result.data,
        users: path === '/setup/availability' && body.user_id === 0
          ? [...previous.users, { id: result.data.availability.user_id, name: body.new_email, email: body.new_email }]
          : previous.users,
      }));
      setStep(next);
      if (next === 4) setJustFinished(true);
    } catch (err) {
      let message = err.message;
      if (err.response) {
        try { message = JSON.parse(err.response).message || message; } catch (parseError) { message = err.message; }
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="wrap"><h1>Initial Setup</h1>{error ? <p role="alert">{error}</p> : <p>Loading setup...</p>}</div>;
  if (home && step === 4 && !justFinished) return <Jobs />;
  const { availability, service, widget } = data.setup;
  const setRange = (day, index, field, value) => {
    const ranges = availability.schedule[day].map((range, i) => i === index ? { ...range, [field]: value } : range);
    update('availability', { schedule: { ...availability.schedule, [day]: ranges } });
  };
  const checkbox = (section, key, label, disabled = false, onChange = null) => (
    <label style={{ display: 'block', margin: '8px 0' }}>
      <input type="checkbox" checked={data.setup[section][key]} disabled={disabled}
        onChange={event => update(section, onChange ? onChange(event.target.checked) : { [key]: event.target.checked })} /> {label}
    </label>
  );
  const button = (label, action, disabled = false) => (
    <button className="button button-primary" type="button" disabled={busy || disabled} onClick={action}>{label}</button>
  );
  const field = (label, value, change, type = 'text', extra = {}) => (
    <label style={{ display: 'block', margin: '12px 0' }}>{label}<br />
      <input type={type} value={value} onChange={event => change(event.target.value)} {...extra} />
    </label>
  );
  const validService = service.name.trim() && Number(service.duration) > 0
    && (service.video || service.address_enabled || service.phone)
    && (!service.video || service.provider) && (!service.address_enabled || service.address.trim())
    && (!service.phone || /^[A-Za-z]{2}(?:\s*,\s*[A-Za-z]{2})*$/.test(service.countries.trim()));

  return <div className="wrap">
    <h1>Initial Setup</h1>
    <p>Setup saves your configuration for the v3 plugin. Booking and the Calendar screen are not available yet.</p>
    {error && <div className="notice notice-error"><p role="alert">{error}</p></div>}
    {step === 0 && <section>
      <h2>Welcome to Wappointment</h2>
      <p>Set up your weekly availability, service and booking page.</p>
      {button('Start', () => submit('/setup/start', {}, 1))}
      <p><a href="https://wappointment.com/support/" target="_blank" rel="noreferrer">Support</a></p>
    </section>}
    {step === 1 && <section>
      <h2>1. Weekly Availability</h2>
      <label>WordPress account<br /><select value={availability.user_id} onChange={event => update('availability', { user_id: Number(event.target.value) })}>
        {data.users.map(user => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
        <option value="0">Create a new account</option>
      </select></label>
      {availability.user_id === 0 && field('New account email', availability.new_email || '', value => update('availability', { new_email: value }), 'email')}
      {availability.user_id === 0 && <p>The new subscriber can use WordPress password reset to set a password.</p>}
      {field('Staff name', availability.name, value => update('availability', { name: value }))}
      {field('Avatar URL (optional)', availability.avatar, value => update('availability', { avatar: value }), 'url')}
      <label>Timezone<br /><select value={availability.timezone} onChange={event => update('availability', { timezone: event.target.value })}>
        {data.timezones.map(timezone => <option key={timezone} value={timezone}>{timezone}</option>)}
      </select></label>
      {field('Available booking days', availability.horizon, value => update('availability', { horizon: value }), 'number', { min: 1, max: 3650 })}
      <h3>Recurring weekly schedule</h3>
      {days.map(day => <fieldset key={day} style={{ margin: '12px 0' }}>
        <legend>{day[0].toUpperCase() + day.slice(1)}</legend>
        {availability.schedule[day].map((range, index) => <div key={index} style={{ margin: '4px 0' }}>
          <label>Start <input type="time" value={range.start} onChange={event => setRange(day, index, 'start', event.target.value)} /></label>{' '}
          <label>End <input type="time" value={range.end} onChange={event => setRange(day, index, 'end', event.target.value)} /></label>{' '}
          <button type="button" className="button" onClick={() => update('availability', { schedule: { ...availability.schedule, [day]: availability.schedule[day].filter((_, i) => i !== index) } })}>Remove</button>
        </div>)}
        <button type="button" className="button" onClick={() => update('availability', { schedule: { ...availability.schedule, [day]: [...availability.schedule[day], { start: '09:00', end: '10:00' }] } })}>Add time</button>
      </fieldset>)}
      <button type="button" className="button" onClick={() => setStep(0)}>Back</button>{' '}
      {button('Next', () => submit('/setup/availability', availability, 2), !availability.name.trim() || !availability.horizon || (availability.user_id === 0 && !availability.new_email))}
    </section>}
    {step === 2 && <section>
      <h2>2. Service Setup</h2>
      {field('Service name', service.name, value => update('service', { name: value }))}
      {field('Duration (minutes)', service.duration, value => update('service', { duration: value }), 'number', { min: 1, max: 1440 })}
      <h3>Delivery types</h3>
      {checkbox('service', 'video', 'Video meeting')}
      {service.video && <label>Video provider<br /><select value={service.provider} onChange={event => update('service', { provider: event.target.value })}>
        <option value="">Select a provider</option><option value="zoom">Zoom</option><option value="google_meet">Google Meet</option><option value="jitsi">Jitsi</option><option value="skype">Skype</option>
      </select></label>}
      {checkbox('service', 'address_enabled', 'At an address')}
      {service.address_enabled && field('Address', service.address, value => update('service', { address: value }))}
      {checkbox('service', 'phone', 'Phone')}
      {service.phone && field('Accepted countries (two-letter codes separated by commas)', service.countries, value => update('service', { countries: value }))}
      {checkbox('service', 'require_phone', 'Require the client to provide a phone number')}
      <p>Video providers and map integrations are not connected by setup.</p>
      <button type="button" className="button" onClick={() => setStep(1)}>Back</button>{' '}
      {button('Next', () => submit('/setup/service', service, 3), !validService)}
    </section>}
    {step === 3 && <section>
      <h2>3. Booking Widget Setup</h2>
      <p>Button preview: <button type="button" className="button" disabled>{widget.button_title || 'Book now'}</button></p>
      {checkbox('widget', 'create_page', 'Create a booking page')}
      {widget.create_page && field('Page title', widget.page_title, value => update('widget', { page_title: value }))}
      {field('Button title', widget.button_title, value => update('widget', { button_title: value }))}
      {checkbox('widget', 'popup', 'Open in a popup', false, checked => ({ popup: checked, close_by_cross: checked && widget.close_by_cross }))}
      {checkbox('widget', 'close_by_cross', 'Close only using the cross', !widget.popup)}
      {checkbox('widget', 'centered', 'Center the widget')}
      {checkbox('widget', 'open_calendar', 'Open calendar automatically')}
      {checkbox('widget', 'full_width', 'Full-width calendar')}
      {checkbox('widget', 'week_view', 'Week view')}
      {checkbox('widget', 'staff_first', 'Choose staff first', widget.random_staff)}
      {checkbox('widget', 'random_staff', 'Choose staff randomly', widget.staff_first)}
      <p>These display options are saved for future widget implementation; they do not enable booking yet.</p>
      <button type="button" className="button" onClick={() => setStep(2)}>Back</button>{' '}
      {button('Finish setup', () => submit('/setup/finish', widget, 4), !widget.button_title.trim() || (widget.create_page && !widget.page_title.trim()))}
    </section>}
    {step === 4 && <section>
      <h2>Setup saved</h2>
      <p>Booking and the Calendar screen are not available in v3 yet. The page, if created, displays an unavailable message instead of accepting bookings.</p>
      {data.setup.booking_page > 0 && <p>Booking page ID: {data.setup.booking_page}</p>}
      {home && <button className="button" type="button" onClick={() => window.location.reload()}>Continue to Jobs</button>}
    </section>}
  </div>;
}

export default Setup;
