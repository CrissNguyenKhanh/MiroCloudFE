import { fromApi, toApi } from './mapping'

export function createOperationsHttpApi(request) {
  return {
    async getReceptionOverview(params = {}) {
      return fromApi(await request('/api/v1/operations/reception/overview', { query: params }))
    },
    async getHousekeepingTasks(params = {}) {
      const result = await request('/api/v1/operations/housekeeping/tasks', { query: params })
      return Array.isArray(result) ? result.map(fromApi) : []
    },
    async updateHousekeepingTaskStatus(taskId, payload = {}) {
      return fromApi(await request(`/api/v1/operations/housekeeping/tasks/${encodeURIComponent(taskId)}/status`, {
        method: 'PATCH', body: toApi(payload),
      }))
    },
  }
}
