// A temporary page: shows only a title.
// Each one will be replaced by a real page in the next steps.
function Placeholder({ title }) {
  return (
    <div>
      <h1 style={{ marginTop: 0, color: "#0f1a44" }}>{title}</h1>
      <p style={{ color: "#6b6f8c" }}>This page is coming soon.</p>
    </div>
  );
}

export default Placeholder;