import { describe, expect, test } from 'bun:test'
import {
  findPiece,
  findPieceFromLocation,
  firstPiece,
  normalizeSearchText,
  pieceSlug,
  pieces,
  searchPieces,
} from '../vendor/openpiano/score/src/catalogue/index.ts'

describe('catalogue lookup', () => {
  test('finds a piece by path, short id, and slug', () => {
    expect(findPiece(pieces, 'classics/041.mid')?.title).toBe('Für Elise')
    expect(findPiece(pieces, '041')?.path).toBe('classics/041.mid')
    expect(findPiece(pieces, '041-fur-elise')?.path).toBe('classics/041.mid')
    expect(findPiece(pieces, '  041  ')?.path).toBe('classics/041.mid')
    expect(findPiece(pieces, '')).toBeUndefined()
    expect(findPiece(pieces, '999')).toBeUndefined()
  })

  test('builds an accent-stripped slug and deep-link path', () => {
    const fur = pieces.find((piece) => piece.path === 'classics/041.mid')
    expect(fur).toBeDefined()
    expect(pieceSlug(fur!)).toBe('041-fur-elise')
  })

  test('resolves /piece and query deep links and ignores malformed encoding', () => {
    expect(findPieceFromLocation(pieces, { pathname: '/piece/041-fur-elise', search: '' })?.path).toBe(
      'classics/041.mid',
    )
    expect(findPieceFromLocation(pieces, { pathname: '/piece/041/', search: '' })?.path).toBe(
      'classics/041.mid',
    )
    expect(findPieceFromLocation(pieces, { pathname: '/', search: '?piece=041' })?.path).toBe(
      'classics/041.mid',
    )
    expect(findPieceFromLocation(pieces, { pathname: '/', search: '?p=088' })?.path).toBe(
      'classics/088.mid',
    )
    expect(findPieceFromLocation(pieces, { pathname: '/piece/%E0%A4%A', search: '' })).toBeUndefined()
    expect(findPieceFromLocation(pieces, { pathname: '/', search: '' })).toBeUndefined()
  })

  test('search requires every token and strips accents', () => {
    expect(normalizeSearchText('Für Elise, Op. 59')).toBe('fur elise op 59')
    expect(searchPieces(pieces, 'fur elise').map((piece) => piece.path)).toEqual(['classics/041.mid'])
    expect(searchPieces(pieces, 'chopin raindrop').map((piece) => piece.path)).toEqual([
      'classics/103.mid',
    ])
    expect(searchPieces(pieces, 'chopin bach')).toEqual([])
    expect(searchPieces(pieces, '   ')).toHaveLength(8)
  })

  test('firstPiece maps chance onto the popular list without including 1', () => {
    expect(firstPiece(0).path).toBe('classics/041.mid')
    expect(firstPiece(0.999).path).toBe('classics/103.mid')
    expect(firstPiece(1).path).toBe('classics/103.mid')
  })
})
