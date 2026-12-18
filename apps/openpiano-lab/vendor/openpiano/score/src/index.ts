export type { Finger, Hand, Note, Pedal, PlayedNote, Score } from './types'
export { parseMidi } from './midi/parse'
export type { MidiScore } from './midi/parse'
export {
  findPiece,
  findPieceFromLocation,
  firstPiece,
  normalizeSearchText,
  pieceId,
  piecePath,
  pieces,
  pieceSlug,
  pieceUrl,
  popular,
  searchPieces,
} from './catalogue/index'
export type { Piece } from './catalogue/index'