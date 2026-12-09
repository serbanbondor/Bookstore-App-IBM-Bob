export const EMPTY_ADDRESS = {
  firstName: '', lastName: '', email: '', line1: '', line2: '', city: '', state: '', pin: '', country: 'India', phoneCode: '+91', phone: '',
};

export function validateAddress(a) {
  const errors = {};
  for (const k of ['firstName', 'lastName', 'line1', 'city', 'state', 'country']) if (!a[k].trim()) errors[k] = 'Required';
  if (!/^\S+@\S+\.\S+$/.test(a.email)) errors.email = 'Enter a valid email';
  if (!/^[0-9]{6}$/.test(a.pin)) errors.pin = 'PIN must be 6 digits';
  if (!/^[0-9]{7,12}$/.test(a.phone)) errors.phone = 'Enter 7-12 digits';
  if (!/^\+[0-9]{1,4}$/.test(a.phoneCode)) errors.phoneCode = 'e.g. +91';
  return errors;
}

export default function AddressForm({ value, onChange, errors = {}, disabled }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const input = (k, label, placeholder, autoComplete, extra = {}) => (
    <div key={k}>
      <label htmlFor={`addr-${k}`} className="field-label">{label}</label>
      <input
        id={`addr-${k}`} className="field" placeholder={placeholder} autoComplete={autoComplete} disabled={disabled}
        value={value[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `addr-${k}-err` : undefined} {...extra}
      />
      {errors[k] && <p id={`addr-${k}-err`} className="mt-1 text-[0.7rem] text-danger">{errors[k]}</p>}
    </div>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {input('firstName', 'First Name', 'First Name', 'given-name', { maxLength: 60 })}
      {input('lastName', 'Last Name', 'Last Name', 'family-name', { maxLength: 60 })}
      {input('line1', 'Address', 'Address Line 1', 'address-line1', { maxLength: 120 })}
      {input('line2', 'Address line 2', 'Address Line 2', 'address-line2', { maxLength: 120 })}
      {input('email', 'e-mail', 'e-mail', 'email', { type: 'email', maxLength: 254 })}
      {input('city', 'City', 'City', 'address-level2', { maxLength: 60 })}
      {input('pin', 'Pin', '000000', 'postal-code', { inputMode: 'numeric', maxLength: 6 })}
      <div className="sm:col-span-1">
        <label htmlFor="addr-phone" className="field-label">Phone Number</label>
        <div className="flex gap-2">
          <input
            aria-label="Country code" className="field w-20" value={value.phoneCode} onChange={set('phoneCode')}
            disabled={disabled} maxLength={5} autoComplete="tel-country-code"
          />
          <input
            id="addr-phone" className="field" placeholder="12345567890" inputMode="numeric" maxLength={12} autoComplete="tel-national"
            disabled={disabled} value={value.phone} onChange={set('phone')} aria-invalid={Boolean(errors.phone)}
          />
        </div>
        {(errors.phone || errors.phoneCode) && <p className="mt-1 text-[0.7rem] text-danger">{errors.phone ?? errors.phoneCode}</p>}
      </div>
      {input('state', 'State', 'State', 'address-level1', { maxLength: 60 })}
      {input('country', 'Country', 'India', 'country-name', { maxLength: 60 })}
    </div>
  );
}
