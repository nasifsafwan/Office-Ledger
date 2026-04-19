import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Task } from "@/models/Task";

const taskPriorities = new Set(["low", "medium", "high", "urgent"]);
const taskStatuses = new Set(["backlog", "todo", "in_progress", "done", "blocked"]);

function serializeTask(record: {
  _id: unknown;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  deadline: string;
  assignedToName: string;
  assignedByName: string;
}) {
  return {
    id: record._id?.toString(),
    title: record.title,
    description: record.description ?? "",
    priority: record.priority,
    status: record.status,
    deadline: record.deadline,
    assignedToName: record.assignedToName,
    assignedByName: record.assignedByName,
  };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId) {
      return NextResponse.json({ tasks: [] }, { status: session ? 200 : 401 });
    }

    await connectDB();

    const records = await Task.find({ locationId: session.user.locationId })
      .sort({ deadline: 1, createdAt: -1 })
      .limit(500);

    return NextResponse.json({ tasks: records.map(serializeTask) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load tasks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId || !["manager", "superadmin", "employee"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { title, description, priority, status, deadline, assignedToName } = await req.json();
    const normalizedTitle = typeof title === "string" ? title.trim() : "";
    const normalizedDescription = typeof description === "string" ? description.trim() : "";
    const normalizedPriority = String(priority ?? "");
    const normalizedStatus = String(status ?? "");
    const normalizedDeadline = typeof deadline === "string" ? deadline.trim() : "";
    const normalizedAssignedToName =
      typeof assignedToName === "string" && assignedToName.trim() ? assignedToName.trim() : "Workspace team";

    if (!normalizedTitle || !normalizedDeadline) {
      return NextResponse.json({ error: "Task title and deadline are required." }, { status: 400 });
    }

    if (!taskPriorities.has(normalizedPriority) || !taskStatuses.has(normalizedStatus)) {
      return NextResponse.json({ error: "Task priority or status is invalid." }, { status: 400 });
    }

    await connectDB();

    const record = await Task.create({
      locationId: session.user.locationId,
      title: normalizedTitle,
      description: normalizedDescription || undefined,
      priority: normalizedPriority,
      status: normalizedStatus,
      deadline: normalizedDeadline,
      assignedToName: normalizedAssignedToName,
      assignedByName: session.user.name ?? "Manager",
    });

    return NextResponse.json({ task: serializeTask(record) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
