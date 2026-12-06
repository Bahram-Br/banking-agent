import { describe, it, expect, vi, afterEach } from "vitest";
import { proxyFetch } from "../src/proxyFetch";

const URL = "https://example.com/v1/chat/completions";

function jsonRequest(stream: boolean): { input: string; init: RequestInit } {
    return {
        input: URL,
        init: {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model: "test", messages: [], stream }),
        },
    };
}

describe("proxyFetch", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("rewrites text/event-stream to application/json for non-streaming requests", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(
                new Response(JSON.stringify({ choices: [] }), {
                    status: 200,
                    headers: { "Content-Type": "text/event-stream" },
                }),
            ),
        );

        const response = await proxyFetch(jsonRequest(false).input, jsonRequest(false).init);

        expect(response.headers.get("content-type")).toBe("application/json");
        expect(await response.json()).toEqual({ choices: [] });
    });

    it("keeps text/event-stream for streaming requests", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(
                new Response("data: {}\n\n", {
                    status: 200,
                    headers: { "Content-Type": "text/event-stream" },
                }),
            ),
        );

        const response = await proxyFetch(jsonRequest(true).input, jsonRequest(true).init);

        expect(response.headers.get("content-type")).toBe("text/event-stream");
    });

    it("leaves an already-json response untouched", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(
                new Response(JSON.stringify({ choices: [] }), {
                    status: 200,
                    headers: { "Content-Type": "application/json" },
                }),
            ),
        );

        const response = await proxyFetch(jsonRequest(false).input, jsonRequest(false).init);

        expect(response.headers.get("content-type")).toBe("application/json");
    });
});