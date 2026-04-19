import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { Location } from "@/models/Location";
import { User } from "@/models/User";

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

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !["manager", "superadmin"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, address } = await req.json();
    const trimmedName = String(name ?? "").trim();
    const trimmedAddress = String(address ?? "").trim();

    if (trimmedName.length < 3 || trimmedAddress.length < 8) {
      return NextResponse.json({ error: "Workspace name or address is invalid" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json({ error: "Manager account not found" }, { status: 404 });
    }

    let organizationId = user.organizationId;
    if (!organizationId) {
      const organization = await Organization.create({
        name: trimmedName,
        billingEmail: session.user.email,
      });
      organizationId = organization._id;
      user.organizationId = organizationId;
    }

    const inviteCode = await createUniqueInviteCode();
    let location = await Location.findOne({ managerId: user._id });

    if (location) {
      location.name = trimmedName;
      location.address = trimmedAddress;
      location.timezone = "Asia/Dhaka";
      location.officeStartTime = location.officeStartTime ?? "09:00";
      location.officeEndTime = location.officeEndTime ?? "17:30";
      location.lateThresholdMinutes = location.lateThresholdMinutes ?? 15;
      location.weekendDays = location.weekendDays ?? [5, 6];
      location.remoteDaysPerWeek = location.remoteDaysPerWeek ?? 2;
      location.requireManagerApproval = location.requireManagerApproval ?? true;
      location.scheduledBreaks = location.scheduledBreaks ?? [];
      location.organizationId = organizationId;
      location.inviteCode = inviteCode;
      await location.save();
    } else {
      location = await Location.create({
        organizationId,
        name: trimmedName,
        address: trimmedAddress,
        timezone: "Asia/Dhaka",
        officeStartTime: "09:00",
        officeEndTime: "17:30",
        lateThresholdMinutes: 15,
        weekendDays: [5, 6],
        remoteDaysPerWeek: 2,
        requireManagerApproval: true,
        scheduledBreaks: [],
        managerId: user._id,
        inviteCode,
      });
    }

    user.locationId = location._id;
    await user.save();

    return NextResponse.json({
      workspace: {
        id: location._id.toString(),
        organizationId: organizationId.toString(),
        name: location.name,
        address: location.address ?? "",
        timezone: location.timezone,
        officeStartTime: location.officeStartTime ?? "09:00",
        officeEndTime: location.officeEndTime ?? "17:30",
        inviteCode: location.inviteCode,
        capacity: location.capacity ?? 0,
        lateThresholdMinutes: location.lateThresholdMinutes ?? 15,
        weekendDays: location.weekendDays ?? [5, 6],
        remoteDaysPerWeek: location.remoteDaysPerWeek ?? 2,
        requireManagerApproval: location.requireManagerApproval ?? true,
        scheduledBreaks: location.scheduledBreaks ?? [],
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create workspace";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
