import type { Instrumentation } from "next";


export async function register() {
  // Database setup runs in the build. Doing it again while a page is opening
  // can take the process down before the response is sent.
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    console.error("RepPilot edge request error");
    return;
  }
  const { reportError } = await import("@/lib/monitoring");
  await reportError(error, {
    method: request.method,
    route: context.routePath,
    routeType: context.routeType,
  });
};
