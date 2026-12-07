import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const savedLanguage = request.cookies.get("rpcraft-language")?.value;

  if (savedLanguage !== "fa" && savedLanguage !== "en") {
    const country = request.headers.get("cf-ipcountry") || "";
    const language = country.toUpperCase() === "IR" ? "fa" : "en";
    response.cookies.set("rpcraft-language", language, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax"
    });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
