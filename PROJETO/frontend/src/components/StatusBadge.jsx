function slug(value) {
  return String(value || "neutro")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "-");
}

export default function StatusBadge({ value }) {
  return <span className={`badge ${slug(value)}`}>{value}</span>;
}
