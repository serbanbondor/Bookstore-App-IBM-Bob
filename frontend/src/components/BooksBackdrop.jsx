/** Decorative illustrated backdrop used behind the payment and confirmation dialogs. */
export default function BooksBackdrop({ children }) {
  return (
    <div className="relative -mx-3 -my-4 flex min-h-[70vh] items-center justify-center overflow-hidden bg-[#1f3a63] px-3 py-10">
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">
        <rect x="60" y="60" width="150" height="190" rx="8" fill="#b9602f" transform="rotate(-25 135 155)" />
        <rect x="600" y="-20" width="110" height="170" rx="8" fill="#2f6b99" />
        <rect x="90" y="340" width="190" height="60" rx="6" fill="#2f6b99" />
        <rect x="110" y="395" width="190" height="45" rx="6" fill="#d9a441" />
        <path d="M520 400 q90 -70 190 0 v60 h-190z" fill="#e9dcc0" />
        <circle cx="690" cy="220" r="22" fill="#b9602f" />
        <rect x="40" y="220" width="22" height="22" fill="#b9602f" transform="rotate(20 51 231)" />
        <rect x="720" y="120" width="20" height="20" fill="#b9602f" transform="rotate(30 730 130)" />
      </svg>
      <div className="relative w-full">{children}</div>
    </div>
  );
}
