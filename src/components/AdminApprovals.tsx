import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

type PendingAccount = {
  id: string;
  name: string;
  email: string;
  role: "INDUSTRY" | "ACADEMICIAN" | "INSTITUTION";
  createdAt: string;
  company: { name: string; sector: string | null } | null;
  academicianProfile: {
    employeeId: string;
    department: string;
    designation: string | null;
  } | null;
  institutionProfile: {
    institutionName: string;
    contactPerson: string;
    institutionType: string | null;
  } | null;
};

type AdminApprovalsProps = {
  onLogout: () => void;
  logoutError: string;
};

export default function AdminApprovals({
  onLogout,
  logoutError,
}: AdminApprovalsProps) {
  const [accounts, setAccounts] = useState<PendingAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewingId, setReviewingId] = useState("");

  const loadAccounts = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ users: PendingAccount[] }>(
        "/admin/pending-users",
      );
      setAccounts(result.users);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load pending accounts.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  async function reviewAccount(id: string, decision: "APPROVE" | "REJECT") {
    setReviewingId(id);
    setError("");
    try {
      await apiRequest(`/admin/users/${encodeURIComponent(id)}/review`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      setAccounts((current) => current.filter((account) => account.id !== id));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not review this account.",
      );
    } finally {
      setReviewingId("");
    }
  }

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#E6EDF3]">
      <header className="border-b border-white/[0.06]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-sm font-bold text-white">SkillBridge Admin</p>
            <p className="mt-1 text-xs text-gray-500">Account approvals</p>
          </div>
          <button
            onClick={onLogout}
            className="rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-400 hover:bg-red-500/10"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Pending accounts</h1>
          <p className="mt-2 text-sm text-gray-500">
            Industry, academician, and institution accounts stay locked until
            approved.
          </p>
        </div>

        {(error || logoutError) && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {error || logoutError}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-gray-400">Loading pending accounts...</p>
        ) : accounts.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-8 text-center">
            <p className="font-semibold text-white">No accounts need review</p>
            <p className="mt-2 text-sm text-gray-500">
              New organization and educator registrations will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {accounts.map((account) => (
              <article
                key={account.id}
                className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-white">{account.name}</h2>
                      <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                        {account.role.toLowerCase()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-400">{account.email}</p>
                    {account.company && (
                      <p className="text-sm text-gray-300">
                        {account.company.name}
                        {account.company.sector
                          ? ` · ${account.company.sector}`
                          : ""}
                      </p>
                    )}
                    {account.academicianProfile && (
                      <p className="text-sm text-gray-300">
                        {account.academicianProfile.department}
                        {account.academicianProfile.designation
                          ? ` · ${account.academicianProfile.designation}`
                          : ""}
                      </p>
                    )}
                    {account.institutionProfile && (
                      <p className="text-sm text-gray-300">
                        {account.institutionProfile.institutionName} · Contact:{" "}
                        {account.institutionProfile.contactPerson}
                      </p>
                    )}
                    <p className="text-xs text-gray-600">
                      Registered {new Date(account.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={reviewingId === account.id}
                      onClick={() => void reviewAccount(account.id, "REJECT")}
                      className="rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      disabled={reviewingId === account.id}
                      onClick={() => void reviewAccount(account.id, "APPROVE")}
                      className="rounded-xl bg-emerald-400 px-4 py-2 text-sm font-bold text-gray-950 hover:bg-emerald-300 disabled:opacity-50"
                    >
                      {reviewingId === account.id ? "Saving..." : "Approve"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
