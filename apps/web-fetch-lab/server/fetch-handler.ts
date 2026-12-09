import { experimental_createWebFetchTool as createWebFetchTool } from "@ai-sdk/tool-web-fetch"
import { createFixtureAwareFetch } from "./fixture-fetch"
import { allowedHosts, boundedFetch, isAllowedUrl, trustedLocalOrigin, MAX_DOWNLOAD_BYTES, DOWNLOAD_TIMEOUT_MS } from "./outbound-policy"
import {
  buildUserMessages,
  type FetchRequestBody,
  resolveSafety,
} from "./tool-options"

export type FetchApiResult = {
  rawHtml: string | null
  rawError?: string
  tool: Awaited<ReturnType<ReturnType<typeof createWebFetchTool>["execute"]>>
}

async function fetchRawHtml(url: string, useFixtureTransport: boolean): Promise<string> {
  const local = trustedLocalOrigin()
  if (local && allowedHosts.has("127.0.0.1") && new URL(url).origin === local) {
    // The operator explicitly trusted exactly this local origin. DNS/private-IP
    // validation is intentionally bypassed only for this direct raw fetch.
    const response = await boundedFetch((input, init) => fetch(input, init))(url, { method: "GET" })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.text()
  }
  const transport = boundedFetch(createFixtureAwareFetch(useFixtureTransport), useFixtureTransport)
  const response = await transport(url, { method: "GET" })
  if (!response.ok) {
    void response.body?.cancel()
    throw new Error(`HTTP ${response.status}`)
  }
  return await response.text()
}

export async function handleFetchRequest(body: FetchRequestBody): Promise<FetchApiResult> {
  const { url, offset = 0, useFixtureTransport = false, userMessageText, safety } = body
  const resolved = resolveSafety(safety)
  if (!isAllowedUrl(url)) {
    return { rawHtml: null, rawError: "Unable to fetch raw HTML", tool: { type: "error", url, errorCode: "url_not_allowed", message: "URL is not allowed by server policy" } }
  }

  const webFetch = createWebFetchTool({
    allowedDomains: resolved.allowedDomains,
    requireUrlInUserMessage: resolved.requireUrlInUserMessage,
    maxLength: resolved.maxLength,
    maxBytes: MAX_DOWNLOAD_BYTES,
    timeout: DOWNLOAD_TIMEOUT_MS,
    fetch: boundedFetch(createFixtureAwareFetch(useFixtureTransport), useFixtureTransport),
  })

  const messages = buildUserMessages(userMessageText ?? url)

  const [rawResult, toolResult] = await Promise.allSettled([
    fetchRawHtml(url, useFixtureTransport),
    webFetch.execute!(
      { url, offset },
      { messages, toolCallId: "manual", abortSignal: AbortSignal.timeout(60_000) },
    ),
  ])

  return {
    rawHtml: rawResult.status === "fulfilled" ? rawResult.value : null,
    rawError: rawResult.status === "rejected" ? "Unable to fetch raw HTML" : undefined,
    tool: toolResult.status === "fulfilled"
      ? toolResult.value
      : {
          type: "error",
          url,
          errorCode: "network_error",
          message: "Unable to fetch page",
        },
  }
}
