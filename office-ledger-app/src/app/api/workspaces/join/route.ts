import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Location } from "@/models/Location";
import { User } from "@/models/User";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { inviteCode } = await req.json();
    const normalizedCode = String(inviteCode ?? "").trim().toUpperCase();

    if (normalizedCode.length !== 6) {
      return NextResponse.json({ error: "Invite code must be exactly 6 characters" }, { status: 400 });
    }

    await connectDB();

    const location = await Location.findOne({ inviteCode: normalizedCode, isActive: true });
    if (!location) {
      return NextResponse.json({ error: "Invite code not recognized" }, { status: 404 });
    }

    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json({ error: "User account not found" }, { status: 404 });
    }

    user.organizationId = location.organizationId;
    user.locationId = location._id;
    await user.save();

    return NextResponse.json({
      workspace: {
        id: location._id.toString(),
        organizationId: location.organizationId.toString(),
        name: location.name,
        address: location.address ?? "",
        timezone: location.timezone,
        inviteCode: location.inviteCode,
        capacity: location.capacity ?? 0,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to join workspace";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
