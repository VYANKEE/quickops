type Handler = (req: Request) => Response | Promise<Response>;

export function safely(handler: Handler): Handler {
  return async (req) => {
    try {
      return await handler(req);
    } catch (err) {
      console.error(err);
      return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
    }
  };
}
