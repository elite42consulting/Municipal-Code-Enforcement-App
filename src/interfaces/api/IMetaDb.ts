export default interface IMetaDb {
  score: number
  matched: number
  embeddedMatched: number
  modified: number
  embeddedModified: number
  upserted: number
  embeddedUpserted: number
  deleted: number
  embeddedDeleted: number
  upsertedId: string
  embeddedUpsertedIds: string[]
}

export class MetaDb implements IMetaDb {
  score = 0
  matched = 0
  embeddedMatched = 0
  modified = 0
  embeddedModified = 0
  upserted = 0
  embeddedUpserted = 0
  deleted = 0
  embeddedDeleted = 0
  upsertedId = ''
  embeddedUpsertedIds = []
}
