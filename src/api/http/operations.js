import { fromApi } from './mapping'

export function createOperationsHttpApi(request) {
  return {
    async createWalkInBooking(payload = {}, { idempotencyKey } = {}) {
      return fromApi(await request('/api/v1/operations/walk-in-bookings', { method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined, body: payload }))
    },
    async transferStayRoom(stayId, payload = {}) {
      return fromApi(await request(`/api/v1/operations/stays/${encodeURIComponent(stayId)}/transfer`, { method: 'POST', body: payload }))
    },
    async getMaintenanceRequests(params = {}) {
      return fromApi(await request('/api/v1/operations/maintenance', { query: params }))
    },
    async createMaintenanceRequest(payload = {}) {
      return fromApi(await request('/api/v1/operations/maintenance', { method: 'POST', body: payload }))
    },
    async updateMaintenanceRequestStatus(id, payload = {}) {
      return fromApi(await request(`/api/v1/operations/maintenance/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }))
    },
    async getStayRequests(params = {}) {
      return fromApi(await request('/api/v1/operations/stay-requests', { query: params }))
    },
    async updateStayRequestStatus(id, payload = {}) {
      return fromApi(await request(`/api/v1/operations/stay-requests/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }))
    },
    async getRoomUsageAnalytics(params = {}) {
      return fromApi(await request('/api/v1/operations/analytics/room-usage', { query: params }))
    },
    async getOperationLogs(params = {}) {
      return fromApi(await request('/api/v1/operations/logs', { query: params }))
    },
    async getReceptionOverview(params = {}) {
      return fromApi(await request('/api/v1/operations/reception/overview', { query: params }))
    },
    async getHousekeepingTasks(params = {}) {
      const result = await request('/api/v1/operations/housekeeping/tasks', { query: params })
      return Array.isArray(result) ? result.map(fromApi) : []
    },
    async getHousekeepingStaff() {
      const result = await request('/api/v1/operations/housekeeping/staff')
      return Array.isArray(result) ? result.map(fromApi) : []
    },
    async createHousekeepingTask(payload = {}) {
      return fromApi(await request('/api/v1/operations/housekeeping/tasks', { method: 'POST', body: payload }))
    },
    async assignHousekeepingTask(taskId, payload = {}) {
      return fromApi(await request(`/api/v1/operations/housekeeping/tasks/${encodeURIComponent(taskId)}/assign`, {
        method: 'PATCH', body: payload,
      }))
    },
    async updateHousekeepingTaskStatus(taskId, payload = {}) {
      return fromApi(await request(`/api/v1/operations/housekeeping/tasks/${encodeURIComponent(taskId)}/status`, {
        method: 'PATCH', body: payload,
      }))
    },
    async getOperationRooms(params = {}) {
      return fromApi(await request('/api/v1/operations/rooms', { query: params }))
    },
    async updateRoomOperationStatus(roomId, payload = {}) {
      return fromApi(await request(`/api/v1/operations/rooms/${encodeURIComponent(roomId)}/status`, {
        method: 'PATCH', body: payload,
      }))
    },
    async getOperationsCalendar(params = {}) {
      return fromApi(await request('/api/v1/operations/calendar', { query: params }))
    },
    async getOperationsArrivals(params = {}) {
      const result = await request('/api/v1/operations/arrivals', { query: params })
      return Array.isArray(result) ? result.map(fromApi) : []
    },
    async getOperationsDepartures(params = {}) {
      const result = await request('/api/v1/operations/departures', { query: params })
      return Array.isArray(result) ? result.map(fromApi) : []
    },
    async checkInStay(payload = {}) {
      return fromApi(await request('/api/v1/operations/check-in', { method: 'POST', body: payload }))
    },
    async checkOutStay(stayId, payload = {}) {
      return fromApi(await request(`/api/v1/operations/stays/${encodeURIComponent(stayId)}/check-out`, {
        method: 'POST', body: payload,
      }))
    },
    async getOperationsStays(params = {}) {
      const result = await request('/api/v1/operations/stays', { query: params })
      return Array.isArray(result) ? result.map(fromApi) : []
    },
  }
}
