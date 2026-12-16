const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

export async function onRequestGet(_context?: {
  env?: Record<string, string | undefined>;
}) {
  return new Response(
    JSON.stringify({ configured: true, mode: "env" }),
    { headers: JSON_HEADERS }
  );
}
