import { brandPaths } from "../app/brand";
export function Brand() {
  return (
    <div className="brand">
      <svg
        role="img"
        aria-label="Leisure Travel International"
        viewBox="15 26 258 96"
      >
        <path fillRule="evenodd" d={brandPaths[0]} fill="#15295d" />
        <path fillRule="evenodd" d={brandPaths[1]} fill="#0c61a5" />
      </svg>
    </div>
  );
}
