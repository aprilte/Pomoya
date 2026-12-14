const maxImageBytes = 512 * 1024;

export async function onRequest({ request, params }) {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const { videoId } = params;
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
        return new Response(null, { status: 400 });
    }

    try {
        const upstream = await fetch(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, {
            redirect: "manual",
            signal: AbortSignal.timeout(8000)
        });
        if (upstream.status === 404) return new Response(null, { status: 404 });
        if (!upstream.ok || upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/jpeg") {
            return new Response(null, { status: 502 });
        }

        const reader = upstream.body?.getReader();
        if (!reader) return new Response(null, { status: 502 });

        const chunks = [];
        let totalBytes = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            totalBytes += value.byteLength;
            if (totalBytes > maxImageBytes) {
                await reader.cancel();
                return new Response(null, { status: 502 });
            }
            chunks.push(value);
        }

        const image = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) {
            image.set(chunk, offset);
            offset += chunk.byteLength;
        }

        return new Response(request.method === "HEAD" ? null : image, {
            headers: {
                "Cache-Control": "public, max-age=3600",
                "Content-Type": "image/jpeg"
            }
        });
    } catch (error) {
        if (error?.name === "TimeoutError") return new Response(null, { status: 504 });
        console.warn("YouTube thumbnail request failed", error);
        return new Response(null, { status: 502 });
    }
}
