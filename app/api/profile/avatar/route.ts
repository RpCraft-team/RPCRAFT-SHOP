import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Profile picture uploads are permanently disabled." },
    { status: 410 }
  );
}
