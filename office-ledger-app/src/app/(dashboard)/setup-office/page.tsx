"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Building2, KeyRound, MapPinned } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/app/ui";
import { getDashboardPathForRole } from "@/lib/navigation";
import { useWorkspaceStore } from "@/lib/workspace-store";

export default function SetupOfficePage() {
  const { data: session, status, update } = useSession();
  const { snapshot, setSnapshot } = useWorkspaceStore();
  const [officeName, setOfficeName] = useState("");
  const [officeAddress, setOfficeAddress] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [joinMessage, setJoinMessage] = useState("");
  const router = useRouter();

  const isManager = session?.user?.role === "manager";
  const currentUserId = session?.user?.id;

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setJoinMessage("");
    setLoading(true);

    const trimmedName = officeName.trim();
    const trimmedAddress = officeAddress.trim();
    if (trimmedName.length < 3) {
      setError("Office name must be at least 3 characters.");
      setLoading(false);
      return;
    }
    if (trimmedAddress.length < 8) {
      setError("Workspace address must be at least 8 characters.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, address: trimmedAddress }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Failed to create workspace.");
        setLoading(false);
        return;
      }

      const workspace = data.workspace;
      setSnapshot((current) => ({
        ...current,
        office: {
          ...current.office,
          name: workspace.name,
          address: workspace.address,
          region: workspace.address,
          timezone: workspace.timezone,
          inviteCode: workspace.inviteCode,
          capacity: workspace.capacity ?? 0,
          onboardingComplete: true,
        },
        joinedUserIds: currentUserId ? Array.from(new Set([...current.joinedUserIds, currentUserId])) : current.joinedUserIds,
      }));

      await update?.({ organizationId: workspace.organizationId, locationId: workspace.id });
      router.push(getDashboardPathForRole(session?.user?.role));
      router.refresh();
    } catch {
      setError("Failed to create workspace.");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setJoinMessage("");
    setLoading(true);

    const normalizedCode = joinCode.trim().toUpperCase();
    if (normalizedCode.length !== 6) {
      setError("Invite code must be exactly 6 characters.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/workspaces/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: normalizedCode }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Failed to join workspace.");
        setLoading(false);
        return;
      }

      const workspace = data.workspace;
      setSnapshot((current) => ({
        ...current,
        office: {
          ...current.office,
          name: workspace.name,
          address: workspace.address,
          region: workspace.address,
          timezone: workspace.timezone,
          inviteCode: workspace.inviteCode,
          capacity: workspace.capacity ?? 0,
          onboardingComplete: true,
        },
        joinedUserIds: currentUserId ? Array.from(new Set([...current.joinedUserIds, currentUserId])) : current.joinedUserIds,
      }));

      setJoinMessage(`Joined ${workspace.name}. Redirecting to your dashboard...`);
      await update?.({ organizationId: workspace.organizationId, locationId: workspace.id });
      router.push(getDashboardPathForRole(session?.user?.role));
      router.refresh();
    } catch {
      setError("Failed to join workspace.");
    } finally {
      setLoading(false);
    }
  };

  if (status === "loading") {
    return <div className="p-8 text-center text-slate-500">Loading workspace setup...</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Workspace setup"
        title={`Welcome, ${session?.user?.name ?? "team"}`}
        description={
          isManager
            ? "Create the workspace with a real office name and address before the dashboard opens up."
            : "Enter the invite code shared by your manager to join your office workspace."
        }
      />

      <div className="grid gap-6 md:grid-cols-2">
        {isManager ? (
          <SectionCard title="Create workspace" description="Managers need a workspace name and address before operational modules unlock.">
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="input-shell">
                <label className="input-label">Workspace name</label>
                <input
                  className="input-control"
                  value={officeName}
                  onChange={(event) => setOfficeName(event.target.value)}
                  placeholder="Global HQ"
                />
              </div>
              <div className="input-shell">
                <label className="input-label">Workspace address</label>
                <textarea
                  className="input-control min-h-24 resize-y"
                  value={officeAddress}
                  onChange={(event) => setOfficeAddress(event.target.value)}
                  placeholder="House 14, Road 7, Banani, Dhaka"
                />
              </div>
              <button disabled={loading} className="cta-primary w-full">
                <Building2 className="h-4 w-4" />
                {loading ? "Creating workspace..." : "Create workspace"}
              </button>
            </form>
          </SectionCard>
        ) : null}

        <SectionCard
          title="Join existing office"
          description="This checks the code against the live workspace records, not just your browser."
        >
          <form onSubmit={handleJoin} className="space-y-4">
            <div className="input-shell">
              <label className="input-label">Invite code</label>
              <input
                className="input-control text-center text-lg font-semibold tracking-[0.35em] uppercase"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                maxLength={6}
                placeholder="ABC123"
              />
            </div>
            <button disabled={loading} className="cta-primary w-full">
              <KeyRound className="h-4 w-4" />
              {loading ? "Verifying..." : "Join workspace"}
            </button>
            {joinMessage ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{joinMessage}</p> : null}
            {error ? <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p> : null}
          </form>
        </SectionCard>
      </div>

      <SectionCard title="Workspace profile" description="Managers unlock the full dashboard after this profile is created.">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="surface-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Workspace</p>
            <p className="mt-2 font-semibold text-slate-950">{snapshot.office.name || "Not created yet"}</p>
          </div>
          <div className="surface-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Address</p>
            <p className="mt-2 flex items-center gap-2 font-semibold text-slate-950">
              <MapPinned className="h-4 w-4" />
              {snapshot.office.address || "Not added yet"}
            </p>
          </div>
          <div className="surface-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Status</p>
            <p className="mt-2 font-semibold text-slate-950">{snapshot.office.onboardingComplete ? "Ready" : "Pending setup"}</p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
