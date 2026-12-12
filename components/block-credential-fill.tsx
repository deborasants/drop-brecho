export function BlockCredentialFill() {
  return (
    <>
      <input
        type="text"
        name="credential-username"
        autoComplete="username"
        tabIndex={-1}
        aria-hidden="true"
        defaultValue=""
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
      <input
        type="password"
        name="credential-password"
        autoComplete="current-password"
        tabIndex={-1}
        aria-hidden="true"
        defaultValue=""
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
    </>
  );
}
