import { readBoundedJsonObject, sleep } from "../../shared/apiHelpers";
import { DEV_ANSWERS } from "../../shared/devAnswers";
import { createDevAuthStore } from "../../shared/devAuthStore";

const FAILURE_DELAY_MS = 300;
const devAuthStore = createDevAuthStore();

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

export async function onRequestPost({
  request,
  env,
}: {
  request: Request;
  env: Record<string, string | undefined>;
}) {
  const parsedBody = await readBoundedJsonObject(request);
  if (parsedBody.ok === false) {
    return new Response(JSON.stringify({ error: parsedBody.error }), {
      status: parsedBody.status,
      headers: JSON_HEADERS,
    });
  }

  const result = await devAuthStore.authenticateRequest(parsedBody.data, env.DEV_PASSWORD);
  if (!result.ok) {
    if (result.status === 401) {
      await sleep(FAILURE_DELAY_MS);
    }
    return new Response(JSON.stringify({ error: result.error }), {
      status: result.status,
      headers: JSON_HEADERS,
    });
  }

  return new Response(JSON.stringify({ answers: DEV_ANSWERS, token: result.token }), {
    headers: JSON_HEADERS,
  });
}
