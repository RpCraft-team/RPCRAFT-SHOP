import type { ShopEnv } from "@/lib/cloudflare/env";

type TurnstileResult = {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
};

export async function verifyTurnstile(
  env: ShopEnv,
  token: string,
  remoteIp?: string
): Promise<string | null> {
  if (!env.TURNSTILE_SECRET_KEY || !token || token.length > 2048) {
    return !env.TURNSTILE_SECRET_KEY ? "missing-input-secret" : "missing-input-response";
  }

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token
  });

  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body
      }
    );

    if (!response.ok) return "siteverify-http-error";
    const result = await response.json() as TurnstileResult;
    if (result.success === true) return null;
    const codes = result["error-codes"] ?? ["unknown"];
    console.warn("Turnstile verification rejected:", codes);
    return codes.join(",");
  } catch {
    return "siteverify-network-error";
  }
}
