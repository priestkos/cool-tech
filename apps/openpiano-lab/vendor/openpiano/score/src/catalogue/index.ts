import classics from './classics.json'

export interface Piece {
  /** The path of the MIDI file below `public/music`. */
  path: string
  /** The full name of the composer. */
  composer: string
  title: string
  /** The length in seconds, with the last release. */
  seconds: number
  /** The creator of the MIDI sequence. */
  author: string
  /** The canonical source page of the MIDI file. */
  source: string
  /** The short license name (e.g. `CC BY-SA 3.0 DE`). */
  license: string
  /** The canonical URL of the license text. */
  licenseUrl: string
}

const music = (import.meta.env?.BASE_URL ?? '/') + 'music/'

/** The classical pieces, in the order of the composers. */
export const pieces: Piece[] = classics

/** Curated lab repertoire (bundled MIDIs only). */
export const popular: readonly string[] = [
  'classics/041.mid',
  'classics/029.mid',
  'classics/141.mid',
  'classics/088.mid',
  'classics/015.mid',
  'classics/231.mid',
  'classics/192.mid',
  'classics/103.mid',
]

/**
 * The piece that the player shows at the start: one of the popular pieces.
 * `chance` is a number from 0 to 1, where 1 is not included.
 */
function labChance(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] / 2 ** 32
}

export function firstPiece(chance = labChance()): Piece {
  const path = popular[Math.min(Math.floor(chance * popular.length), popular.length - 1)]
  return pieces.find((piece) => piece.path === path) ?? pieces[0]
}

export const pieceUrl = (piece: Piece) => music + piece.path

/** Short numeric ID of a built-in classical piece (e.g. `"041"` from `"classics/041.mid"`). */
export const pieceId = (piece: Pick<Piece, 'path'>) => piece.path.replace(/^classics\/|\.mid$/g, '')

/** Look up a piece by either full path (`"classics/041.mid"`), short ID (`"041"`), or slug (`"041-fur-elise"`). */
export function findPiece(catalogue: readonly Piece[], idOrPath: string): Piece | undefined {
  const key = idOrPath.trim()
  if (!key) return undefined
  const direct = catalogue.find((p) => p.path === key || p.path === `classics/${key}.mid`)
  if (direct) return direct
  const slugId = /^(\d{3})(?:-|$)/.exec(key)?.[1]
  if (slugId) return catalogue.find((p) => p.path === `classics/${slugId}.mid`)
  return undefined
}

/** Stable URL-safe slug for a built-in piece (e.g. `"041-fur-elise"`). */
export function pieceSlug(piece: Pick<Piece, 'path' | 'title'>): string {
  const id = pieceId(piece)
  const words = normalizeSearchText(piece.title).split(' ').filter(Boolean)
  let slug = ''
  for (const word of words) {
    const next = slug ? `${slug}-${word}` : word
    if (next.length > 52 && slug) break
    slug = next
  }
  return slug ? `${id}-${slug}` : id
}

/** Canonical deep-link pathname for a built-in piece (e.g. `"/piece/041-fur-elise"`). */
export const piecePath = (piece: Pick<Piece, 'path' | 'title'>): string =>
  `/piece/${pieceSlug(piece)}`

/** Resolve a deep-linked piece from a URL pathname (`/piece/041-fur-elise`) or query (`?piece=041`). */
export function findPieceFromLocation(
  catalogue: readonly Piece[],
  loc: { pathname: string; search: string },
): Piece | undefined {
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '')
  let pathname = loc.pathname
  if (base && base !== '/' && pathname.startsWith(base)) {
    pathname = pathname.slice(base.length) || '/'
  }
  const pathMatch = /^\/piece\/([^/?#]+)\/?$/.exec(pathname)
  if (pathMatch) {
    try {
      const found = findPiece(catalogue, decodeURIComponent(pathMatch[1]))
      if (found) return found
    } catch {
      // Ignore malformed percent-encoding.
    }
  }
  const params = new URLSearchParams(loc.search)
  const queryId = params.get('piece') ?? params.get('p')
  return queryId ? findPiece(catalogue, queryId) : undefined
}

/** Remove accents and punctuation so that "albeniz op 165" finds "Albéniz, Op. 165". */
export const normalizeSearchText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Filter pieces where every normalized query token appears in composer or title. */
export function searchPieces(catalogue: readonly Piece[], query: string): Piece[] {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean)
  if (!tokens.length) return [...catalogue]
  return catalogue.filter((piece) => {
    const haystack = normalizeSearchText(piece.composer + ' ' + piece.title)
    return tokens.every((token) => haystack.includes(token))
  })
}
