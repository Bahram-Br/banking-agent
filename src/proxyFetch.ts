/**
 * Custom fetch for the OpenAI SDK. Some proxies return
 * `Content-Type: text/event-stream` even for non-streaming responses, which
 * makes the SDK treat the body as a raw string. When a request is not
 * streaming, rewrite the response content-type to `application/json` so the
 * SDK parses the JSON body normally.
 */
async function isStreamingRequest(input: RequestInfo | URL, init?: RequestInit): Promise<boolean> {
    const request = new Request(input, init);
    if (!request.body) return false;
    try {
        const parsed = JSON.parse(await request.clone().text()) as { stream?: unknown };
        return parsed.stream === true;
    } catch {
        return false;
    }
}

export async function proxyFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
): Promise<Response> {
    const isStreaming = await isStreamingRequest(input, init);
    const response = await fetch(input, init);

    if (!isStreaming && response.headers.get("content-type")?.includes("text/event-stream")) {
        const headers = new Headers(response.headers);
        headers.set("content-type", "application/json");
        return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
        });
    }

    return response;
}