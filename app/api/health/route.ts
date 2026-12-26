// GET /api/health
// A quick way to check that the server side of the app is running.
export function GET() {
  return Response.json({ status: "ok", app: "twiggy-genie" });
}
