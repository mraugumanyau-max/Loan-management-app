// A temporary page: shows only a title.
// Each one will be replaced by a real page in the next steps.
function Placeholder({ title }) {
  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold text-navy-950">{title}</h1>
      <p className="text-slate-500">This page is coming soon.</p>
    </div>
  );
}

export default Placeholder;