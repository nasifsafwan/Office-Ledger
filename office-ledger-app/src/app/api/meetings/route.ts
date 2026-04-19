import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Meeting } from "@/models/Meeting";

function toMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function serializeMeeting(record: {
  _id: unknown;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  description?: string | null;
  meetingLink?: string | null;
  organizerId: { toString(): string };
  organizerName: string;
  conflictWithPrayer: boolean;
  conflictWithMeeting: boolean;
}) {
  return {
    id: record._id?.toString(),
    title: record.title,
    date: record.date,
    startTime: record.startTime,
    endTime: record.endTime,
    description: record.description ?? "",
    meetingLink: record.meetingLink ?? undefined,
    organizerId: record.organizerId.toString(),
    organizerName: record.organizerName,
    conflictWithPrayer: record.conflictWithPrayer,
    conflictWithMeeting: record.conflictWithMeeting,
  };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId) {
      return NextResponse.json({ meetings: [] }, { status: session ? 200 : 401 });
    }

    await connectDB();

    const records = await Meeting.find({ locationId: session.user.locationId })
      .sort({ date: 1, startTime: 1 })
      .limit(500);

    return NextResponse.json({ meetings: records.map(serializeMeeting) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load meetings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.locationId) {
      return NextResponse.json({ error: "Join a workspace before scheduling meetings." }, { status: 400 });
    }

    const { title, date, startTime, endTime, description, meetingLink, conflictWithPrayer } = await req.json();
    const normalizedTitle = typeof title === "string" ? title.trim() : "";
    const normalizedDate = typeof date === "string" ? date.trim() : "";
    const normalizedStartTime = typeof startTime === "string" ? startTime.trim() : "";
    const normalizedEndTime = typeof endTime === "string" ? endTime.trim() : "";
    const normalizedDescription = typeof description === "string" ? description.trim() : "";
    const normalizedMeetingLink = typeof meetingLink === "string" ? meetingLink.trim() : "";

    if (!normalizedTitle || !normalizedDate || !normalizedStartTime || !normalizedEndTime) {
      return NextResponse.json({ error: "Meeting title, date, start time, and end time are required." }, { status: 400 });
    }

    if (toMinutes(normalizedEndTime) <= toMinutes(normalizedStartTime)) {
      return NextResponse.json({ error: "End time must be later than start time." }, { status: 400 });
    }

    if (normalizedMeetingLink && !/^https?:\/\//i.test(normalizedMeetingLink)) {
      return NextResponse.json(
        { error: "Meeting link must start with http:// or https://." },
        { status: 400 },
      );
    }

    await connectDB();

    const overlappingMeeting = await Meeting.findOne({
      locationId: session.user.locationId,
      date: normalizedDate,
      startTime: { $lt: normalizedEndTime },
      endTime: { $gt: normalizedStartTime },
    }).select("_id");

    const record = await Meeting.create({
      locationId: session.user.locationId,
      title: normalizedTitle,
      date: normalizedDate,
      startTime: normalizedStartTime,
      endTime: normalizedEndTime,
      description: normalizedDescription || undefined,
      meetingLink: normalizedMeetingLink || undefined,
      organizerId: session.user.id,
      organizerName: session.user.name ?? "Workspace user",
      conflictWithPrayer: Boolean(conflictWithPrayer),
      conflictWithMeeting: Boolean(overlappingMeeting),
    });

    return NextResponse.json({ meeting: serializeMeeting(record) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create meeting";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
