import { NextResponse } from "next/server";
import mongoose from "mongoose";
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { taskId } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return NextResponse.json({ error: "Task id is invalid." }, { status: 400 });
    }

    const payload = await req.json();
    const updates: Record<string, string> = {};

    if ("status" in payload) {
      const normalizedStatus = String(payload.status ?? "");
      if (!taskStatuses.has(normalizedStatus)) {
        return NextResponse.json({ error: "Task status is invalid." }, { status: 400 });
      }
      updates.status = normalizedStatus;
    }

    if (["manager", "superadmin", "employee"].includes(session.user.role)) {
      if ("title" in payload) {
        const normalizedTitle = typeof payload.title === "string" ? payload.title.trim() : "";
        if (!normalizedTitle) {
          return NextResponse.json({ error: "Task title is required." }, { status: 400 });
        }
        updates.title = normalizedTitle;
      }

      if ("description" in payload) {
        updates.description = typeof payload.description === "string" ? payload.description.trim() : "";
      }

      if ("priority" in payload) {
        const normalizedPriority = String(payload.priority ?? "");
        if (!taskPriorities.has(normalizedPriority)) {
          return NextResponse.json({ error: "Task priority is invalid." }, { status: 400 });
        }
        updates.priority = normalizedPriority;
      }

      if ("deadline" in payload) {
        const normalizedDeadline = typeof payload.deadline === "string" ? payload.deadline.trim() : "";
        if (!normalizedDeadline) {
          return NextResponse.json({ error: "Task deadline is required." }, { status: 400 });
        }
        updates.deadline = normalizedDeadline;
      }

      if ("assignedToName" in payload) {
        updates.assignedToName =
          typeof payload.assignedToName === "string" && payload.assignedToName.trim()
            ? payload.assignedToName.trim()
            : "Workspace team";
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid task updates were provided." }, { status: 400 });
    }

    await connectDB();

    const record = await Task.findOneAndUpdate(
      { _id: taskId, locationId: session.user.locationId },
      updates,
      { new: true },
    );

    if (!record) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ task: serializeTask(record) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId || !["manager", "superadmin", "employee"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { taskId } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return NextResponse.json({ error: "Task id is invalid." }, { status: 400 });
    }

    await connectDB();

    const record = await Task.findOneAndDelete({
      _id: taskId,
      locationId: session.user.locationId,
    });

    if (!record) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
