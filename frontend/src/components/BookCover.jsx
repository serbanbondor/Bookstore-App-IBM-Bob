/** Generated cover art (no external images): colour block, title and writer, matching the wireframe style. */
export default function BookCover({ book, className = '' }) {
  return (
    <div
      role="img"
      aria-label={`Cover of ${book.title} by ${book.writer.name}`}
      className={`flex aspect-[2/3] flex-col items-center justify-between overflow-hidden p-2 text-center ${className}`}
      style={{ backgroundColor: book.coverColor, color: book.coverAccent }}
    >
      <span className="mt-2 text-[0.8em] font-black uppercase leading-tight tracking-wide">{book.title}</span>
      <span aria-hidden="true" className="h-1/4 w-1/4 rounded-full opacity-80" style={{ backgroundColor: book.coverAccent }} />
      <span className="mb-1 text-[0.6em] font-bold uppercase tracking-widest">{book.writer.name}</span>
    </div>
  );
}
