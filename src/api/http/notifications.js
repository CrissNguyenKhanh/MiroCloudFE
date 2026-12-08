import { asCollection, encodeId, fromApi, normalizeNotification } from './mapping'

function mapNotificationsCollection(payload) {
  const collection = asCollection(payload, ['notifications'])
  return { ...collection, data: collection.data.map(normalizeNotification) }
}

function listQuery(filters = {}) {
  const query = {}
  if (filters.status && ['all', 'read', 'unread'].includes(String(filters.status).toLowerCase())) {
    query.status = String(filters.status).toLowerCase()
  }
  if (filters.type && filters.type !== 'all') {
    query.type = String(filters.type).trim().toUpperCase()
  }
  if (filters.page !== undefined) query.page = filters.page
  if (filters.limit !== undefined) query.limit = filters.limit
  return query
}

export function createNotificationsHttpApi(request) {
  const notificationsApi = {
    async mine(filters = {}) {
      const query = listQuery(filters)
      const response = await request('/api/v1/notifications', {
        ...(Object.keys(query).length ? { query } : {}),
      })
      return mapNotificationsCollection(response)
    },

    async unreadCount() {
      const response = await request('/api/v1/notifications/unread-count')
      const mapped = fromApi(response)
      return Number(mapped?.unreadCount ?? 0)
    },

    async markRead(id) {
      const response = await request(`/api/v1/notifications/${encodeId(id)}/read`, {
        method: 'PATCH',
      })
      return normalizeNotification(response)
    },

    async markAllRead() {
      const response = await request('/api/v1/notifications/read-all', {
        method: 'PATCH',
      })
      const mapped = fromApi(response) ?? {}
      return {
        updatedCount: Number(mapped.updatedCount ?? 0),
        unreadCount: Number(mapped.unreadCount ?? 0),
        failedCount: 0,
        failures: [],
      }
    },
  }

  return notificationsApi
}

export { mapNotificationsCollection }
