type SearchFormProps = {
  id?: string;
  defaultValue?: string;
  size?: "sm" | "lg";
  className?: string;
  placeholder?: string;
};

const sizeClasses = {
  sm: {
    form: "w-full",
    icon: "left-3.5 h-4 w-4",
    input:
      "h-10 rounded-full border-[#ddd4c6] bg-white/70 pl-10 pr-4 text-sm focus:bg-white",
  },
  lg: {
    form: "w-full",
    icon: "left-4 h-5 w-5",
    input:
      "h-12 rounded-2xl border-[#ddd4c6] bg-white pl-11 pr-4 text-base shadow-[0_1px_2px_rgba(10,10,10,0.04)]",
  },
} as const;

export function SearchForm({
  id = "site-search",
  defaultValue = "",
  size = "sm",
  className = "",
  placeholder = "Search accessories",
}: SearchFormProps) {
  const styles = sizeClasses[size];

  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={`relative ${styles.form} ${className}`}
    >
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-stone-400 ${styles.icon}`}
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full border text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 ${styles.input}`}
      />
    </form>
  );
}
