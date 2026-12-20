import OpenAI from "openai";
import { loadConfig } from "./config";
import { proxyFetch } from "./proxyFetch";

export function createClient(): OpenAI {
    const { token, proxyBaseUrl } = loadConfig();
    return new OpenAI({
        apiKey: token || undefined,
        baseURL: proxyBaseUrl || undefined,
        fetch: proxyFetch,
    });
}
