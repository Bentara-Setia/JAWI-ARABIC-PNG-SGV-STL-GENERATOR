/*
 * CLOUDFLARE PAGES FUNCTION
 * Simpan fail ini sebagai: functions/api/gemini.js
 * Tetapkan Cloudflare Pages Secret: GEMINI_API_KEY
 * Jangan letakkan API key Gemini dalam HTML atau JavaScript pelayar.
 */

export async function onRequestPost({ request, env }) {
    try {
        if (!env.GEMINI_API_KEY) {
            return jsonResponse({
                error: { message: 'GEMINI_API_KEY belum ditetapkan dalam Cloudflare Pages Settings > Variables and Secrets.' }
            }, 500);
        }

        const origin = request.headers.get('Origin');
        const requestOrigin = new URL(request.url).origin;
        if (origin && origin !== requestOrigin) {
            return jsonResponse({ error: { message: 'Permintaan silang domain tidak dibenarkan.' } }, 403);
        }

        if (request.method !== 'POST') {
            return jsonResponse({ error: { message: 'Kaedah permintaan tidak dibenarkan.' } }, 405);
        }

        const contentLength = Number(request.headers.get('Content-Length') || 0);
        if (contentLength > 40000) {
            return jsonResponse({ error: { message: 'Data teks terlalu besar.' } }, 413);
        }

        const rawBody = await request.text();
        if (!rawBody || rawBody.length > 40000) {
            return jsonResponse({ error: { message: 'Data permintaan kosong atau terlalu besar.' } }, 400);
        }

        let payload;
        try {
            payload = JSON.parse(rawBody);
        } catch (_) {
            return jsonResponse({ error: { message: 'Format JSON tidak sah.' } }, 400);
        }

        if (!payload || !Array.isArray(payload.contents) || !payload.contents.length) {
            return jsonResponse({ error: { message: 'Data teks untuk penukaran tidak lengkap.' } }, 400);
        }

        const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
        const upstream = await fetch(`${geminiUrl}?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload)
        });

        const responseBody = await upstream.text();
        return new Response(responseBody, {
            status: upstream.status,
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store, max-age=0',
                'X-Content-Type-Options': 'nosniff'
            }
        });
    } catch (error) {
        return jsonResponse({ error: { message: error?.message || 'Ralat pelayan semasa menghubungi Gemini.' } }, 500);
    }
}

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store, max-age=0',
            'X-Content-Type-Options': 'nosniff'
        }
    });
}

