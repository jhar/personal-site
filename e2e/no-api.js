const worker = { fetch: () => new Response("The tests fake the API.", { status: 503 }) };
export default worker;
