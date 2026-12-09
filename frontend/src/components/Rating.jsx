export default function Rating({ value, label }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex text-yellow-400" role="img" aria-label={label ?? `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden="true">{n <= full ? '★' : '☆'}</span>
      ))}
    </span>
  );
}
