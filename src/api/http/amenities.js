import { asCollection, fromApi } from './mapping'

export function createAmenitiesHttpApi(request) {
  return {
    async list() {
      const result = asCollection(await request('/api/v1/amenities'), ['amenities'])
      return { ...result, data: result.data.map((item) => ({ ...fromApi(item), roomCount: Number(item.room_count ?? item.roomCount) })) }
    },
  }
}
