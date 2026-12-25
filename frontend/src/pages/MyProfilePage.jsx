import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";

// What the KYC card says for each status, and its colours
const KYC_INFO = {
  pending: {
    title: "We're checking your details",
    text: "Our staff will verify your identity soon. You can apply for a loan once you're verified.",
    box: "bg-amber-50 border-amber-300",
  },
  verified: {
    title: "You're verified",
    text: "Your details have been checked. You can now apply for a loan.",
    box: "bg-emerald-50 border-emerald-300",
  },
  rejected: {
    title: "We couldn't verify your details",
    text: "Please visit a branch with your national ID and payslip so we can check again.",
    box: "bg-red-50 border-red-300",
  },
};

function MyProfilePage() {
  // Load the logged-in borrower's own record from GET /me/profile
  const { data: profile, error, loading } = useFetch("/me/profile");

  if (loading) {
    return <p className="text-slate-500">Loading your profile...</p>;
  }

  if (error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
        {error}
      </p>
    );
  }

  const kyc = KYC_INFO[profile.kyc_status];

  // Label + value pairs, shown as a list below
  const details = [
    ["First name", profile.first_name],
    ["Surname", profile.surname],
    ["National ID", profile.national_id],
    ["Phone", profile.phone],
    ["Email", profile.email],
    ["Address", profile.address],
    ["Employer", profile.employer],
    ["Member since", new Date(profile.created_at).toLocaleDateString()],
  ];

  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold text-navy-950">My profile</h1>

      {/* ===== KYC card ===== */}
      <section className={`mb-6 p-5 border rounded-2xl ${kyc.box}`}>
        <div className="flex items-center gap-3 mb-1">
          <h2 className="text-lg font-semibold text-navy-950">{kyc.title}</h2>
          <StatusBadge status={profile.kyc_status} />
        </div>
        <p className="text-slate-700">{kyc.text}</p>

        {/* Only when rejected: the reason the staff member gave */}
        {profile.kyc_rejection_reason && (
          <p className="mt-2 text-slate-700">
            <span className="font-semibold">Reason:</span> {profile.kyc_rejection_reason}
          </p>
        )}
      </section>

      {/* ===== Personal details ===== */}
      <section className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-navy-950">Personal details</h2>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="font-medium text-navy-950">{value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 text-sm text-slate-500">
          Need to change something? Please contact our staff. Changes to your name or
          national ID need to be verified again.
        </p>
      </section>
    </div>
  );
}

export default MyProfilePage;