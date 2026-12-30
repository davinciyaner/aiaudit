import * as cheerio from 'cheerio'

// Schutz fuer HTML von fremden Seiten, solange cheerio noch domutils 3 nutzt (offene
// domutils-Advisories: quadratische Laufzeit bzw. Stack-Overflow bei extrem tiefer
// Verschachtelung). Das Parsen selbst ist linear — teuer werden erst text(), find() & Co.
// auf tiefen Baeumen (gemessen: 200.000 Ebenen ≈ 15 s pro Aufruf, blockiert den Event-Loop).

// Echte Seiten liegen fast immer weit darunter (typisch 30–150 KB); title, meta, JSON-LD
// und H1 stehen ohnehin am Anfang des Dokuments.
export const MAX_HTML_CHARS = 2 * 1024 * 1024

// Echte Seiten sind selten tiefer als 30–150 Ebenen; 1000 laesst viel Luft.
export const MAX_DOM_DEPTH = 1000

// Kappt alles unterhalb von maxDepth. Iterativ, damit der Schutz selbst nicht ueberlaeuft.
function pruneDeepNodes(root, maxDepth) {
    const stack = [[root, 0]]
    let pruned = false
    while (stack.length) {
        const [node, depth] = stack.pop()
        if (!node.children?.length) continue
        if (depth >= maxDepth) {
            node.children = []
            pruned = true
            continue
        }
        for (const child of node.children) stack.push([child, depth + 1])
    }
    return pruned
}

export function loadHtml(html, options) {
    const input = typeof html === 'string' && html.length > MAX_HTML_CHARS
        ? html.slice(0, MAX_HTML_CHARS)
        : (html ?? '')
    const $ = cheerio.load(input, options)
    pruneDeepNodes($.root()[0], MAX_DOM_DEPTH)
    return $
}
