import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Location } from "@/models/Location";
import { Organization } from "@/models/Organization";
import { User } from "@/models/User";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Manager update failed";
}

function normalizeOptionalObjectId(value: unknown) {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  return mongoose.Types.ObjectId.isValid(trimmed) ? trimmed : null;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ managerId: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "superadmin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { managerId } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(managerId)) {
      return NextResponse.json({ error: "Manager id is invalid." }, { status: 400 });
    }

    const { name, email, employeeId, organizationId } = await req.json();
    const normalizedName = typeof name === "string" ? name.trim() : "";
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const normalizedEmployeeId = typeof employeeId === "string" ? employeeId.trim() : "";
    const normalizedOrganizationId = normalizeOptionalObjectId(organizationId);

    if (!normalizedName || !normalizedEmail || !normalizedEmployeeId) {
      return NextResponse.json({ error: "Name, email, and employee ID are required." }, { status: 400 });
    }

    if (normalizedOrganizationId === null) {
      return NextResponse.json({ error: "Organization id is invalid." }, { status: 400 });
    }

    if (!normalizedOrganizationId) {
      return NextResponse.json({ error: "Managers must belong to an organization." }, { status: 400 });
    }

    await connectDB();

    const organizationExists = await Organization.exists({ _id: normalizedOrganizationId });
    if (!organizationExists) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const duplicateUser = await User.findOne({
      _id: { $ne: managerId },
      $or: [{ email: normalizedEmail }, { employeeId: normalizedEmployeeId }],
    }).select("_id");

    if (duplicateUser) {
      return NextResponse.json({ error: "A user with this email or employee ID already exists." }, { status: 409 });
    }

    const manager = await User.findOne({ _id: managerId, role: "manager" });
    if (!manager) {
      return NextResponse.json({ error: "Manager not found." }, { status: 404 });
    }

    manager.name = normalizedName;
    manager.email = normalizedEmail;
    manager.employeeId = normalizedEmployeeId;
    manager.organizationId = normalizedOrganizationId;

    if (manager.locationId) {
      const currentLocation = await Location.findById(manager.locationId).select("organizationId");
      if (!currentLocation || currentLocation.organizationId.toString() !== (normalizedOrganizationId ?? "")) {
        manager.locationId = undefined;
      }
    }

    await manager.save();

    return NextResponse.json({
      manager: {
        id: manager._id.toString(),
        name: manager.name,
        email: manager.email,
        employeeId: manager.employeeId,
        organizationId: manager.organizationId?.toString() ?? null,
        locationId: manager.locationId?.toString() ?? null,
      },
    });
  } catch (error: unknown) {
    if (typeof error === "object" && error && "code" in error && error.code === 11000) {
      return NextResponse.json({ error: "A user with this email or employee ID already exists." }, { status: 409 });
    }

    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
