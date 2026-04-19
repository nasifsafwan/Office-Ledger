import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Location } from "@/models/Location";
import { normalizeWorkspacePolicyInput } from "@/lib/workspace-policy";

function serializeWorkspace(location: {
  _id: { toString(): string };
  organizationId: { toString(): string };
  name: string;
  address?: string | null;
  timezone: string;
  officeStartTime?: string | null;
  officeEndTime?: string | null;
  inviteCode: string;
  capacity?: number | null;
  lateThresholdMinutes?: number | null;
  weekendDays?: number[] | null;
  remoteDaysPerWeek?: number | null;
  requireManagerApproval?: boolean | null;
  scheduledBreaks?: Array<{
    id: string;
    name: string;
    start: string;
    end: string;
    category: "prayer" | "lunch" | "focus" | "other";
  }> | null;
}) {
  return {
    id: location._id.toString(),
    organizationId: location.organizationId.toString(),
    name: location.name,
    address: location.address ?? "",
    timezone: location.timezone,
    officeStartTime: location.officeStartTime ?? "09:00",
    officeEndTime: location.officeEndTime ?? "17:30",
    inviteCode: location.inviteCode,
    capacity: location.capacity ?? 0,
    lateThresholdMinutes: location.lateThresholdMinutes ?? 15,
    weekendDays: Array.isArray(location.weekendDays) ? location.weekendDays : [5, 6],
    remoteDaysPerWeek: location.remoteDaysPerWeek ?? 2,
    requireManagerApproval: location.requireManagerApproval ?? true,
    scheduledBreaks: Array.isArray(location.scheduledBreaks) ? location.scheduledBreaks : [],
  };
}

function createInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

async function createUniqueInviteCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = createInviteCode();
    const existing = await Location.findOne({ inviteCode: code }).select("_id").lean();
    if (!existing) {
      return code;
    }
  }

  throw new Error("Failed to generate a unique invite code");
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!session.user.locationId) {
      return NextResponse.json({ workspace: null });
    }

    await connectDB();

    const location = await Location.findById(session.user.locationId);
    if (!location) {
      return NextResponse.json({ workspace: null });
    }

    if (!location.inviteCode) {
      location.inviteCode = await createUniqueInviteCode();
      await location.save();
    }

    return NextResponse.json({
      workspace: serializeWorkspace(location),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load workspace";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId || !["manager", "superadmin"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      officeStartTime,
      officeEndTime,
      lateThresholdMinutes,
      weekendDays,
      remoteDaysPerWeek,
      requireManagerApproval,
      scheduledBreaks,
    } = await req.json();
    const normalized = normalizeWorkspacePolicyInput({
      officeStartTime,
      officeEndTime,
      lateThresholdMinutes,
      weekendDays,
      remoteDaysPerWeek,
      requireManagerApproval,
      scheduledBreaks,
    });

    if (!normalized.ok) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }

    await connectDB();

    const location = await Location.findByIdAndUpdate(
      session.user.locationId,
      {
        officeStartTime: normalized.data.officeStartTime,
        officeEndTime: normalized.data.officeEndTime,
        lateThresholdMinutes: normalized.data.lateThresholdMinutes,
        weekendDays: normalized.data.weekendDays,
        remoteDaysPerWeek: normalized.data.remoteDaysPerWeek,
        requireManagerApproval: normalized.data.requireManagerApproval,
        scheduledBreaks: normalized.data.scheduledBreaks,
      },
      { new: true },
    );

    if (!location) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    return NextResponse.json({
      workspace: serializeWorkspace(location),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update workspace";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
